"use client";

import { Briefcase, UserCircle, AlertTriangle } from "lucide-react";
import type { PerspectiveType } from "@/types";

interface PersonaToggleProps {
  active: PerspectiveType;
  onChange: (perspective: PerspectiveType) => void;
  disabled?: boolean;
}

const personas: { id: PerspectiveType; label: string; icon: React.ComponentType<{ className?: string }>; color: string }[] = [
  { id: "strategist", label: "Strategist", icon: Briefcase, color: "text-indigo-500 border-indigo-300 bg-indigo-50 dark:bg-indigo-500/15 dark:border-indigo-500/30" },
  { id: "customer", label: "Customer", icon: UserCircle, color: "text-emerald-500 border-emerald-300 bg-emerald-50 dark:bg-emerald-500/15 dark:border-emerald-500/30" },
  { id: "critic", label: "Critic", icon: AlertTriangle, color: "text-amber-500 border-amber-300 bg-amber-50 dark:bg-amber-500/15 dark:border-amber-500/30" },
];

export function PersonaToggle({ active, onChange, disabled }: PersonaToggleProps) {
  return (
    <div className="flex items-center gap-1 bg-slate-50 dark:bg-slate-800/50 rounded-xl p-1 border border-slate-100 dark:border-slate-800">
      {personas.map(({ id, label, icon: Icon, color }) => {
        const isActive = active === id;
        const activeClasses = color;
        return (
          <button
            key={id}
            disabled={disabled}
            onClick={() => onChange(id)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              isActive
                ? `${activeClasses} border shadow-sm`
                : "text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 border border-transparent"
            } disabled:opacity-50`}
          >
            <Icon className="w-3.5 h-3.5" />
            {label}
          </button>
        );
      })}
    </div>
  );
}
