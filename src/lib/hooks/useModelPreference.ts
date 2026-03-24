"use client";

import { useEffect, useState } from "react";
import {
  DEFAULT_GEMINI_MODEL,
  GEMINI_MODELS,
  normalizeModel,
  type GeminiModelValue,
} from "@/lib/gemini/models";

export { GEMINI_MODELS };
export type { GeminiModelValue };

const STORAGE_KEY = "equator_gemini_model";

export function useModelPreference() {
  const [model, setModelState] = useState<GeminiModelValue>(() => {
    if (typeof window === "undefined") {
      return DEFAULT_GEMINI_MODEL;
    }

    return normalizeModel(window.localStorage.getItem(STORAGE_KEY));
  });

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, model);
  }, [model]);

  function setModel(value: GeminiModelValue) {
    setModelState(normalizeModel(value));
  }

  return { model, setModel };
}
