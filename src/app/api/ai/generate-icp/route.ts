import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { resolveModel } from "@/lib/gemini/models";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

export async function POST(request: NextRequest) {
  try {
    const { brandData, model: modelId } = await request.json();

    const model = genAI.getGenerativeModel({ model: resolveModel(modelId) });

    const prompt = `Based on this brand data, generate a detailed Ideal Customer Profile (ICP) for ad targeting.

Brand Data:
${JSON.stringify(brandData, null, 2)}

Return a JSON object:
{
  "age_range": "25-45",
  "gender": "All / Male / Female",
  "interests": ["Interest 1", "Interest 2", "Interest 3", "Interest 4", "Interest 5"],
  "locations": ["Suggested location 1", "Suggested location 2"],
  "description": "2-3 sentence description of the ideal customer persona",
  "behaviors": ["Online behavior 1", "Behavior 2"],
  "pain_points": ["Pain point 1", "Pain point 2"],
  "platforms": ["Best platform 1", "Best platform 2"]
}

Return ONLY the JSON object, no markdown.`;

    const result = await model.generateContent(prompt);
    const text = result.response.text();

    let icp;
    try {
      const cleaned = text.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
      icp = JSON.parse(cleaned);
    } catch {
      return NextResponse.json({ error: "Failed to parse ICP" }, { status: 500 });
    }

    return NextResponse.json({ icp });
  } catch (error) {
    console.error("ICP generation error:", error);
    return NextResponse.json({ error: "ICP generation failed" }, { status: 500 });
  }
}
