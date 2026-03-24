import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { resolveImageModel } from "@/lib/gemini/models";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { generateImage } from "@/lib/runway/client";
import { generateVeoVideo } from "@/lib/gemini/veo";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

// Veo video generation can take several minutes of polling — extend the timeout
export const maxDuration = 300; // 5 minutes

/**
 * Generate a single creative asset:
 *   type=image → Runway Gen-4 Image Turbo (2 credits), Gemini fallback
 *   type=video → Veo 3 (free via Gemini API), 8 seconds
 */
export async function POST(request: NextRequest) {
  try {
    const {
      brandData,
      customPrompt,
      modelId,
      type = "image",       // "image" | "video"
      orientation = "landscape", // "landscape" | "portrait" | "square"
      quality = "1080p",    // "720p" | "1080p"
      uploadedImages = [],  // project's uploaded product images
      useReferenceImages = true,
    } = await request.json();

    if (!brandData) {
      return NextResponse.json({ error: "Brand data required" }, { status: 400 });
    }

    const businessName = brandData.business_name || "Brand";
    const productDesc = brandData.product_description || "";
    const colors = brandData.colors || [];
    const style = brandData.style || "modern";
    const industry = brandData.industry || "";
    const targetAudience = brandData.target_audience || "";
    const usps = brandData.usps || [];
    const tone = brandData.tone || "professional";

    const basePrompt = buildPrompt({
      businessName, productDesc, colors, style, industry,
      targetAudience, usps, tone, customPrompt,
    });

    const supabase = await createServerSupabaseClient();
    const { data: { user } } = await supabase.auth.getUser();
    const userId = user?.id || "anonymous";

    if (type === "video") {
      // --- Video via Veo 3 ---
      const videoPrompt = [
        basePrompt,
        "Cinematic camera movement with smooth dolly or orbit around the subject.",
        "Professional color grading, consistent lighting throughout.",
        "Short-form ad — polished pacing, visually striking hero moment.",
        "No text overlays, no logos, no UI elements — pure visual storytelling.",
      ].join(" ");

      const aspectRatio = orientation === "portrait" ? "9:16" : "16:9";

      const result = await generateVeoVideo({
        prompt: videoPrompt,
        durationSeconds: 8,
        aspectRatio,
      });

      if (result.error) {
        console.error("Veo video generation error:", result.error);
        return NextResponse.json({ error: `Video generation failed: ${result.error}` }, { status: 500 });
      }

      if (result.videoBuffer) {
        const fileName = `${userId}/video-${Date.now()}.mp4`;
        const { data, error } = await supabase.storage
          .from("project-images")
          .upload(fileName, result.videoBuffer, { contentType: "video/mp4", upsert: false });

        if (error) {
          console.error("Supabase video upload error:", error);
          return NextResponse.json({ error: "Failed to upload generated video" }, { status: 500 });
        }

        if (data) {
          const { data: urlData } = supabase.storage
            .from("project-images")
            .getPublicUrl(data.path);
          return NextResponse.json({ url: urlData.publicUrl, type: "video", source: "video" });
        }
      }

      return NextResponse.json({ error: "Video generation failed — no video data returned" }, { status: 500 });
    }

    // --- Image via Runway (Gemini fallback) ---
    const imageRatio = getImageRatio(orientation, quality);

    try {
      // Convert project's uploaded images to base64 data URIs for Runway
      // (Runway can't always fetch external URLs, but accepts data URIs)
      const referenceImages: { uri: string }[] = [];
      if (useReferenceImages) {
        const imageUrls = (uploadedImages as string[])
          .filter((url: string) => typeof url === "string" && url.length > 0)
          .slice(0, 3);

        for (const imageUrl of imageUrls) {
          try {
            const imgRes = await fetch(imageUrl);
            if (!imgRes.ok) continue;
            const buf = Buffer.from(await imgRes.arrayBuffer());
            const contentType = imgRes.headers.get("content-type") || "image/png";
            const dataUri = `data:${contentType};base64,${buf.toString("base64")}`;
            referenceImages.push({ uri: dataUri });
          } catch {
            // Skip images that can't be fetched
          }
        }
      }

      const urls = await generateImage({ promptText: basePrompt, ratio: imageRatio, referenceImages });
      if (urls.length > 0) {
        const persistedUrl = await persistToSupabase(supabase, userId, urls[0], `image-${Date.now()}.png`);
        return NextResponse.json({ url: persistedUrl || urls[0], type: "image", source: "image" });
      }
      throw new Error("No output");
    } catch (err) {
      console.error("Runway failed, trying Gemini:", err);
      const fallback = await generateGeminiFallback(genAI, modelId, basePrompt, supabase, userId);
      return NextResponse.json({ url: fallback, type: "image", source: "fallback" });
    }
  } catch (error) {
    console.error("Creative generation error:", error);
    return NextResponse.json({ error: "Generation failed" }, { status: 500 });
  }
}

