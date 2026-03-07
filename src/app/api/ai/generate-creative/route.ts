import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { resolveModel } from "@/lib/gemini/models";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

export async function POST(request: NextRequest) {
  try {
    const { brandData, platform, format, objective, customPrompt, model: modelId } = await request.json();

    const model = genAI.getGenerativeModel({ model: resolveModel(modelId) });

    const copyPrompt = `You are an expert ad copywriter. Generate ad copy for a ${platform} ad campaign.

Brand Information:
${JSON.stringify(brandData, null, 2)}

Platform: ${platform}
Format: ${format}
Campaign Objective: ${objective || "traffic"}
${customPrompt ? `Additional creative direction: ${customPrompt}` : ""}

Generate 3 ad copy variants. For each variant, return:
{
  "variants": [
    {
      "headline": "Short headline (max 40 chars)",
      "primary_text": "Primary ad text (compelling, platform-appropriate length)",
      "description": "Short description/subheadline",
      "cta": "Call to action button text (e.g., Learn More, Shop Now, Sign Up)"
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

    let adCopy;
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

    const imagePrompt = `Generate an HTML ad creative card that looks like a real social media ad for ${platform}.

Brand: ${brandData.business_name || "Brand"}
Product: ${brandData.product_description}
Colors: ${(brandData.colors || []).join(", ")}
Style: ${brandData.style || "modern"}
Headline: ${adCopy.variants[0].headline}
Primary Text: ${adCopy.variants[0].primary_text}
CTA: ${adCopy.variants[0].cta}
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

Return ONLY the HTML div element with inline styles. No markdown. No code fences.`;

    const imageResult = await model.generateContent(imagePrompt);
    let creativeHtml = imageResult.response.text();
    creativeHtml = creativeHtml.replace(/```html\n?/g, "").replace(/```\n?/g, "").trim();

    return NextResponse.json({
      adCopy: adCopy.variants,
      creativeHtml,
    });
  } catch (error) {
    console.error("Creative generation error:", error);
    return NextResponse.json({ error: "Generation failed" }, { status: 500 });
  }
}
