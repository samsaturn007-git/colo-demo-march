import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { resolveModel } from "@/lib/gemini/models";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

export async function POST(request: NextRequest) {
  try {
    const { imageAnalysis, chatHistory, model: modelId } = await request.json();

    const model = genAI.getGenerativeModel({ model: resolveModel(modelId) });

    const prompt = `Based on the image analysis and conversation below, create a final brand profile.

Image Analysis:
${JSON.stringify(imageAnalysis, null, 2)}

Conversation:
${chatHistory.map((m: { role: string; content: string }) => `${m.role}: ${m.content}`).join("\n")}

Return a JSON object with exactly these fields:
{
  "business_name": "The business name from the conversation",
  "colors": ["#hex1", "#hex2", "#hex3", "#hex4"],
  "style": "Visual style description",
  "product_description": "What the business sells/does",
  "industry": "Industry category",
  "target_audience": "Who the target customer is",
  "tone": "Marketing tone (professional/casual/luxury/fun/bold)",
  "usps": ["Unique selling point 1", "USP 2", "USP 3"],
  "product_features": ["Feature 1", "Feature 2", "Feature 3"],
  "mood": "Brand mood/feeling",
  "tagline": "A suggested tagline for the brand"
}

Return ONLY the JSON object, no markdown formatting.`;

    const result = await model.generateContent(prompt);
    const text = result.response.text();

    let brandData;
    try {
      const cleaned = text.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
      brandData = JSON.parse(cleaned);
    } catch {
      return NextResponse.json({ error: "Failed to parse brand data" }, { status: 500 });
    }

    return NextResponse.json({ brandData });
  } catch (error) {
    console.error("Brand analysis error:", error);
    return NextResponse.json({ error: "Brand analysis failed" }, { status: 500 });
  }
}
