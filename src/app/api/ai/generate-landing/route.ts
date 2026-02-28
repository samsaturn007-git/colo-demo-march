import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { resolveModel } from "@/lib/gemini/models";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

export async function POST(request: NextRequest) {
  try {
    const { brandData, template, preferences, model: modelId } = await request.json();

    const model = genAI.getGenerativeModel({ model: resolveModel(modelId) });

    const prompt = `You are a landing page designer. Generate a complete, beautiful, conversion-optimized landing page as a single HTML file with inline Tailwind CSS classes.

Brand Information:
${JSON.stringify(brandData, null, 2)}

Template Style: ${template || "modern"}
${preferences ? `Additional Preferences: ${preferences}` : ""}

Requirements:
1. Use Tailwind CSS classes (assume Tailwind CDN is loaded)
2. Include these sections: Hero, Features/Benefits, Social Proof/Testimonials, CTA, Footer
3. Use the brand colors provided (map them to background colors, text colors, and accent colors)
4. Include a lead capture form with name, email, and phone fields
5. The form should POST to "/api/leads" with the project_id as a hidden field
6. Make it fully responsive
7. Use modern, clean design with good spacing and typography
8. Include placeholder images using https://placehold.co/600x400/hex/white format (use brand colors in hex without #)
9. Add smooth scroll and hover effects with Tailwind classes

Return ONLY the complete HTML content (everything inside <body>), no <html>, <head>, or <body> tags. No markdown formatting.
Start directly with the first div element.`;

    const result = await model.generateContent(prompt);
    let html = result.response.text();

    // Clean up response
    html = html.replace(/```html\n?/g, "").replace(/```\n?/g, "").trim();

    return NextResponse.json({ html });
  } catch (error) {
    console.error("Landing page generation error:", error);
    return NextResponse.json({ error: "Generation failed" }, { status: 500 });
  }
}
