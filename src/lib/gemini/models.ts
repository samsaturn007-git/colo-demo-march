export const GEMINI_MODELS = [
  {
    value: "gemini-2.5-flash",
    label: "Gemini 2.5 Flash",
    description: "Stable, fast, and capable for most tasks",
  },
  {
    value: "gemini-2.5-flash-lite",
    label: "Gemini 2.5 Flash-Lite",
    description: "Lower-cost multimodal option for lightweight generation",
  },
  {
    value: "gemini-3.1-flash-lite-preview",
    label: "Gemini 3.1 Flash-Lite (Preview)",
    description: "Latest preview for ultra-fast lightweight workflows",
  },
] as const;

export const GEMINI_IMAGE_MODELS = [
  {
    value: "gemini-2.5-flash-image",
    label: "Gemini 2.5 Flash Image",
    description: "Stable native image generation for production asset workflows",
  },
  {
    value: "gemini-3.1-flash-image-preview",
    label: "Gemini 3.1 Flash Image Preview",
    description: "Latest preview image model for faster high-volume generation",
  },
] as const;

export type GeminiModelValue = (typeof GEMINI_MODELS)[number]["value"];
export type GeminiImageModelValue = (typeof GEMINI_IMAGE_MODELS)[number]["value"];

export const VALID_GEMINI_MODELS = GEMINI_MODELS.map((model) => model.value);
export const VALID_GEMINI_IMAGE_MODELS = GEMINI_IMAGE_MODELS.map(
  (model) => model.value
);

export const DEFAULT_GEMINI_MODEL: GeminiModelValue = "gemini-2.5-flash";
export const DEFAULT_GEMINI_IMAGE_MODEL: GeminiImageModelValue =
  "gemini-2.5-flash-image";

const LEGACY_MODEL_ALIASES: Record<string, GeminiModelValue> = {
  "gemini-2.5-flash-exp": "gemini-2.5-flash",
  "gemini-3.1-flash-lite": "gemini-3.1-flash-lite-preview",
};

const LEGACY_IMAGE_MODEL_ALIASES: Record<string, GeminiImageModelValue> = {
  "gemini-2.0-flash-exp": "gemini-2.5-flash-image",
  "gemini-2.0-flash-exp-image-generation": "gemini-2.5-flash-image",
  "gemini-2.0-flash-preview-image-generation": "gemini-2.5-flash-image",
  "gemini-2.5-flash-image-preview": "gemini-2.5-flash-image",
};

const VALID_MODEL_SET = new Set<string>(VALID_GEMINI_MODELS);
const VALID_IMAGE_MODEL_SET = new Set<string>(VALID_GEMINI_IMAGE_MODELS);

export function normalizeModel(modelId?: string | null): GeminiModelValue {
  if (!modelId) {
    return DEFAULT_GEMINI_MODEL;
  }

  const normalizedId = modelId.trim();

  if (LEGACY_MODEL_ALIASES[normalizedId]) {
    return LEGACY_MODEL_ALIASES[normalizedId];
  }

  if (VALID_MODEL_SET.has(normalizedId)) {
    return normalizedId as GeminiModelValue;
  }

  return DEFAULT_GEMINI_MODEL;
}

export function resolveModel(modelId?: string | null): GeminiModelValue {
  return normalizeModel(modelId);
}

export function normalizeImageModel(
  modelId?: string | null
): GeminiImageModelValue {
  if (!modelId) {
    return DEFAULT_GEMINI_IMAGE_MODEL;
  }

  const normalizedId = modelId.trim();

  if (LEGACY_IMAGE_MODEL_ALIASES[normalizedId]) {
    return LEGACY_IMAGE_MODEL_ALIASES[normalizedId];
  }

  if (VALID_IMAGE_MODEL_SET.has(normalizedId)) {
    return normalizedId as GeminiImageModelValue;
  }

  return DEFAULT_GEMINI_IMAGE_MODEL;
}

export function resolveImageModel(
  modelId?: string | null
): GeminiImageModelValue {
  return normalizeImageModel(modelId);
}
