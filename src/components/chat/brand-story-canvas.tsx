"use client";

import { motion } from "framer-motion";
import {
  Crown,
  Heart,
  BookOpen,
  Gem,
  MessageCircle,
  Users,
  Palette,
  CheckCircle2,
} from "lucide-react";
import type { BrandCanvas } from "@/types";

interface BrandStoryCanvasProps {
  canvas: BrandCanvas;
}

const fields: {
  key: keyof BrandCanvas;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
}[] = [
  { key: "archetype", label: "Brand Archetype", icon: Crown, color: "text-amber-500 bg-amber-50 dark:bg-amber-500/15" },
  { key: "emotionalHook", label: "Emotional Hook", icon: Heart, color: "text-rose-500 bg-rose-50 dark:bg-rose-500/15" },
  { key: "originStory", label: "Origin Story", icon: BookOpen, color: "text-indigo-500 bg-indigo-50 dark:bg-indigo-500/15" },
  { key: "valueProposition", label: "Value Proposition", icon: Gem, color: "text-emerald-500 bg-emerald-50 dark:bg-emerald-500/15" },
  { key: "brandVoice", label: "Brand Voice", icon: MessageCircle, color: "text-violet-500 bg-violet-50 dark:bg-violet-500/15" },
  { key: "targetAudience", label: "Target Audience", icon: Users, color: "text-sky-500 bg-sky-50 dark:bg-sky-500/15" },
  { key: "visualDirection", label: "Visual Direction", icon: Palette, color: "text-pink-500 bg-pink-50 dark:bg-pink-500/15" },
];

export function BrandStoryCanvas({ canvas }: BrandStoryCanvasProps) {
  const filledCount = fields.filter((f) => canvas[f.key]).length;
  const progress = Math.round((filledCount / fields.length) * 100);

  return (
    <div className="bg-white dark:bg-slate-900/80 backdrop-blur-xl rounded-2xl border border-slate-100 dark:border-slate-800/80 shadow-sm overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800/50">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">Brand Story Canvas</h3>
          <span className="text-xs font-semibold text-pink-500">{progress}%</span>
        </div>
        <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
          <motion.div
            className="h-full bg-gradient-to-r from-pink-500 to-violet-500 rounded-full"
            initial={{ width: 0 }}
            animate={{ width: `${progress}%` }}
            transition={{ duration: 0.5, ease: "easeOut" }}
          />
        </div>
      </div>

      {/* Fields */}
      <div className="p-4 space-y-2">
        {fields.map((field) => {
          const value = canvas[field.key];
          const Icon = field.icon;
          const colorClasses = field.color.split(" ");
          const iconColor = colorClasses[0];
          const bgColor = colorClasses.slice(1).join(" ");

          return (
            <motion.div
              key={field.key}
              initial={false}
              animate={{ opacity: value ? 1 : 0.5 }}
              className={`flex items-start gap-3 p-3 rounded-xl border transition-all ${
                value
                  ? "border-slate-100 dark:border-slate-800/50 bg-slate-50/50 dark:bg-slate-800/20"
                  : "border-dashed border-slate-200 dark:border-slate-700/50"
              }`}
            >
              <div className={`w-7 h-7 rounded-lg ${bgColor} flex items-center justify-center shrink-0 mt-0.5`}>
                {value ? (
                  <CheckCircle2 className={`w-3.5 h-3.5 ${iconColor}`} />
                ) : (
                  <Icon className={`w-3.5 h-3.5 ${iconColor} opacity-50`} />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-0.5">
                  {field.label}
                </p>
                {value ? (
                  <p className="text-xs text-slate-700 dark:text-slate-200 font-medium leading-relaxed line-clamp-2">
                    {value}
                  </p>
                ) : (
                  <p className="text-xs text-slate-400 dark:text-slate-500 italic">
                    Not yet discovered
                  </p>
                )}
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
