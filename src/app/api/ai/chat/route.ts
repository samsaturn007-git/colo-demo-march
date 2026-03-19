import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { resolveModel } from "@/lib/gemini/models";
import type { PerspectiveType } from "@/types";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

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

    const model = genAI.getGenerativeModel({ model: resolveModel(modelId) });

    const perspectiveInstructions: Record<PerspectiveType, string> = {
      strategist: `You are responding as a MARKETING STRATEGIST. Focus on positioning, market fit, funnel optimization, and growth strategy. Be analytical and data-driven. Highlight opportunities and competitive advantages.`,
      customer: `You are responding as the brand's TARGET CUSTOMER. React authentically — what excites you, what confuses you, what would make you buy or leave. Speak in first person as the ideal customer persona.`,
      critic: `You are responding as a BRAND CRITIC. Be constructively critical — find weaknesses in positioning, messaging gaps, unclear value propositions. Point out what competitors do better. Be honest but actionable.`,
    };

    const perspectivePrompt = perspective ? perspectiveInstructions[perspective] : "";

    const systemPrompt = `You are Equator AI, a friendly marketing assistant that helps businesses create marketing funnels and brand stories.

${perspectivePrompt}

${imageAnalysis ? `The user has uploaded product images. Here is the analysis:\n${JSON.stringify(imageAnalysis, null, 2)}` : ""}

${brandData ? `Current brand profile:\n${JSON.stringify(brandData, null, 2)}` : ""}

Your job is to have a natural conversation to gather information about their business. Ask questions one at a time, be concise and helpful.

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
      "archetype": "string or null — the brand archetype if identified (e.g. The Creator, The Explorer)",
      "emotionalHook": "string or null — the core emotional appeal",
      "originStory": "string or null — the brand's origin/why story",
      "valueProposition": "string or null — the main value proposition",
      "brandVoice": "string or null — the tone and voice description",
      "targetAudience": "string or null — who the brand serves",
      "visualDirection": "string or null — the visual/aesthetic direction"
    },
    "decision": null,
    "copyVariants": null,
    "brandScore": null,
    "creativePreview": null,
    "handoff": null,
    "perspective": ${perspective ? `"${perspective}"` : "null"}
  }
}

RULES FOR METADATA FIELDS:

1. **suggestions** (ALWAYS include): Provide 2-3 smart follow-up prompts the user might want to ask. Make them specific and actionable based on conversation context. Examples: "Suggest a tagline for my brand", "How should my ads differ on Instagram vs LinkedIn?", "What's my brand archetype?"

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

5. **brandScore** (use after gathering enough info — at least 4+ brand canvas fields filled): Rate the brand story:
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

    const chat = model.startChat({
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
                    "Tell me about your business",
                    "I have product images to analyze",
                    "Help me create a brand story",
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
                  perspective: null,
                },
              }),
            },
          ],
        },
        ...chatHistory.slice(0, -1),
      ],
    });

    const lastMessage = messages[messages.length - 1];
    const result = await chat.sendMessage(lastMessage.content);
    const rawResponse = result.response.text();

    // Parse structured JSON response
    let textResponse: string;
    let metadata = null;

    try {
      const cleaned = rawResponse
        .replace(/```json\n?/g, "")
        .replace(/```\n?/g, "")
        .trim();
      const parsed = JSON.parse(cleaned);
      textResponse = parsed.text || rawResponse;
      metadata = parsed.metadata || null;
    } catch {
      // Fallback: treat the whole response as plain text
      textResponse = rawResponse;
    }

    return NextResponse.json({ response: textResponse, metadata });
  } catch (error) {
    console.error("Chat error:", error);
    return NextResponse.json({ error: "Chat failed" }, { status: 500 });
  }
}
