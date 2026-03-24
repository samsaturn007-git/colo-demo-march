import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { resolveModel } from "@/lib/gemini/models";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

interface VariantCopy {
  headline: string;
  primary_text: string;
  description: string;
  cta: string;
}

interface CreativeVariant {
  angle: string;
  copy: VariantCopy;
  creativeHtml: string;
  score?: CreativeScore;
}

interface CreativeScore {
  overall: number;
  visualHierarchy: number;
  textRatio: number;
  ctaClarity: number;
  emotionalImpact: number;
  platformCompliance: number;
  suggestions: string[];
}

export async function POST(request: NextRequest) {
  try {
    const {
      brandData,
      platform,
      format,
      objective,
      customPrompt,
      model: modelId,
      variantCount = 3,
      funnelStage,
    } = await request.json();

    const model = genAI.getGenerativeModel({ model: resolveModel(modelId) });
    const numVariants = Math.min(Math.max(variantCount, 1), 5);

    // --- Funnel stage guidance ---
    let funnelGuidance = "";
    if (funnelStage === "tofu") {
      funnelGuidance = `
FUNNEL STAGE: Top of Funnel (Awareness)
- Use broad hooks that address common pain points
- Educational and curiosity-driven messaging
- Focus on problem awareness, not product features
- Soft CTA: "Learn More", "Discover", "See How"`;
    } else if (funnelStage === "mofu") {
      funnelGuidance = `
FUNNEL STAGE: Middle of Funnel (Consideration)
- Highlight social proof, comparisons, and key features
- Use data points and specific benefits
- Build trust and differentiation
- Medium CTA: "Compare Plans", "See Results", "Try Free"`;
    } else if (funnelStage === "bofu") {
      funnelGuidance = `
FUNNEL STAGE: Bottom of Funnel (Conversion)
- Urgency-driven messaging with specific offers
- Strong testimonials and results
- Overcome final objections
- Hard CTA: "Buy Now", "Claim Offer", "Start Today"`;
    }

    // --- Step 1: Generate multiple copy variants with different angles ---
    const copyPrompt = `You are an expert ad copywriter. Generate ${numVariants} DISTINCT ad copy variants for a ${platform} ad campaign. Each variant MUST use a completely different creative angle.

Brand Information:
${JSON.stringify(brandData, null, 2)}

Platform: ${platform}
Format: ${format}
Campaign Objective: ${objective || "traffic"}
${customPrompt ? `Additional creative direction: ${customPrompt}` : ""}
${funnelGuidance}

Generate ${numVariants} variants with DIFFERENT angles from this list:
1. "benefit-led" - Lead with the primary benefit/transformation
2. "pain-point" - Address a specific pain point the audience faces
3. "social-proof" - Lead with results, testimonials, or stats
4. "urgency" - Time-sensitive or scarcity-driven messaging
5. "story" - Personal narrative or founder story hook

Return JSON:
{
  "variants": [
    {
      "angle": "benefit-led",
      "headline": "Short headline (max 40 chars)",
      "primary_text": "Primary ad text (compelling, platform-appropriate)",
      "description": "Short description/subheadline",
      "cta": "CTA button text"
    }
  ]
}

Platform-specific guidelines:
- Meta (Facebook/Instagram): Headline 40 chars, primary text 125 chars optimal, engaging and conversational
- TikTok: Trendy, casual, hook in first line, use action verbs
- LinkedIn: Professional, value-driven, data-oriented
- X (Twitter): Concise, punchy, hashtag-friendly

Return ONLY the JSON object, no markdown formatting.`;

    const copyResult = await model.generateContent(copyPrompt);
    const copyText = copyResult.response.text();

    let adCopy: { variants: (VariantCopy & { angle: string })[] };
    try {
      const cleaned = copyText.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
      adCopy = JSON.parse(cleaned);
    } catch {
      return NextResponse.json({ error: "Failed to parse ad copy" }, { status: 500 });
    }

    const dimensionMap: Record<string, string> = {
      square: "400x400px",
      portrait: "400x500px",
      landscape: "600x338px",
      story: "338x600px",
    };

    // --- Step 2: Generate HTML creatives for each variant in parallel ---
    const creativePromises = adCopy.variants.map(async (variant) => {
      const imagePrompt = `Generate an HTML ad creative card that looks like a real social media ad for ${platform}.

Brand: ${brandData.business_name || "Brand"}
Product: ${brandData.product_description}
Colors: ${(brandData.colors || []).join(", ")}
Style: ${brandData.style || "modern"}
Headline: ${variant.headline}
Primary Text: ${variant.primary_text}
CTA: ${variant.cta}
Creative Angle: ${variant.angle}
Format: ${format} (${dimensionMap[format] || "400x400px"})
${customPrompt ? `Creative direction: ${customPrompt}` : ""}

Create an HTML snippet with inline styles that represents a complete ad creative:
- Use a gradient or solid background using the brand colors
- Include the headline in large, bold text
- Include the primary text as body copy
- Include a styled CTA button with the brand accent color
- Use clean, modern typography (font-family: system-ui, -apple-system, sans-serif)
- Make it visually striking and platform-appropriate for ${platform}
- The entire creative should fit within ${dimensionMap[format] || "400x400px"}
- For "${variant.angle}" angle, adjust visual treatment:
  ${variant.angle === "pain-point" ? "Use darker, more dramatic tones with high contrast" : ""}
  ${variant.angle === "social-proof" ? "Include a quote-style visual with star ratings or metric badges" : ""}
  ${variant.angle === "urgency" ? "Add a countdown-style banner or limited-time badge element" : ""}
  ${variant.angle === "story" ? "Use a warm, narrative layout with emphasis on human connection" : ""}
  ${variant.angle === "benefit-led" ? "Bold, clean layout highlighting the key transformation" : ""}

Return ONLY the HTML div element with inline styles. No markdown. No code fences.`;

      const imageResult = await model.generateContent(imagePrompt);
      let creativeHtml = imageResult.response.text();
      creativeHtml = creativeHtml.replace(/```html\n?/g, "").replace(/```\n?/g, "").trim();

      return {
        angle: variant.angle,
        copy: {
          headline: variant.headline,
          primary_text: variant.primary_text,
          description: variant.description,
          cta: variant.cta,
        },
        creativeHtml,
      } as CreativeVariant;
    });

    const variants = await Promise.all(creativePromises);

    // --- Step 3: Score each creative variant ---
    const scorePrompt = `You are an ad performance analyst. Score each of these ${platform} ad creatives on a scale of 0-100.

Brand: ${brandData.business_name || "Brand"}
Platform: ${platform}
Format: ${format}

Creatives to score:
${variants.map((v, i) => `
Variant ${i + 1} (${v.angle}):
- Headline: ${v.copy.headline}
- Primary Text: ${v.copy.primary_text}
- CTA: ${v.copy.cta}
`).join("\n")}

Score each variant on these criteria:
1. visualHierarchy (0-100): How well the ad guides the eye from hook to CTA
2. textRatio (0-100): Compliance with platform text-to-image guidelines (Meta's 20% rule, etc.)
3. ctaClarity (0-100): How clear and compelling the call-to-action is
4. emotionalImpact (0-100): Emotional resonance and stopping power
5. platformCompliance (0-100): How well it follows ${platform}-specific best practices

Return JSON:
{
  "scores": [
    {
      "overall": 82,
      "visualHierarchy": 85,
      "textRatio": 78,
      "ctaClarity": 90,
      "emotionalImpact": 75,
      "platformCompliance": 82,
      "suggestions": ["Shorten primary text by 15%", "Add emoji to headline for Meta"]
    }
  ]
}

Return ONLY the JSON, no markdown.`;

    try {
      const scoreResult = await model.generateContent(scorePrompt);
      const scoreText = scoreResult.response.text();
      const cleanedScores = scoreText.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
      const scoreData = JSON.parse(cleanedScores);

      if (scoreData.scores && Array.isArray(scoreData.scores)) {
        scoreData.scores.forEach((score: CreativeScore, i: number) => {
          if (variants[i]) {
            variants[i].score = score;
          }
        });
      }
    } catch {
      // Scoring is optional — continue without it
    }

    // Sort variants by score (highest first) if scores are available
    variants.sort((a, b) => (b.score?.overall ?? 0) - (a.score?.overall ?? 0));

    return NextResponse.json({
      variants,
      // Backward compatibility: also expose first variant as flat fields
      adCopy: variants.map((v) => v.copy),
      creativeHtml: variants[0]?.creativeHtml ?? "",
    });
  } catch (error) {
    console.error("Creative generation error:", error);
    return NextResponse.json({ error: "Generation failed" }, { status: 500 });
  }
}
