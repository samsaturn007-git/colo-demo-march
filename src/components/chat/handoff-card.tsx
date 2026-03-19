"use client";

import { motion } from "framer-motion";
import { ArrowRight, FileText, Sparkles, Megaphone, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { HandoffSignal, HandoffType } from "@/types";

interface HandoffCardProps {
  handoff: HandoffSignal;
  projectId: string;
  onAccept: () => void;
  onDecline: () => void;
  accepted?: boolean;
}

const handoffConfig: Record<HandoffType, {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  gradient: string;
  href: (projectId: string) => string;
}> = {
  landing_page: {
    icon: FileText,
    title: "Generate Landing Page",
    gradient: "from-pink-500 to-rose-500",
    href: (id) => `/funnels?project=${id}`,
  },
  ad_creative: {
    icon: Sparkles,
    title: "Generate Ad Creatives",
    gradient: "from-violet-500 to-purple-500",
    href: (id) => `/creatives?project=${id}`,
  },
  campaign: {
    icon: Megaphone,
    title: "Launch Campaign",
    gradient: "from-orange-500 to-amber-500",
    href: (id) => `/campaigns?project=${id}`,
  },
  icp: {
    icon: Users,
    title: "Generate ICP / Audience",
    gradient: "from-emerald-500 to-teal-500",
    href: (id) => `/campaigns?project=${id}&tab=audience`,
  },
};

export function HandoffCard({ handoff, projectId, onAccept, onDecline, accepted }: HandoffCardProps) {
  const config = handoffConfig[handoff.type];
  const Icon = config.icon;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      className="my-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/60 overflow-hidden shadow-sm"
    >
      {/* Gradient bar */}
      <div className={`h-1.5 bg-gradient-to-r ${config.gradient}`} />

      <div className="p-4">
        <div className="flex items-start gap-3 mb-3">
          <div className={`w-10 h-10 rounded-xl bg-gradient-to-tr ${config.gradient} flex items-center justify-center shrink-0 shadow-sm`}>
            <Icon className="w-5 h-5 text-white" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-800 dark:text-slate-100">{config.title}</h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
              {handoff.reason}
            </p>
          </div>
        </div>

        {accepted ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex items-center gap-2 text-sm text-emerald-600 dark:text-emerald-400 font-medium bg-emerald-50 dark:bg-emerald-500/10 rounded-lg px-3 py-2"
          >
            <ArrowRight className="w-4 h-4" />
            Redirecting to {config.title.toLowerCase()}...
          </motion.div>
        ) : (
          <div className="flex gap-2">
            <Button
              onClick={onAccept}
              className={`flex-1 rounded-lg bg-gradient-to-r ${config.gradient} hover:opacity-90 text-white text-sm font-semibold h-9 border-0 shadow-sm`}
            >
              Let&apos;s Go <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
            </Button>
            <Button
              onClick={onDecline}
              variant="ghost"
              className="rounded-lg text-sm font-medium text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 h-9"
            >
              Not yet
            </Button>
          </div>
        )}
      </div>
    </motion.div>
  );
}
