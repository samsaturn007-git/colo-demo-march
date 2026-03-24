/**
 * Runway ML API client for image generation.
 *
 * Models used:
 *  - gen4_image_turbo: 2 credits/image (most cost-efficient)
 *
 * Video generation moved to Veo 2.0 (Gemini API) — 0 Runway credits.
 *
 * Credit budget: max 20 credits per project generation batch.
 *   3 images × 2 credits = 6 credits total.
 */

const RUNWAY_BASE_URL = "https://api.dev.runwayml.com";
const RUNWAY_API_VERSION = "2024-11-06";
const POLL_INTERVAL_MS = 5000; // Runway recommends no faster than 5s
const MAX_POLL_ATTEMPTS = 60; // 5 min max wait
const DEFAULT_REFERENCE_IMAGE_URI =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+b5n8AAAAASUVORK5CYII=";

// Credit costs
export const CREDITS = {
  IMAGE_TURBO: 2, // per image, any resolution
  VIDEO_GEN4_TURBO: 5, // per second
  VIDEO_GEN45: 12, // per second
} as const;

export const MAX_CREDITS_PER_BATCH = 20;

export interface RunwayTaskResult {
  id: string;
  status: "PENDING" | "THROTTLED" | "RUNNING" | "SUCCEEDED" | "FAILED";
  output?: string[];
  failure?: string;
  failureCode?: string;
}

function getHeaders(): Record<string, string> {
  const apiKey = process.env.RUNWAY_API_KEY;
  if (!apiKey) throw new Error("RUNWAY_API_KEY is not set");
  return {
    Authorization: `Bearer ${apiKey}`,
    "X-Runway-Version": RUNWAY_API_VERSION,
    "Content-Type": "application/json",
  };
}

/**
 * Poll a Runway task until it completes or fails.
 */
export async function pollTask(taskId: string): Promise<RunwayTaskResult> {
  for (let attempt = 0; attempt < MAX_POLL_ATTEMPTS; attempt++) {
    const res = await fetch(`${RUNWAY_BASE_URL}/v1/tasks/${taskId}`, {
      headers: getHeaders(),
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Runway poll error (${res.status}): ${text}`);
    }

    const task: RunwayTaskResult = await res.json();

    if (task.status === "SUCCEEDED") return task;
    if (task.status === "FAILED") {
      throw new Error(`Runway task failed: ${task.failure || task.failureCode || "unknown"}`);
    }

    // PENDING, THROTTLED, RUNNING — keep waiting
    await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
  }

  throw new Error("Runway task timed out after max poll attempts");
}

/**
 * Generate an image using Gen-4 Image Turbo.
 * Cost: 2 credits per image.
 *
 * Note: referenceImages is required by the API.
 * We use a data URI placeholder if no reference images are provided.
 */
export async function generateImage(options: {
  promptText: string;
  ratio?: string;
  referenceImages?: { uri: string; tag?: string }[];
  seed?: number;
}): Promise<string[]> {
  const body: Record<string, unknown> = {
    model: "gen4_image_turbo",
    promptText: options.promptText.slice(0, 1000),
    ratio: options.ratio || "1080:1080",
  };

  body.referenceImages = options.referenceImages?.length
    ? options.referenceImages.slice(0, 3)
    : [{ uri: DEFAULT_REFERENCE_IMAGE_URI }];

  if (options.seed !== undefined) {
    body.seed = options.seed;
  }

  const res = await fetch(`${RUNWAY_BASE_URL}/v1/text_to_image`, {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Runway image gen error (${res.status}): ${text}`);
  }

  const { id } = await res.json();
  const result = await pollTask(id);

  return result.output || [];
}

/**
 * Generate a short video using Gen-4 Turbo (text-to-video).
 * Cost: 5 credits/second.
 * Default: 2 seconds = 10 credits (cost-efficient).
 */
export async function generateVideo(options: {
  promptText: string;
  duration?: number; // 2–10 seconds
  ratio?: string;
  seed?: number;
}): Promise<string[]> {
  const duration = Math.min(Math.max(options.duration || 2, 2), 10);

  const body: Record<string, unknown> = {
    model: "gen4_turbo",
    promptText: options.promptText.slice(0, 1000),
    ratio: options.ratio || "1280:720",
    duration,
  };

  if (options.seed !== undefined) {
    body.seed = options.seed;
  }

  const res = await fetch(`${RUNWAY_BASE_URL}/v1/text_to_video`, {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Runway video gen error (${res.status}): ${text}`);
  }

  const { id } = await res.json();
  const result = await pollTask(id);

  return result.output || [];
}

/**
 * Generate a video from an image using Gen-4 Turbo (image-to-video).
 * More cost-efficient than text-to-video for reel-style content.
 * Cost: 5 credits/second.
 */
export async function generateVideoFromImage(options: {
  promptImage: string; // URL to source image
  promptText: string;
  duration?: number;
  ratio?: string;
  seed?: number;
}): Promise<string[]> {
  const duration = Math.min(Math.max(options.duration || 2, 2), 10);

  const body: Record<string, unknown> = {
    model: "gen4_turbo",
    promptImage: options.promptImage,
    promptText: options.promptText.slice(0, 1000),
    ratio: options.ratio || "1280:720",
    duration,
  };

  if (options.seed !== undefined) {
    body.seed = options.seed;
  }

  const res = await fetch(`${RUNWAY_BASE_URL}/v1/image_to_video`, {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Runway img-to-video error (${res.status}): ${text}`);
  }

  const { id } = await res.json();
  const result = await pollTask(id);

  return result.output || [];
}

/**
 * Calculate the total credits needed for a generation batch.
 */
export function calculateBatchCredits(options: {
  imageCount: number;
  videoDuration: number; // seconds
  videoModel?: "gen4_turbo" | "gen4.5";
}): number {
  const imageCost = options.imageCount * CREDITS.IMAGE_TURBO;
  const videoRate =
    options.videoModel === "gen4.5"
      ? CREDITS.VIDEO_GEN45
      : CREDITS.VIDEO_GEN4_TURBO;
  const videoCost = options.videoDuration * videoRate;
  return imageCost + videoCost;
}

/**
 * Check remaining Runway credit balance.
 */
export async function getOrganizationCredits(): Promise<number> {
  try {
    const res = await fetch(`${RUNWAY_BASE_URL}/v1/organization`, {
      headers: getHeaders(),
    });
    if (!res.ok) return -1;
    const data = await res.json();
    return data.credits ?? -1;
  } catch {
    return -1;
  }
}
