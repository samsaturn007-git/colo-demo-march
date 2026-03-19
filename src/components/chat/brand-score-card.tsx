"use client";

import { motion } from "framer-motion";
import { TrendingUp, Sparkles, Shield, Heart } from "lucide-react";
import type { BrandScore } from "@/types";

interface BrandScoreCardProps {
  score: BrandScore;
}

function ScoreBar({ label, value, icon: Icon, color }: {
  label: string;
  value: number;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Icon className={`w-3 h-3 ${color}`} />
          <span className="text-xs font-medium text-slate-600 dark:text-slate-300">{label}</span>
        </div>
        <span className="text-xs font-bold text-slate-800 dark:text-slate-100">{value}/10</span>
      </div>
      <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
        <motion.div
          className={`h-full rounded-full ${
            value >= 8 ? "bg-emerald-400" : value >= 5 ? "bg-amber-400" : "bg-red-400"
          }`}
          initial={{ width: 0 }}
          animate={{ width: `${value * 10}%` }}
          transition={{ duration: 0.6, ease: "easeOut" }}
        />
      </div>
    </div>
  );
}

export function BrandScoreCard({ score }: BrandScoreCardProps) {
  const overallColor = score.overall >= 8 ? "text-emerald-500" : score.overall >= 5 ? "text-amber-500" : "text-red-500";
  const overallBg = score.overall >= 8 ? "bg-emerald-50 dark:bg-emerald-500/15" : score.overall >= 5 ? "bg-amber-50 dark:bg-amber-500/15" : "bg-red-50 dark:bg-red-500/15";

  return (
    <div className="my-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/60 overflow-hidden">
      {/* Overall score header */}
      <div className={`px-4 py-3 ${overallBg} flex items-center justify-between`}>
        <div className="flex items-center gap-2">
          <TrendingUp className={`w-4 h-4 ${overallColor}`} />
          <span className="text-sm font-bold text-slate-800 dark:text-slate-100">Brand Story Score</span>
        </div>
        <span className={`text-2xl font-bold ${overallColor}`}>{score.overall}<span className="text-sm font-medium text-slate-400">/10</span></span>
      </div>

      <div className="p-4 space-y-3">
        <ScoreBar label="Clarity" value={score.clarity} icon={Sparkles} color="text-sky-500" />
        <ScoreBar label="Differentiation" value={score.differentiation} icon={Shield} color="text-violet-500" />
        <ScoreBar label="Emotional Appeal" value={score.emotionalAppeal} icon={Heart} color="text-rose-500" />
      </div>

      {score.feedback && (
        <div className="px-4 pb-4">
          <p className="text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/50 rounded-lg p-3 leading-relaxed">
            {score.feedback}
          </p>
        </div>
      )}
    </div>
  );
}
