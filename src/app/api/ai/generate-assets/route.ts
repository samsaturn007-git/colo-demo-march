import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { resolveImageModel } from "@/lib/gemini/models";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

/**
 * Generate supplementary visual assets (icons, banners, decorative images)
 * using Gemini's image generation capability, styled to match the product images.
 *
 * Returns both generated image URLs and SVG assets for direct HTML injection.
 */
export async function POST(request: NextRequest) {
  try {
    const {
      productImages,
      brandData,
      template,
      assetTypes,
      modelId,
    } = await request.json();

    if (!brandData) {
      return NextResponse.json({ error: "Brand data required" }, { status: 400 });
    }

    const businessName = brandData.business_name || "Brand";
    const industry = brandData.industry || "";
    const colors = brandData.colors || [];
    const productDescription = brandData.product_description || "";
    const primaryColor = colors[0] || "#6366f1";
    const secondaryColor = colors[1] || "#ec4899";

    const requestedAssets = assetTypes || [
      "hero-background",
      "feature-icons",
      "cta-background",
      "trust-badges",
    ];

    // Fetch product images as base64 for visual reference (max 2)
    const imageParts: Array<{ inlineData: { data: string; mimeType: string } }> = [];
    if (productImages?.length > 0) {
      for (const url of productImages.slice(0, 2)) {
        try {
          const response = await fetch(url);
          const buffer = await response.arrayBuffer();
          const base64 = Buffer.from(buffer).toString("base64");
          const mimeType = response.headers.get("content-type") || "image/jpeg";
          imageParts.push({ inlineData: { data: base64, mimeType } });
        } catch {
          // Skip failed fetches
        }
      }
    }

    // Try image generation first, fall back to SVG
    const generatedAssets: Record<string, string> = {};

    // Only attempt image gen for a single key asset to save time
    const primaryAsset = requestedAssets[0] || "hero-background";
    try {
      const imageModel = genAI.getGenerativeModel({
        model: resolveImageModel(modelId),
        generationConfig: {
          // @ts-expect-error - responseModalities supported in API but not SDK types
          responseModalities: ["TEXT", "IMAGE"],
        },
      });

      const imagePrompt = getImagePrompt(primaryAsset, {
        businessName,
        industry,
        primaryColor,
        secondaryColor,
        template: template || "Product Spotlight",
        productDescription,
      });

      const parts: Array<string | { inlineData: { data: string; mimeType: string } }> = [imagePrompt];
      if (imageParts.length > 0) parts.push(...imageParts);

      const result = await imageModel.generateContent(parts);
      const response = result.response;

      if (response.candidates?.[0]?.content?.parts) {
        for (const part of response.candidates[0].content.parts) {
          if (part.inlineData?.data) {
            const supabase = await createServerSupabaseClient();
            const { data: { user } } = await supabase.auth.getUser();

            if (user) {
              const fileName = `${user.id}/generated-${primaryAsset}-${Date.now()}.png`;
              const imageBuffer = Buffer.from(part.inlineData.data, "base64");

              const { data: uploadData, error: uploadError } = await supabase.storage
                .from("project-images")
                .upload(fileName, imageBuffer, {
                  contentType: "image/png",
                  upsert: false,
                });

              if (!uploadError && uploadData) {
                const { data: urlData } = supabase.storage
                  .from("project-images")
                  .getPublicUrl(uploadData.path);

                generatedAssets[primaryAsset] = urlData.publicUrl;
              }
            }
            break;
          }
        }
      }
    } catch (err) {
      console.error("Image generation failed, falling back to SVG:", err);
    }

    // Always generate SVG assets — these are lightweight and reliable
    const svgAssets = generateInlineSVGAssets({
      primaryColor,
      secondaryColor,
      industry,
      businessName,
    });

    return NextResponse.json({
      assets: { ...svgAssets, ...generatedAssets },
      imageAssets: generatedAssets,
      svgAssets,
      type: Object.keys(generatedAssets).length > 0 ? "mixed" : "svg",
    });
  } catch (error) {
    console.error("Asset generation error:", error);
    return NextResponse.json({ error: "Asset generation failed" }, { status: 500 });
  }
}

