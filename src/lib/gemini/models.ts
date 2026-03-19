export const VALID_GEMINI_MODELS = [
  "gemini-2.5-flash",
  "gemini-2.5-flash-exp",
  "gemini-3.1-flash-lite",
] as const;

export const DEFAULT_GEMINI_MODEL = "gemini-3.1-flash-lite";

export function resolveModel(modelId?: string): string {
  if (modelId && (VALID_GEMINI_MODELS as readonly string[]).includes(modelId)) {
    return modelId;
  }
  return DEFAULT_GEMINI_MODEL;
}
