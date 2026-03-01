"use client";

import { useState } from "react";

export const GEMINI_MODELS = [
  { value: "gemini-2.5-flash", label: "Gemini 2.5 Flash", description: "Latest stable — fast and capable" },
  { value: "gemini-2.5-flash-exp", label: "Gemini 2.5 Flash (Exp)", description: "Experimental, cutting-edge features" },
  { value: "gemini-2.0-pro-exp", label: "Gemini 2.0 Pro (Exp)", description: "Most capable, experimental" },
  { value: "gemini-1.5-pro", label: "Gemini 1.5 Pro", description: "Advanced, stable" },
  { value: "gemini-1.5-flash", label: "Gemini 1.5 Flash", description: "Fast and lightweight" },
] as const;

export type GeminiModelValue = (typeof GEMINI_MODELS)[number]["value"];

const STORAGE_KEY = "equator_gemini_model";
const DEFAULT_MODEL: GeminiModelValue = "gemini-2.5-flash";

export function useModelPreference() {
  const [model, setModelState] = useState<GeminiModelValue>(() => {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem(STORAGE_KEY) as GeminiModelValue | null;
      if (stored && GEMINI_MODELS.some((m) => m.value === stored)) {
        return stored;
      }
    }
    return DEFAULT_MODEL;
  });

  function setModel(value: GeminiModelValue) {
    localStorage.setItem(STORAGE_KEY, value);
    setModelState(value);
  }

  return { model, setModel };
}
