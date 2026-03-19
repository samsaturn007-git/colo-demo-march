"use client";

import { motion } from "framer-motion";
import { Eye } from "lucide-react";
import type { CreativePreview as CreativePreviewType } from "@/types";

interface CreativePreviewProps {
  preview: CreativePreviewType;
}

export function CreativePreview({ preview }: CreativePreviewProps) {
  const primaryColor = preview.colors?.[0] || "#ec4899";
  const secondaryColor = preview.colors?.[1] || "#8b5cf6";

  return (
    <div className="my-3">
      <div className="flex items-center gap-1.5 mb-2">
        <Eye className="w-3 h-3 text-pink-500" />
        <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Live Preview</span>
      </div>
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 shadow-sm"
      >
        {/* Mini ad card */}
        <div
          className="px-6 py-8 flex flex-col items-center text-center"
          style={{
            background: `linear-gradient(135deg, ${primaryColor}, ${secondaryColor})`,
          }}
        >
          <h3 className="text-lg font-bold text-white mb-2 drop-shadow-sm leading-tight">
            {preview.headline}
          </h3>
          <p className="text-sm text-white/80 mb-4 max-w-[240px]">
            {preview.tagline}
          </p>
          <div
            className="px-5 py-2 rounded-full text-sm font-bold shadow-lg"
            style={{
              backgroundColor: "rgba(255,255,255,0.95)",
              color: primaryColor,
            }}
          >
            {preview.cta}
          </div>
        </div>
        <div className="px-3 py-2 bg-slate-50 dark:bg-slate-800/50 flex items-center justify-between">
          <span className="text-[10px] text-slate-400 font-medium">{preview.style} style</span>
          <div className="flex gap-1">
            {preview.colors?.map((c, i) => (
              <div key={i} className="w-3 h-3 rounded-full border border-white/50 shadow-sm" style={{ backgroundColor: c }} />
            ))}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