// --- Helpers ---

function buildPrompt(ctx: {
  businessName: string;
  productDesc: string;
  colors: string[];
  style: string;
  industry: string;
  targetAudience: string;
  usps: string[];
  tone: string;
  customPrompt?: string;
}): string {
  const trimmedPrompt = typeof ctx.customPrompt === "string" ? ctx.customPrompt.trim() : "";
  const parts = [
    `Create a premium ad creative for "${ctx.businessName}".`,
    trimmedPrompt && `Primary creative brief: ${trimmedPrompt}.`,
    trimmedPrompt && "Treat the primary creative brief as the highest-priority instruction for subject matter, scene, composition, and mood.",
    trimmedPrompt && "Do not replace the requested concept with a generic product shot or unrelated stock scene.",
    ctx.productDesc && `Product or offer context: ${ctx.productDesc}.`,
    ctx.industry && `Industry: ${ctx.industry}.`,
    ctx.targetAudience && `Audience resonance: ${ctx.targetAudience}.`,
    ctx.usps.length > 0 && `Key differentiators to hint at visually: ${ctx.usps.join(", ")}.`,
    ctx.colors.length > 0 && `Brand palette: ${ctx.colors.join(", ")}. Use these as accents in lighting, styling, or environment.`,
    `Visual style: ${ctx.style}. Brand tone: ${ctx.tone}.`,
    "Keep the result recognizably on-brand, but never let generic brand defaults override the primary creative brief.",
    "If reference images are provided, preserve the real product identity and materials while still following the requested concept.",
    "Shot on a professional camera with shallow depth of field.",
    "Studio-quality lighting with soft shadows and natural highlights.",
    "Clean, uncluttered composition with strong focal point.",
    "Photorealistic rendering — no AI artifacts, no distorted text, no warped geometry.",
    "Absolutely NO text, NO logos, NO watermarks, NO overlays of any kind.",
    "No generic stock-photo poses or expressions.",
  ];
  return parts.filter(Boolean).join(" ");
}

function getImageRatio(orientation: string, quality: string): string {
  const is1080 = quality === "1080p";
  switch (orientation) {
    case "portrait": return is1080 ? "1080:1440" : "720:960";
    case "square":   return is1080 ? "1080:1080" : "720:720";
    case "landscape":
    default:         return is1080 ? "1920:1080" : "1280:720";
  }
}

async function persistToSupabase(
  supabase: Awaited<ReturnType<typeof createServerSupabaseClient>>,
  userId: string,
  sourceUrl: string,
  fileName: string
): Promise<string | null> {
  try {
    const res = await fetch(sourceUrl);
    if (!res.ok) return null;
    const buffer = Buffer.from(await res.arrayBuffer());
    const contentType = res.headers.get("content-type") || "image/png";
    const path = `${userId}/generated/${fileName}`;
    const { data, error } = await supabase.storage
      .from("project-images")
      .upload(path, buffer, { contentType, upsert: false });
    if (error || !data) return null;
    const { data: urlData } = supabase.storage
      .from("project-images")
      .getPublicUrl(data.path);
    return urlData.publicUrl;
  } catch {
    return null;
  }
}

async function generateGeminiFallback(
  genAI: GoogleGenerativeAI,
  modelId: string | undefined,
  prompt: string,
  supabase: Awaited<ReturnType<typeof createServerSupabaseClient>>,
  userId: string
): Promise<string> {
  try {
    const imageModel = genAI.getGenerativeModel({
      model: resolveImageModel(modelId),
      generationConfig: {
        // @ts-expect-error - responseModalities supported in API but not SDK types
        responseModalities: ["TEXT", "IMAGE"],
      },
    });
    const result = await imageModel.generateContent(prompt);
    const response = result.response;
    if (response.candidates?.[0]?.content?.parts) {
      for (const part of response.candidates[0].content.parts) {
        if (part.inlineData?.data) {
          const fileName = `${userId}/image-fallback-${Date.now()}.png`;
          const imageBuffer = Buffer.from(part.inlineData.data, "base64");
          const { data, error } = await supabase.storage
            .from("project-images")
            .upload(fileName, imageBuffer, { contentType: "image/png", upsert: false });
          if (!error && data) {
            const { data: urlData } = supabase.storage
              .from("project-images")
              .getPublicUrl(data.path);
            return urlData.publicUrl;
          }
        }
      }
    }
  } catch (err) {
    console.error("Gemini fallback also failed:", err);
  }
  return "https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=1400&q=80";
}
