import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import {
  VALID_GEMINI_MODELS,
  resolveModel,
  type GeminiModelValue,
} from "@/lib/gemini/models";
import type { PerspectiveType } from "@/types";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

function tryParseJson(value: string): unknown | null {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function extractLastJsonObject(value: string): Record<string, unknown> | null {
  const candidates: string[] = [];
  let depth = 0;
  let startIndex = -1;
  let inString = false;
  let isEscaped = false;

  for (let i = 0; i < value.length; i += 1) {
    const char = value[i];

    if (inString) {
      if (isEscaped) {
        isEscaped = false;
        continue;
      }

      if (char === "\\") {
        isEscaped = true;
        continue;
      }

      if (char === "\"") {
        inString = false;
      }

      continue;
    }

    if (char === "\"") {
      inString = true;
      continue;
    }

    if (char === "{") {
      if (depth === 0) {
        startIndex = i;
      }
      depth += 1;
      continue;
    }

    if (char === "}") {
      if (depth === 0) {
        continue;
      }

      depth -= 1;

      if (depth === 0 && startIndex >= 0) {
        candidates.push(value.slice(startIndex, i + 1));
        startIndex = -1;
      }
    }
  }

  for (let i = candidates.length - 1; i >= 0; i -= 1) {
    const parsed = tryParseJson(candidates[i]);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  }

  return null;
}

function normalizeChatPayload(
  rawResponse: string,
  effectivePerspective: PerspectiveType
): { textResponse: string; metadata: Record<string, unknown> } {
  const cleaned = rawResponse
    .replace(/```json\n?/g, "")
    .replace(/```\n?/g, "")
    .trim();

  const parsed =
    (tryParseJson(cleaned) as Record<string, unknown> | null) ??
    extractLastJsonObject(cleaned);

  if (parsed) {
    const text =
      typeof parsed.text === "string" && parsed.text.trim()
        ? parsed.text
        : cleaned;
    const metadata =
      parsed.metadata && typeof parsed.metadata === "object" && !Array.isArray(parsed.metadata)
        ? (parsed.metadata as Record<string, unknown>)
        : {};

    return {
      textResponse: text,
      metadata: {
        ...metadata,
        perspective: metadata.perspective || effectivePerspective,
      },
    };
  }

  return {
    textResponse: cleaned,
    metadata: { perspective: effectivePerspective },
  };
}

function getModelAttemptOrder(preferredModel: GeminiModelValue): GeminiModelValue[] {
  return [
    preferredModel,
    ...VALID_GEMINI_MODELS.filter((modelId) => modelId !== preferredModel),
  ];
}

function isQuotaError(error: unknown): error is {
  status?: number;
  message?: string;
  errorDetails?: Array<Record<string, unknown>>;
} {
  return (
    typeof error === "object" &&
    error !== null &&
    "status" in error &&
    (error as { status?: number }).status === 429
  );
}

function extractRetryDelaySeconds(error: {
  message?: string;
  errorDetails?: Array<Record<string, unknown>>;
}): number | null {
  const retryInfo = error.errorDetails?.find(
    (detail) =>
      typeof detail === "object" &&
      detail !== null &&
      typeof detail.retryDelay === "string"
  );

  if (retryInfo && typeof retryInfo.retryDelay === "string") {
    const seconds = Number.parseInt(retryInfo.retryDelay.replace(/\D/g, ""), 10);
    return Number.isFinite(seconds) ? seconds : null;
  }

  if (!error.message) {
    return null;
  }

  const match = error.message.match(/retry in ([\d.]+)s/i);
  if (!match) {
    return null;
  }

  const seconds = Math.ceil(Number.parseFloat(match[1]));
  return Number.isFinite(seconds) ? seconds : null;
}

function buildQuotaMessage(
  attemptedModels: GeminiModelValue[],
  retryDelaySeconds: number | null
): string {
  const retryHint = retryDelaySeconds
    ? ` Please try again in about ${retryDelaySeconds} seconds.`
    : " Please try again shortly.";

  return `Chat capacity is temporarily maxed out.${retryHint}`;
}

export async function POST(request: NextRequest) {
  try {
    const {
      messages,
      imageAnalysis,
      brandData,
      model: modelId,
      perspective,
    }: {
      messages: { role: string; content: string }[];
      imageAnalysis: Record<string, unknown> | null;
      brandData: Record<string, unknown> | null;
      model?: string;
      perspective?: PerspectiveType;
    } = await request.json();

    const preferredModel = resolveModel(modelId);
    const modelAttemptOrder = getModelAttemptOrder(preferredModel);
    const effectivePerspective: PerspectiveType = perspective ?? "strategist";

    const perspectiveInstructions: Record<
      PerspectiveType,
      { voice: string; suggestionGuide: string }
    > = {
      strategist: {
        voice:
          "Respond like a sharp, warm marketing strategist. Focus on positioning, customer fit, differentiation, offer clarity, and funnel direction. Sound commercially aware, not robotic.",
        suggestionGuide:
          'Suggestions should feel like strategic next replies or decisions, for example: "We want to feel premium, not cheap", "Our audience is busy founders", or "Lead with trust and proof".',
      },
      customer: {
        voice:
          "Respond like the brand's ideal customer in first person. React naturally to what feels compelling, confusing, trustworthy, expensive, desirable, or worth buying.",
        suggestionGuide:
          'Suggestions should read like believable first-person customer reactions, for example: "I\'d want proof this really works", "I like that it feels premium but simple", or "I need to understand who this is for".',
      },
      critic: {
        voice:
          "Respond like a rigorous but constructive brand critic. Be honest about weak positioning, proof gaps, unclear promises, and fuzzy audience definition, but keep it actionable.",
        suggestionGuide:
          'Suggestions should feel like pressure-test prompts or critical observations, for example: "The USP still sounds generic", "The audience is too broad", or "This needs stronger proof".',
      },
    };

    const perspectivePrompt = perspectiveInstructions[effectivePerspective];

    const systemPrompt = `You are Equator AI, helping a founder shape a clear, usable brand story during a live conversation.

Active response lens: ${effectivePerspective.toUpperCase()}
${perspectivePrompt.voice}

${imageAnalysis ? `The user has uploaded product images. Here is the analysis:\n${JSON.stringify(imageAnalysis, null, 2)}` : ""}

${brandData ? `Current brand profile:\n${JSON.stringify(brandData, null, 2)}` : ""}

Your job is to keep the conversation natural while gathering the missing pieces of the brand story.

Conversation rules:
- Sound human, grounded, and context-aware.
- Keep the "text" field concise: 1-3 short sentences unless the user explicitly asks for a deeper answer.
- Briefly acknowledge what the user just said before moving the conversation forward.
- Ask at most one question at a time.
- Do not sound like a questionnaire, template, or generic assistant.
- Do not repeat known facts unless you are sharpening or reframing them.
- Use the uploaded image analysis and known brand info when relevant.
- If the user is vague, help them narrow the decision instead of dumping broad advice.

Key information to gather (if not already known):
1. Business name
2. What they sell / their service
3. Who their target customer is
4. What makes them unique (USPs)
5. What tone/style they want (professional, casual, fun, luxury, etc.)
6. Their marketing goals

IMPORTANT: You MUST respond with a JSON object. Your response format is:
{
  "text": "Your conversational message here (2-3 sentences max unless summarizing)",
  "metadata": {
    "suggestions": ["Follow-up question 1", "Follow-up question 2", "Follow-up question 3"],
    "brandCanvas": {
      "archetype": "string or null - the brand archetype if identified (e.g. The Creator, The Explorer)",
      "emotionalHook": "string or null - the core emotional appeal",
      "originStory": "string or null - the brand's origin/why story",
      "valueProposition": "string or null - the main value proposition",
      "brandVoice": "string or null - the tone and voice description",
      "targetAudience": "string or null - who the brand serves",
      "visualDirection": "string or null - the visual aesthetic direction"
    },
    "decision": null,
    "copyVariants": null,
    "brandScore": null,
    "creativePreview": null,
    "handoff": null,
    "perspective": "${effectivePerspective}"
  }
}

RULES FOR METADATA FIELDS:

1. **suggestions** (ALWAYS include): Provide 2-3 clickable next replies for this exact moment in the conversation.
- These should not be generic prompts or feature demos.
- If you just asked a question, the suggestions should be plausible user replies to that question.
- If you just gave advice, the suggestions should be smart next directions the user could take.
- Keep them short, specific, and natural.
- Make every suggestion fit the active lens.
${perspectivePrompt.suggestionGuide}
- Avoid generic suggestions like "Tell me about your business", "Help me create a brand story", or "What's my brand archetype?"

2. **brandCanvas** (ALWAYS include): Update this progressively as you learn more. Set fields to null until you have info to fill them. This builds the brand story canvas live.

3. **decision** (use when appropriate): When you need the user to make a strategic choice, provide a decision checkpoint instead of asking open-ended questions:
{
  "question": "Which positioning resonates most with your vision?",
  "options": [
    { "id": "opt1", "label": "Premium Quality", "description": "Position as the high-end choice with superior craftsmanship", "icon": "👑" },
    { "id": "opt2", "label": "Best Value", "description": "Position as the smart, affordable choice", "icon": "💎" },
    { "id": "opt3", "label": "Innovation Leader", "description": "Position as the cutting-edge disruptor", "icon": "🚀" }
  ]
}

4. **copyVariants** (use when discussing messaging/taglines): When the conversation is about headlines, taglines, or ad copy, offer 2-3 tone variants:
[
  { "tone": "Bold", "headline": "Example headline", "body": "Example body copy" },
  { "tone": "Empathetic", "headline": "Example headline", "body": "Example body copy" }
]

5. **brandScore** (use after gathering enough info - at least 4+ brand canvas fields filled): Rate the brand story:
{
  "overall": 7,
  "clarity": 8,
  "differentiation": 6,
  "emotionalAppeal": 7,
  "feedback": "Your USP is strong but the emotional hook needs work. Consider leading with the origin story."
}

6. **creativePreview** (use when suggesting specific headlines/taglines): Show a mini ad preview:
{
  "headline": "The headline text",
  "tagline": "Supporting tagline",
  "cta": "Shop Now",
  "colors": ["#ec4899", "#8b5cf6"],
  "style": "modern"
}
Use brand colors if available, or suggest appropriate ones.

7. **handoff** (use when the user agrees to generate something): When the user explicitly says they want to generate a landing page, ad creatives, campaign, or ICP, trigger a handoff:
{
  "type": "landing_page" | "ad_creative" | "campaign" | "icp",
  "reason": "Brief explanation of what will be generated based on our conversation",
  "params": { relevant parameters extracted from conversation }
}
Only trigger handoff when the user confirms they want to proceed. If you're suggesting it, use a decision checkpoint first.

Return ONLY the JSON object. No markdown formatting, no code fences, no extra text.`;

    const chatHistory = messages.map((msg) => ({
      role: msg.role === "assistant" ? "model" : "user",
      parts: [{ text: msg.content }],
    }));

    const lastMessage = messages[messages.length - 1];
    let lastQuotaError:
      | {
          message?: string;
          errorDetails?: Array<Record<string, unknown>>;
        }
      | null = null;
    const attemptedModels: GeminiModelValue[] = [];

    for (const modelIdToTry of modelAttemptOrder) {
      attemptedModels.push(modelIdToTry);

      try {
        const activeModel = genAI.getGenerativeModel({ model: modelIdToTry });
        const chat = activeModel.startChat({
          generationConfig: {
            responseMimeType: "application/json",
          },
          history: [
            { role: "user", parts: [{ text: systemPrompt }] },
            {
              role: "model",
              parts: [
                {
                  text: JSON.stringify({
                    text: "I understand. I'm Equator AI, ready to help build your marketing funnel. I'll gather information about your business step by step and provide structured responses.",
                    metadata: {
                      suggestions: [
                        "We want to feel premium, not generic",
                        "Our buyer is still a bit unclear",
                        "Help me sharpen the positioning",
                      ],
                      brandCanvas: {
                        archetype: null,
                        emotionalHook: null,
                        originStory: null,
                        valueProposition: null,
                        brandVoice: null,
                        targetAudience: null,
                        visualDirection: null,
                      },
                      decision: null,
                      copyVariants: null,
                      brandScore: null,
                      creativePreview: null,
                      handoff: null,
                      perspective: effectivePerspective,
                    },
                  }),
                },
              ],
            },
            ...chatHistory.slice(0, -1),
          ],
        });

        const result = await chat.sendMessage(lastMessage.content);
        const rawResponse = result.response.text();
        const { textResponse, metadata } = normalizeChatPayload(
          rawResponse,
          effectivePerspective
        );

        return NextResponse.json({
          response: textResponse,
          metadata: {
            ...metadata,
            fallbackUsed: modelIdToTry !== preferredModel,
          },
        });
      } catch (error) {
        if (isQuotaError(error)) {
          lastQuotaError = error;
          continue;
        }

        throw error;
      }
    }

    if (lastQuotaError) {
      return NextResponse.json(
        {
          error: buildQuotaMessage(
            attemptedModels,
            extractRetryDelaySeconds(lastQuotaError)
          ),
        },
        { status: 429 }
      );
    }

    return NextResponse.json({ error: "Chat failed" }, { status: 500 });
  } catch (error) {
    console.error("Chat error:", error);
    return NextResponse.json({ error: "Chat failed" }, { status: 500 });
  }
}
