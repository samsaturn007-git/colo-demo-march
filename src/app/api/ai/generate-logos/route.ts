import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { resolveModel } from "@/lib/gemini/models";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

const FONT_OPTIONS = [
  "Inter", "Playfair Display", "Montserrat", "Raleway", "Poppins",
  "Oswald", "Bebas Neue", "Lora", "Merriweather", "Space Grotesk",
  "DM Sans", "Outfit", "Sora", "Crimson Text", "Archivo Black",
];

const ICON_OPTIONS = [
  "sparkles", "zap", "flame", "star", "diamond", "hexagon", "circle",
  "shield", "crown", "leaf", "mountain", "wave", "bolt", "atom",
  "rocket", "heart", "sun", "moon", "compass", "feather", "globe",
  "cube", "layers", "target", "droplet", "infinity", "triangle",
];

export async function POST(request: NextRequest) {
  try {
    const { brandData, projectName, model: modelId } = await request.json();

    if (!projectName) {
      return NextResponse.json({ error: "Project name is required" }, { status: 400 });
    }

    const model = genAI.getGenerativeModel({ model: resolveModel(modelId) });

    const prompt = `You are a world-class logo designer. Generate 8 distinct logo template configurations for a brand.

BRAND DETAILS:
- Name: ${projectName}
- Industry: ${brandData?.industry || "General"}
- Style/Mood: ${brandData?.style || "Modern"} / ${brandData?.mood || "Professional"}
- Tone: ${brandData?.tone || "Professional"}
- Description: ${brandData?.product_description || "A modern brand"}
- Brand Colors: ${JSON.stringify(brandData?.colors || ["#DB4F8A", "#1F2937"])}

AVAILABLE FONTS: ${JSON.stringify(FONT_OPTIONS)}
AVAILABLE ICONS: ${JSON.stringify(ICON_OPTIONS)}

Generate exactly 8 logo templates with DIVERSE styles. Each template should feel distinct. Mix these layout types:
1. "wordmark" - Text-only logo with distinctive typography
2. "monogram" - 1-2 letter abbreviation in a styled container
3. "icon-left" - Icon to the left of the brand name
4. "icon-top" - Icon above the brand name
5. "seal" - Circular badge/seal style with border
6. "emblem" - Icon integrated into a shaped container with text

For each template, return a JSON object with these fields:
- id: unique string (e.g. "template-1")
- name: descriptive name (e.g. "Modern Minimal", "Bold Emblem")
- layout: one of "wordmark", "monogram", "icon-left", "icon-top", "seal", "emblem"
- icon: one of the available icons (pick icons that match the industry/mood)
- fontFamily: one of the available fonts
- fontWeight: 400-900
- fontSize: 24-48 (in px)
- letterSpacing: -1 to 8 (in px)
- iconSize: 24-64 (in px)
- borderRadius: 0-999 (in px, use 999 for full circle)
- padding: 16-48 (in px)
- backgroundColor: hex color (use brand colors or complementary)
- textColor: hex color
- iconColor: hex color
- borderColor: hex color
- borderWidth: 0-3 (in px)
- tagline: optional short tagline for the brand (max 5 words), include on ~3 templates
- taglineFontSize: 10-14 if tagline is present

IMPORTANT RULES:
- Use the brand's actual colors as primary palette, derive variations for contrast
- Ensure text is always readable against background (high contrast)
- Make each template visually distinct (vary layouts, colors, fonts, icons)
- At least 2 templates should use dark backgrounds with light text
- At least 2 should use light/white backgrounds
- Include at least one of each layout type across the 8 templates

Return ONLY a valid JSON array of 8 template objects. No markdown, no explanation.`;

    const result = await model.generateContent(prompt);
    const text = result.response.text().trim();

    // Extract JSON from response
    let templates;
    const jsonMatch = text.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      templates = JSON.parse(jsonMatch[0]);
    } else {
      templates = JSON.parse(text);
    }

    // Validate and sanitize
    const validLayouts = ["wordmark", "monogram", "icon-left", "icon-top", "seal", "emblem"];
    templates = templates.slice(0, 8).map((t: Record<string, unknown>, i: number) => ({
      id: t.id || `template-${i + 1}`,
      name: t.name || `Template ${i + 1}`,
      layout: validLayouts.includes(t.layout as string) ? t.layout : "wordmark",
      icon: ICON_OPTIONS.includes(t.icon as string) ? t.icon : "sparkles",
      fontFamily: FONT_OPTIONS.includes(t.fontFamily as string) ? t.fontFamily : "Inter",
      fontWeight: Math.min(Math.max(Number(t.fontWeight) || 600, 400), 900),
      fontSize: Math.min(Math.max(Number(t.fontSize) || 32, 16), 64),
      letterSpacing: Math.min(Math.max(Number(t.letterSpacing) || 0, -2), 12),
      iconSize: Math.min(Math.max(Number(t.iconSize) || 32, 16), 80),
      borderRadius: Math.min(Math.max(Number(t.borderRadius) || 12, 0), 999),
      padding: Math.min(Math.max(Number(t.padding) || 24, 8), 64),
      backgroundColor: /^#[0-9a-fA-F]{6}$/.test(t.backgroundColor as string) ? t.backgroundColor : "#ffffff",
      textColor: /^#[0-9a-fA-F]{6}$/.test(t.textColor as string) ? t.textColor : "#1F2937",
      iconColor: /^#[0-9a-fA-F]{6}$/.test(t.iconColor as string) ? t.iconColor : "#DB4F8A",
      borderColor: /^#[0-9a-fA-F]{6}$/.test(t.borderColor as string) ? t.borderColor : "#e5e7eb",
      borderWidth: Math.min(Math.max(Number(t.borderWidth) || 0, 0), 4),
      tagline: typeof t.tagline === "string" ? t.tagline.slice(0, 40) : undefined,
      taglineFontSize: t.tagline ? Math.min(Math.max(Number(t.taglineFontSize) || 11, 8), 16) : undefined,
    }));

    return NextResponse.json({ templates });
  } catch (error) {
    console.error("Logo generation error:", error);
    return NextResponse.json(
      { error: "Failed to generate logo templates" },
      { status: 500 }
    );
  }
}
