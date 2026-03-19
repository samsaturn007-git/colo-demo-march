"use client";

import { motion } from "framer-motion";
import { Lightbulb } from "lucide-react";

interface SuggestedFollowupsProps {
  suggestions: string[];
  onSelect: (suggestion: string) => void;
  disabled?: boolean;
}

export function SuggestedFollowups({ suggestions, onSelect, disabled }: SuggestedFollowupsProps) {
  if (!suggestions.length) return null;

  return (
    <div className="flex flex-wrap gap-2 mt-3">
      {suggestions.map((s, i) => (
        <motion.button
          key={i}
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: i * 0.05 }}
          disabled={disabled}
          onClick={() => onSelect(s)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 rounded-full text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-pink-50 dark:hover:bg-pink-500/10 hover:border-pink-300 dark:hover:border-pink-500/30 hover:text-pink-600 dark:hover:text-pink-400 transition-all shadow-sm disabled:opacity-50"
        >
          <Lightbulb className="w-3 h-3" />
          {s}
        </motion.button>
      ))}
    </div>
  );
}
