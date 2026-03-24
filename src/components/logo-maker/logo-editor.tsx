"use client";

import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { AVAILABLE_ICONS, LogoIcon } from "./logo-icon";
import type { LogoTemplate } from "@/types";

const FONT_OPTIONS = [
  "Inter", "Playfair Display", "Montserrat", "Raleway", "Poppins",
  "Oswald", "Bebas Neue", "Lora", "Merriweather", "Space Grotesk",
  "DM Sans", "Outfit", "Sora", "Crimson Text", "Archivo Black",
];

const LAYOUT_OPTIONS: { value: LogoTemplate["layout"]; label: string }[] = [
  { value: "wordmark", label: "Wordmark" },
  { value: "monogram", label: "Monogram" },
  { value: "icon-left", label: "Icon Left" },
  { value: "icon-top", label: "Icon Top" },
  { value: "seal", label: "Seal" },
  { value: "emblem", label: "Emblem" },
];

interface LogoEditorProps {
  template: LogoTemplate;
  onChange: (updates: Partial<LogoTemplate>) => void;
}

function SliderField({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
}) {
  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <Label className="text-xs font-medium text-slate-600 dark:text-slate-400">{label}</Label>
        <span className="text-[11px] text-slate-400 tabular-nums">{value}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full h-1.5 rounded-full appearance-none cursor-pointer bg-slate-200 dark:bg-slate-700 accent-pink-500"
      />
    </div>
  );
}

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div>
      <Label className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5 block">{label}</Label>
      <div className="flex items-center gap-2">
        <div className="relative">
          <input
            type="color"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer appearance-none bg-transparent [&::-webkit-color-swatch-wrapper]:p-0.5 [&::-webkit-color-swatch]:rounded-md [&::-webkit-color-swatch]:border-none"
          />
        </div>
        <Input
          value={value}
          onChange={(e) => {
            const v = e.target.value;
            if (/^#[0-9a-fA-F]{0,6}$/.test(v)) onChange(v);
          }}
          className="h-8 text-xs font-mono w-24 px-2"
        />
      </div>
    </div>
  );
}

export function LogoEditor({ template, onChange }: LogoEditorProps) {
  return (
    <div className="space-y-5 overflow-y-auto max-h-[calc(100vh-300px)] pr-1 scrollbar-thin">
      {/* Layout */}
      <div>
        <Label className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-2 block">Layout</Label>
        <div className="grid grid-cols-3 gap-1.5">
          {LAYOUT_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => onChange({ layout: opt.value })}
              className={`px-2 py-1.5 rounded-lg text-[11px] font-medium transition-all ${
                template.layout === opt.value
                  ? "bg-pink-50 dark:bg-pink-500/15 text-pink-600 dark:text-pink-400 border border-pink-200 dark:border-pink-500/30"
                  : "bg-slate-50 dark:bg-slate-800/50 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700 hover:border-pink-200 dark:hover:border-pink-500/30"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Font */}
      <div>
        <Label className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5 block">Font Family</Label>
        <select
          value={template.fontFamily}
          onChange={(e) => onChange({ fontFamily: e.target.value })}
          className="w-full h-9 px-3 rounded-xl bg-white dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-sm text-slate-700 dark:text-slate-200 outline-none focus:border-pink-300 dark:focus:border-pink-500/40"
        >
          {FONT_OPTIONS.map((f) => (
            <option key={f} value={f}>{f}</option>
          ))}
        </select>
      </div>

      {/* Typography Sliders */}
      <SliderField label="Font Size" value={template.fontSize} min={16} max={64} onChange={(v) => onChange({ fontSize: v })} />
      <SliderField label="Font Weight" value={template.fontWeight} min={400} max={900} step={100} onChange={(v) => onChange({ fontWeight: v })} />
      <SliderField label="Letter Spacing" value={template.letterSpacing} min={-2} max={12} step={0.5} onChange={(v) => onChange({ letterSpacing: v })} />

      {/* Icon */}
      {template.layout !== "wordmark" && (
        <>
          <div>
            <Label className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-2 block">Icon</Label>
            <div className="grid grid-cols-7 gap-1 max-h-32 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 p-2 bg-slate-50/50 dark:bg-slate-800/30">
              {AVAILABLE_ICONS.map((icon) => (
                <button
                  key={icon}
                  onClick={() => onChange({ icon })}
                  className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${
                    template.icon === icon
                      ? "bg-pink-100 dark:bg-pink-500/20 ring-1 ring-pink-400"
                      : "hover:bg-slate-100 dark:hover:bg-slate-700"
                  }`}
                  title={icon}
                >
                  <LogoIcon name={icon} size={16} color={template.icon === icon ? "#db4f8a" : undefined} />
                </button>
              ))}
            </div>
          </div>
          <SliderField label="Icon Size" value={template.iconSize} min={16} max={80} onChange={(v) => onChange({ iconSize: v })} />
        </>
      )}

      {/* Spacing & Shape */}
      <SliderField label="Padding" value={template.padding} min={8} max={64} onChange={(v) => onChange({ padding: v })} />
      <SliderField label="Border Radius" value={template.borderRadius} min={0} max={999} onChange={(v) => onChange({ borderRadius: v })} />
      <SliderField label="Border Width" value={template.borderWidth} min={0} max={4} step={0.5} onChange={(v) => onChange({ borderWidth: v })} />

      {/* Colors */}
      <div className="grid grid-cols-2 gap-3">
        <ColorField label="Background" value={template.backgroundColor} onChange={(v) => onChange({ backgroundColor: v })} />
        <ColorField label="Text Color" value={template.textColor} onChange={(v) => onChange({ textColor: v })} />
        <ColorField label="Icon Color" value={template.iconColor} onChange={(v) => onChange({ iconColor: v })} />
        <ColorField label="Border Color" value={template.borderColor} onChange={(v) => onChange({ borderColor: v })} />
      </div>

      {/* Tagline */}
      <div>
        <Label className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5 block">Tagline (optional)</Label>
        <Input
          value={template.tagline || ""}
          onChange={(e) => onChange({ tagline: e.target.value || undefined, taglineFontSize: template.taglineFontSize || 11 })}
          placeholder="e.g. Design with purpose"
          className="h-9 text-sm"
          maxLength={40}
        />
        {template.tagline && (
          <div className="mt-2">
            <SliderField
              label="Tagline Size"
              value={template.taglineFontSize || 11}
              min={8}
              max={16}
              onChange={(v) => onChange({ taglineFontSize: v })}
            />
          </div>
        )}
      </div>
    </div>
  );
}