function getImagePrompt(
  assetType: string,
  context: {
    businessName: string;
    industry: string;
    primaryColor: string;
    secondaryColor: string;
    template: string;
    productDescription: string;
  }
): string {
  const prompts: Record<string, string> = {
    "hero-background": `Generate a premium hero background image for a product showcase landing page for a ${context.industry} brand called "${context.businessName}". Product: ${context.productDescription}. Style: ${context.template} product aesthetic. Use colors ${context.primaryColor} and ${context.secondaryColor}. Wide 16:9 composition, elegant enough for text overlay, with spotlight gradients, premium abstract forms, and a strong sense of product framing. Do NOT include any text, logos, packaging labels, or words.`,
    "feature-icons": `Generate a set of 6 modern product-feature icons in a 3x2 grid for a ${context.industry} brand. Product: ${context.productDescription}. The icons should feel premium, clean, and product-oriented instead of startup-SaaS. Use colors ${context.primaryColor} and ${context.secondaryColor}. Consistent style, light or transparent background.`,
    "cta-background": `Generate a dramatic bottom-of-page CTA background for a ${context.industry} product landing page. ${context.template} product style with a premium gradient from ${context.primaryColor} to ${context.secondaryColor}. Wide format, dark or rich enough for light text overlay, with flowing shapes and spotlight energy. No text or logos.`,
    "trust-badges": `Generate 4 professional trust badges for a ${context.industry} brand: quality guarantee, secure, fast delivery, satisfaction. Clean style using ${context.primaryColor}. Horizontal row, consistent sizing.`,
  };
  return prompts[assetType] || prompts["hero-background"];
}

/**
 * Generate deterministic inline SVG assets. These are always available
 * and are injected directly into the landing page HTML post-generation.
 */
function generateInlineSVGAssets(context: {
  primaryColor: string;
  secondaryColor: string;
  industry: string;
  businessName: string;
}): Record<string, string> {
  const p = context.primaryColor;
  const s = context.secondaryColor;

  return {
    "svg-hero-decoration": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" class="absolute inset-0 w-full h-full opacity-20 pointer-events-none"><defs><radialGradient id="hg1" cx="30%" cy="30%"><stop offset="0%" stop-color="${p}" stop-opacity="0.4"/><stop offset="100%" stop-color="${p}" stop-opacity="0"/></radialGradient><radialGradient id="hg2" cx="70%" cy="70%"><stop offset="0%" stop-color="${s}" stop-opacity="0.3"/><stop offset="100%" stop-color="${s}" stop-opacity="0"/></radialGradient></defs><circle cx="240" cy="180" r="280" fill="url(#hg1)"/><circle cx="560" cy="420" r="220" fill="url(#hg2)"/><circle cx="650" cy="150" r="100" fill="${p}" opacity="0.08"/><circle cx="100" cy="450" r="80" fill="${s}" opacity="0.06"/></svg>`,

    "svg-feature-icon-star": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${p}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" class="w-8 h-8"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87L18.18 22 12 18.27 5.82 22 7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>`,

    "svg-feature-icon-shield": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${p}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" class="w-8 h-8"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`,

    "svg-feature-icon-zap": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${p}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" class="w-8 h-8"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>`,

    "svg-feature-icon-heart": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${p}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" class="w-8 h-8"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>`,

    "svg-feature-icon-target": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${p}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" class="w-8 h-8"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>`,

    "svg-feature-icon-users": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${p}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" class="w-8 h-8"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,

    "svg-check": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${p}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" class="w-5 h-5"><path d="M5 13l4 4L19 7"/></svg>`,

    "svg-arrow-right": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="w-5 h-5 inline-block ml-2"><path d="M5 12h14M12 5l7 7-7 7"/></svg>`,

    "svg-lock": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" class="w-4 h-4"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`,

    "svg-trust-badge": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" class="w-10 h-10"><path d="M24 4L6 12v12c0 11 8 18 18 20 10-2 18-9 18-20V12L24 4z" fill="${p}" opacity="0.12" stroke="${p}" stroke-width="1.5"/><path d="M20 25l4 4 8-8" fill="none" stroke="${p}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,

    "svg-section-divider": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1440 60" preserveAspectRatio="none" class="w-full h-12"><path d="M0,30 C240,60 480,0 720,30 C960,60 1200,0 1440,30 L1440,60 L0,60 Z" fill="${p}" opacity="0.06"/></svg>`,

    "svg-cta-decoration": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 400" class="absolute inset-0 w-full h-full opacity-10 pointer-events-none"><defs><linearGradient id="cg1" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${p}" stop-opacity="0.3"/><stop offset="100%" stop-color="${s}" stop-opacity="0.1"/></linearGradient></defs><circle cx="500" cy="50" r="150" fill="url(#cg1)"/><circle cx="80" cy="350" r="120" fill="${s}" opacity="0.15"/><circle cx="400" cy="300" r="80" fill="${p}" opacity="0.08"/></svg>`,

    "svg-quote": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="${p}" opacity="0.1" class="w-16 h-16"><path d="M14.017 21v-7.391c0-5.704 3.731-9.57 8.983-10.609l.995 2.151c-2.432.917-3.995 3.638-3.995 5.849h4v10H14.017zM0 21v-7.391c0-5.704 3.731-9.57 8.983-10.609l.995 2.151C7.546 6.068 5.983 8.789 5.983 11H10v10H0z"/></svg>`,
  };
}
