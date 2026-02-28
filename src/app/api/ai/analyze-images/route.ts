import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { resolveModel } from "@/lib/gemini/models";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

export async function POST(request: NextRequest) {
  try {
    const { imageUrls, model: modelId } = await request.json();

    if (!imageUrls?.length) {
      return NextResponse.json({ error: "No images provided" }, { status: 400 });
    }

    const model = genAI.getGenerativeModel({ model: resolveModel(modelId) });

    // Fetch images and convert to base64 for Gemini
    const imageParts = await Promise.all(
      imageUrls.slice(0, 5).map(async (url: string) => {
        const response = await fetch(url);
        const buffer = await response.arrayBuffer();
        const base64 = Buffer.from(buffer).toString("base64");
        const mimeType = response.headers.get("content-type") || "image/jpeg";
        return {
          inlineData: { data: base64, mimeType },
        };
      })
    );

    const prompt = `You are a brand analyst AI. Analyze these product/service images and extract a comprehensive brand profile.

Return a JSON object with exactly these fields:
{
  "product_type": "What type of product or service this is",
  "product_description": "Detailed description of what you see in the images",
  "product_features": ["List of visible product features or qualities"],
  "visual_style": "Description of the visual aesthetic (modern, rustic, luxury, minimal, etc.)",
  "dominant_colors": ["#hex1", "#hex2", "#hex3", "#hex4"],
  "mood": "The mood/feeling conveyed (energetic, calm, professional, playful, etc.)",
  "quality_level": "perceived quality level (budget, mid-range, premium, luxury)",
  "suggested_industry": "Best industry category for this product",
  "suggested_target_audience": "Who would buy this product",
  "suggested_tone": "Recommended marketing tone (professional, casual, luxury, fun, bold, etc.)",
  "suggested_usps": ["3-5 unique selling points based on what you see"],
  "suggested_business_name_ideas": ["3 creative business name suggestions"]
}

Return ONLY the JSON object, no markdown formatting.`;

    const result = await model.generateContent([prompt, ...imageParts]);
    const text = result.response.text();

    // Parse JSON from response
    let analysis;
    try {
      const cleaned = text.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
      analysis = JSON.parse(cleaned);
    } catch {
      return NextResponse.json({ error: "Failed to parse AI response" }, { status: 500 });
    }

    return NextResponse.json({ analysis });
  } catch (error) {
    console.error("Image analysis error:", error);
    return NextResponse.json({ error: "Analysis failed" }, { status: 500 });
  }
}
