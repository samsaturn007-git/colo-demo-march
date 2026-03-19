"use client";

import { motion } from "framer-motion";
import { Check, Megaphone } from "lucide-react";
import type { CopyVariant } from "@/types";

interface CopyVariantsProps {
  variants: CopyVariant[];
  onSelect: (variant: CopyVariant) => void;
  selectedTone?: string;
}

export function CopyVariants({ variants, onSelect, selectedTone }: CopyVariantsProps) {
  const toneColors: Record<string, string> = {
    playful: "from-amber-400 to-orange-400",
    bold: "from-red-500 to-pink-500",
    authority: "from-indigo-500 to-violet-500",
    empathetic: "from-emerald-400 to-teal-400",
    luxury: "from-amber-500 to-yellow-600",
    professional: "from-slate-600 to-slate-700",
    casual: "from-sky-400 to-blue-400",
    witty: "from-fuchsia-500 to-pink-500",
  };

  return (
    <div className="my-3 space-y-2">
      <div className="flex items-center gap-2 mb-2">
        <Megaphone className="w-3.5 h-3.5 text-pink-500" />
        <span className="text-xs font-bold uppercase tracking-widest text-slate-400">Choose a tone</span>
      </div>
      <div className="grid gap-2">
        {variants.map((v, i) => {
          const isSelected = selectedTone === v.tone;
          const gradient = toneColors[v.tone.toLowerCase()] || "from-pink-500 to-violet-500";
          return (
            <motion.button
              key={i}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.08 }}
              onClick={() => onSelect(v)}
              className={`w-full text-left rounded-xl border overflow-hidden transition-all ${
                isSelected
                  ? "border-pink-400 dark:border-pink-500/40 ring-2 ring-pink-100 dark:ring-pink-500/10"
                  : selectedTone
                    ? "border-slate-100 dark:border-slate-800 opacity-50"
                    : "border-slate-200 dark:border-slate-700 hover:border-pink-300 dark:hover:border-pink-500/30"
              }`}
            >
              <div className={`px-4 py-2 bg-gradient-to-r ${gradient} flex items-center justify-between`}>
                <span className="text-xs font-bold text-white uppercase tracking-wide">
                  {v.tone}
                </span>
                {isSelected && <Check className="w-3.5 h-3.5 text-white" />}
              </div>
              <div className="px-4 py-3 bg-white dark:bg-slate-900/60">
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 mb-1">{v.headline}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{v.body}</p>
              </div>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
