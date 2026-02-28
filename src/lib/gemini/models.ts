export const VALID_GEMINI_MODELS = [
  "gemini-2.5-flash",
  "gemini-2.5-flash-exp",
  "gemini-2.0-pro-exp",
  "gemini-1.5-pro",
  "gemini-1.5-flash",
] as const;

export const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash";

export function resolveModel(modelId?: string): string {
  if (modelId && (VALID_GEMINI_MODELS as readonly string[]).includes(modelId)) {
    return modelId;
  }
  return DEFAULT_GEMINI_MODEL;
}
