"use client";

import { motion } from "framer-motion";
import { CheckCircle2, CircleDot } from "lucide-react";
import type { DecisionCheckpoint as DecisionCheckpointType } from "@/types";

interface DecisionCheckpointProps {
  decision: DecisionCheckpointType;
  onSelect: (optionId: string, label: string) => void;
  disabled?: boolean;
  selectedId?: string;
}

export function DecisionCheckpoint({ decision, onSelect, disabled, selectedId }: DecisionCheckpointProps) {
  return (
    <div className="my-3">
      <p className="text-sm font-semibold text-slate-700 dark:text-slate-200 mb-3">
        {decision.question}
      </p>
      <div className="grid gap-2">
        {decision.options.map((option, i) => {
          const isSelected = selectedId === option.id;
          return (
            <motion.button
              key={option.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.06 }}
              disabled={disabled || !!selectedId}
              onClick={() => onSelect(option.id, option.label)}
              className={`w-full text-left px-4 py-3 rounded-xl border transition-all flex items-start gap-3 group ${
                isSelected
                  ? "border-pink-400 bg-pink-50 dark:bg-pink-500/15 dark:border-pink-500/40"
                  : selectedId
                    ? "border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/20 opacity-50"
                    : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/60 hover:border-pink-300 dark:hover:border-pink-500/30 hover:bg-pink-50/50 dark:hover:bg-pink-500/5"
              }`}
            >
              <div className="mt-0.5 shrink-0">
                {isSelected ? (
                  <CheckCircle2 className="w-4.5 h-4.5 text-pink-500" />
                ) : (
                  <CircleDot className="w-4.5 h-4.5 text-slate-300 dark:text-slate-600 group-hover:text-pink-400 transition-colors" />
                )}
              </div>
              <div>
                <span className="text-sm font-semibold text-slate-800 dark:text-slate-100 block">
                  {option.icon ? `${option.icon} ` : ""}{option.label}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 block">
                  {option.description}
                </span>
              </div>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
