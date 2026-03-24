/**
 * Veo video generation via the @google/genai SDK.
 *
 * Uses Veo 3.0 for high-quality 8-second reel video generation.
 * Falls back gracefully if generation fails.
 */
import { GoogleGenAI } from "@google/genai";
import { readFile, unlink } from "fs/promises";
import { join } from "path";
import { tmpdir } from "os";

const POLL_INTERVAL_MS = 10_000; // 10 seconds between polls
const MAX_POLL_ATTEMPTS = 60; // 10 min max wait

let _ai: GoogleGenAI | null = null;

function getAI(): GoogleGenAI {
  if (!_ai) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error("GEMINI_API_KEY is not set");
    _ai = new GoogleGenAI({ apiKey });
  }
  return _ai;
}

export interface VeoVideoResult {
  videoUrl: string | null;
  videoBuffer: Buffer | null;
  error?: string;
}

/**
 * Generate a video using Veo 3.0.
 *
 * Returns the raw video buffer for upload to Supabase storage,
 * since Veo stores files server-side for only 2 days.
 *
 * Veo 3 supports durations: 4, 6, 8 seconds.
 */
export async function generateVeoVideo(options: {
  prompt: string;
  durationSeconds?: number; // 4, 6, or 8 for Veo 3
  aspectRatio?: "16:9" | "9:16";
}): Promise<VeoVideoResult> {
  const ai = getAI();

  // Veo 3 supports 4, 6, 8 — snap to nearest valid value
  const raw = options.durationSeconds || 8;
  const duration = raw <= 5 ? 4 : raw <= 7 ? 6 : 8;

  try {
    // Start video generation
    let operation = await ai.models.generateVideos({
      model: "veo-3.0-generate-001",
      prompt: options.prompt.slice(0, 1024),
      config: {
        aspectRatio: options.aspectRatio || "16:9",
        durationSeconds: duration,
        personGeneration: "allow_all",
      },
    });

    // Poll until done
    for (let attempt = 0; attempt < MAX_POLL_ATTEMPTS; attempt++) {
      if (operation.done) break;
      await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
      operation = await ai.operations.getVideosOperation({ operation });
    }

    if (!operation.done) {
      return { videoUrl: null, videoBuffer: null, error: "Video generation timed out" };
    }

    // Extract the generated video
    const generatedVideos = operation.response?.generatedVideos;
    if (!generatedVideos || generatedVideos.length === 0) {
      console.error("Veo response had no generatedVideos. Full response:", JSON.stringify(operation.response, null, 2));
      return { videoUrl: null, videoBuffer: null, error: "No videos generated" };
    }

    const videoFile = generatedVideos[0].video;
    if (!videoFile) {
      console.error("Veo generatedVideos[0] had no video field:", JSON.stringify(generatedVideos[0], null, 2));
      return { videoUrl: null, videoBuffer: null, error: "No video file in response" };
    }

    // Get video data — try inline bytes, then SDK download, then direct fetch
    let videoBuffer: Buffer | null = null;

    if (videoFile.videoBytes) {
      // Inline base64 video bytes
      videoBuffer = Buffer.from(videoFile.videoBytes, "base64");
    }

    // Use SDK's authenticated download (works for Google-hosted URIs that reject plain fetch)
    if (!videoBuffer) {
      const tmpPath = join(tmpdir(), `veo-${Date.now()}.mp4`);
      try {
        await ai.files.download({
          file: generatedVideos[0],
          downloadPath: tmpPath,
        });
        videoBuffer = await readFile(tmpPath);
      } catch (downloadErr) {
        console.error("SDK file download failed:", downloadErr instanceof Error ? downloadErr.message : downloadErr);
      } finally {
        unlink(tmpPath).catch(() => {});
      }
    }

    // Last resort: plain fetch on the URI
    if (!videoBuffer && videoFile.uri) {
      try {
        const fetchRes = await fetch(videoFile.uri);
        if (fetchRes.ok) {
          videoBuffer = Buffer.from(await fetchRes.arrayBuffer());
        } else {
          console.error(`Veo video URI fetch failed: ${fetchRes.status} ${fetchRes.statusText}`);
        }
      } catch (fetchErr) {
        console.error("Veo video URI fetch error:", fetchErr);
      }
    }

    if (!videoBuffer) {
      console.error("Could not retrieve video data. videoFile keys:", Object.keys(videoFile), "uri:", videoFile.uri, "hasVideoBytes:", !!videoFile.videoBytes);
      return { videoUrl: null, videoBuffer: null, error: "Could not retrieve video data" };
    }

    return {
      videoUrl: videoFile.uri || null,
      videoBuffer,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Veo generation failed";
    console.error("Veo video generation error:", message);
    return { videoUrl: null, videoBuffer: null, error: message };
  }
}
