"use client";

import { Suspense, useCallback, useEffect, useMemo, useState, type ReactElement } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AdvancedEditorSuite } from "@/components/landing-pages/advanced-editor-suite";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createClient } from "@/lib/supabase/client";
import { useModelPreference } from "@/lib/hooks/useModelPreference";
import {
  applyColorTheme,
  type LandingEditorSection,
  type LandingEditorTheme,
  type LandingMetaState,
} from "@/lib/landing-page-editor";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus,
  FileText,
  ExternalLink,
  Loader2,
  Trash2,
  Copy,
  Smartphone,
  Monitor,
  Tablet,
  ChevronDown,
  BarChart3,
  Eye,
  Zap,
  Sparkles,
  Check,
  Pipette,
  Globe,
  Share2,
  Pencil,
  LayoutTemplate,
  Image as ImageIcon,
  Rocket,
} from "lucide-react";
import toast from "react-hot-toast";
import type { AdCreative, LandingPage } from "@/types";

/** Safe clipboard copy with textarea fallback for HTTP/unfocused contexts */
function copyToClipboard(text: string): void {
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
  } else {
    fallbackCopy(text);
  }
}

function fallbackCopy(text: string): void {
  const el = document.createElement("textarea");
  el.value = text;
  el.style.cssText = "position:fixed;top:-9999px;left:-9999px;opacity:0;";
  document.body.appendChild(el);
  el.focus();
  el.select();
  try {
    document.execCommand("copy");
  } catch {
    // silent fail — toast already shown by caller
  }
  document.body.removeChild(el);
}

/* ------------------------------------------------------------------ */
/*  Template data                                                       */
/* ------------------------------------------------------------------ */

interface DemoTemplate {
  id: string;
  name: string;
  eyebrow: string;
  mood: string;
  description: string;
  palette: string[];
  category: string;
  bestFor: string[];
  preview: {
    layout: "spotlight" | "editorial" | "clinical" | "creator" | "launch" | "ritual" | "midnight";
    background: string;
    accent: string;
    surface: string;
    glow: string;
  };
}

const TEMPLATES: DemoTemplate[] = [
  {
    id: "product-spotlight",
    name: "Product Spotlight",
    eyebrow: "Balanced D2C",
    mood: "Clean hero, crisp proof blocks, and strong product framing",
    description:
      "A versatile showcase system for physical products that need a premium first impression without drifting into startup-site energy.",
    palette: ["#0f172a", "#7c3aed", "#e9d5ff"],
    category: "Product",
    bestFor: ["Tech accessories", "Home goods", "Everyday D2C"],
    preview: {
      layout: "spotlight",
      background: "linear-gradient(135deg, #0f172a 0%, #4c1d95 52%, #ede9fe 100%)",
      accent: "#d8b4fe",
      surface: "rgba(255,255,255,0.18)",
      glow: "rgba(196,181,253,0.55)",
    },
  },
  {
    id: "editorial-spotlight",
    name: "Editorial Spotlight",
    eyebrow: "Luxury Story",
    mood: "Magazine pacing with oversized type and art-directed product moments",
    description:
      "Built for brands that want product pages to feel like an editorial spread, with whitespace, drama, and a polished editorial rhythm.",
    palette: ["#1a1023", "#db4f8a", "#f8e8ef"],
    category: "Luxury",
    bestFor: ["Beauty drops", "Fragrance", "Jewelry"],
    preview: {
      layout: "editorial",
      background: "linear-gradient(135deg, #140f1f 0%, #59234a 48%, #f4d7e2 100%)",
      accent: "#fbcfe8",
      surface: "rgba(255,245,248,0.24)",
      glow: "rgba(244,114,182,0.45)",
    },
  },
  {
    id: "clinical-conversion",
    name: "Clinical Conversion",
    eyebrow: "Evidence First",
    mood: "Trust-heavy design with clear claims, ingredient framing, and clean proof",
    description:
      "Designed for product stories that need authority: before-and-after structure, clinical spacing, and grounded, conversion-friendly layouts.",
    palette: ["#0f766e", "#ccfbf1", "#f0fdfa"],
    category: "Clinical",
    bestFor: ["Skincare", "Supplements", "Wellness tech"],
    preview: {
      layout: "clinical",
      background: "linear-gradient(135deg, #0f766e 0%, #14b8a6 45%, #ecfeff 100%)",
      accent: "#99f6e4",
      surface: "rgba(255,255,255,0.8)",
      glow: "rgba(45,212,191,0.4)",
    },
  },
  {
    id: "creator-storefront",
    name: "Creator Storefront",
    eyebrow: "Social Commerce",
    mood: "Reels-style scroll, layered UGC moments, and product-first storytelling",
    description:
      "Turns the page into a content-rich storefront with creator energy, stacked assets, and a scroll path that feels alive on mobile.",
    palette: ["#7c3aed", "#ec4899", "#faf5ff"],
    category: "Social",
    bestFor: ["Fashion", "Creator products", "Impulse buys"],
    preview: {
      layout: "creator",
      background: "linear-gradient(135deg, #4c1d95 0%, #db2777 48%, #fdf2f8 100%)",
      accent: "#f9a8d4",
      surface: "rgba(255,255,255,0.22)",
      glow: "rgba(244,114,182,0.4)",
    },
  },
  {
    id: "launch-drop",
    name: "Launch Drop",
    eyebrow: "Hype Release",
    mood: "Punchy launch-page attitude for product reveals and limited drops",
    description:
      "High-energy without feeling SaaS. Think product drop countdown vibes, bold contrast, and sharper CTA moments for launch-focused pages.",
    palette: ["#111827", "#f97316", "#fde68a"],
    category: "Drops",
    bestFor: ["Limited editions", "Collections", "Seasonal launches"],
    preview: {
      layout: "launch",
      background: "linear-gradient(135deg, #111827 0%, #c2410c 52%, #fef3c7 100%)",
      accent: "#fdba74",
      surface: "rgba(255,255,255,0.16)",
      glow: "rgba(251,146,60,0.45)",
    },
  },
  {
    id: "tactile-ritual",
    name: "Tactile Ritual",
    eyebrow: "Warm & Sensory",
    mood: "Soft curves, ingredient storytelling, and a crafted product mood",
    description:
      "Leans into sensorial product storytelling with warmer tones, organic composition, and detail-rich layouts for slower-consideration brands.",
    palette: ["#7c2d12", "#fbbf24", "#f5efe5"],
    category: "Wellness",
    bestFor: ["Candles", "Self-care", "Organic goods"],
    preview: {
      layout: "ritual",
      background: "linear-gradient(135deg, #7c2d12 0%, #d97706 46%, #fef3c7 100%)",
      accent: "#fde68a",
      surface: "rgba(255,248,235,0.22)",
      glow: "rgba(251,191,36,0.35)",
    },
  },
  {
    id: "midnight-pulse",
    name: "Midnight Pulse",
    eyebrow: "Dark Premium",
    mood: "Luminous contrast, premium dark surfaces, and dramatic product glow",
    description:
      "A darker, more atmospheric product direction for brands that want a cinematic edge with premium contrast and strong spotlight treatment.",
    palette: ["#020617", "#22d3ee", "#a78bfa"],
    category: "Dark",
    bestFor: ["Audio gear", "Luxury tech", "Collector products"],
    preview: {
      layout: "midnight",
      background: "linear-gradient(135deg, #020617 0%, #0f172a 45%, #312e81 100%)",
      accent: "#67e8f9",
      surface: "rgba(15,23,42,0.55)",
      glow: "rgba(34,211,238,0.35)",
    },
  },
];

const TEMPLATE_CATEGORIES = ["All", "Product", "Luxury", "Clinical", "Social", "Drops", "Wellness", "Dark"];

function TemplatePreview({
  template,
  variant = "card",
  className = "",
}: {
  template: DemoTemplate;
  variant?: "featured" | "card" | "mini";
  className?: string;
}) {
  const isMini = variant === "mini";
  const isFeatured = variant === "featured";
  const shellClasses =
    variant === "featured"
      ? "min-h-[220px] rounded-[28px] p-5"
      : variant === "mini"
        ? "h-16 w-20 rounded-2xl p-2"
        : "min-h-[172px] rounded-[24px] p-4";
  const lineClass = isMini ? "h-1.5 rounded-full" : "h-2.5 rounded-full";
  const chipClass = isMini ? "h-5 rounded-xl" : "h-8 rounded-2xl";
  const panelRadius = isMini ? "rounded-xl" : "rounded-[18px]";

  const bar = (widthClass: string, opacityClass = "bg-white/85") => (
    <div className={`${lineClass} ${widthClass} ${opacityClass}`} />
  );

  const panel = (extraClass: string, background?: string) => (
    <div
      className={`${panelRadius} border border-white/15 ${extraClass}`}
      style={{ background: background || template.preview.surface }}
    />
  );

  if (isMini) {
    const miniGridClass =
      template.preview.layout === "clinical"
        ? "grid-cols-1"
        : template.preview.layout === "creator"
          ? "grid-cols-[0.8fr_1.2fr]"
          : template.preview.layout === "editorial"
            ? "grid-cols-[1.15fr_0.85fr]"
            : "grid-cols-[1fr_1fr]";

    return (
      <div
        className={`relative overflow-hidden border border-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.18)] ${shellClasses} ${className}`}
        style={{ backgroundImage: template.preview.background }}
      >
        <div
          className="absolute inset-0"
          style={{
            background: `radial-gradient(circle at 85% 12%, ${template.preview.glow} 0%, transparent 48%)`,
          }}
        />
        <div className="absolute inset-0 bg-[linear-gradient(135deg,rgba(255,255,255,0.18),rgba(255,255,255,0.02))]" />
        <div className="relative flex h-full flex-col justify-between gap-1.5">
          <div className="flex items-center justify-between">
            <div className="h-1.5 w-7 rounded-full bg-white/75" />
            <div className="h-2.5 w-2.5 rounded-full" style={{ background: template.preview.accent }} />
          </div>
          <div className={`grid flex-1 gap-1.5 ${miniGridClass}`}>
            <div className="rounded-xl border border-white/20 bg-white/16" />
            {template.preview.layout !== "clinical" && (
              <div
                className="rounded-xl border border-white/15"
                style={{ background: template.preview.surface }}
              />
            )}
          </div>
          <div className="grid grid-cols-3 gap-1">
            <div className="h-1.5 rounded-full bg-white/65" />
            <div className="h-1.5 rounded-full bg-white/30" />
            <div className="h-1.5 rounded-full bg-white/18" />
          </div>
        </div>
      </div>
    );
  }

  let composition: ReactElement;

  switch (template.preview.layout) {
    case "spotlight":
      composition = (
        <>
          <div className="flex items-start justify-between gap-3">
            <div className="w-[54%] space-y-2">
              {bar("w-16", "bg-white/55")}
              {bar("w-full")}
              {bar("w-4/5", "bg-white/60")}
            </div>
            <div
              className={`relative ${panelRadius} h-16 w-[34%] border border-white/20 sm:h-24`}
              style={{ background: template.preview.surface }}
            >
              <div className="absolute inset-x-[18%] bottom-[24%] top-[14%] rounded-[inherit] bg-white/75" />
              <div
                className="absolute bottom-2 left-2 h-3 w-3 rounded-full sm:h-4 sm:w-4"
                style={{ background: template.preview.accent }}
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className={`${chipClass} border border-white/15 bg-white/15`} />
            ))}
          </div>
        </>
      );
      break;
    case "editorial":
      composition = (
        <div className="grid h-full grid-cols-[1.05fr_0.95fr] gap-2">
          <div className={`${panelRadius} relative overflow-hidden border border-white/15`} style={{ background: template.preview.surface }}>
            <div className="absolute inset-x-3 top-3 h-12 rounded-[14px] bg-white/20" />
            <div className="absolute inset-x-3 bottom-3 h-6 rounded-full bg-white/70" />
          </div>
          <div className="flex flex-col gap-2">
            {panel("h-10 sm:h-12", "rgba(255,255,255,0.28)")}
            <div className="grid flex-1 grid-rows-[auto_1fr] gap-2">
              {panel("h-8 sm:h-10", "rgba(255,255,255,0.16)")}
              {panel("min-h-[54px]")}
            </div>
          </div>
        </div>
      );
      break;
    case "clinical":
      composition = (
        <div className={`${panelRadius} flex h-full flex-col gap-3 border border-white/20 bg-white/80 p-3 text-slate-900`}>
          <div className="flex items-center justify-between gap-2">
            <div className="h-6 w-6 rounded-full bg-teal-100" />
            <div className="flex gap-1">
              <div className="h-5 w-12 rounded-full bg-teal-100" />
              <div className="h-5 w-8 rounded-full bg-slate-100" />
            </div>
          </div>
          <div className="space-y-2">
            <div className="h-2.5 w-3/4 rounded-full bg-slate-300" />
            <div className="h-2.5 w-full rounded-full bg-slate-200" />
            <div className="h-2.5 w-2/3 rounded-full bg-slate-200" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-2xl bg-teal-50 p-2">
              <div className="h-2 w-10 rounded-full bg-teal-300" />
              <div className="mt-2 h-5 rounded-full bg-teal-200" />
            </div>
            <div className="rounded-2xl bg-slate-100 p-2">
              <div className="h-2 w-8 rounded-full bg-slate-300" />
              <div className="mt-2 h-5 rounded-full bg-slate-200" />
            </div>
          </div>
        </div>
      );
      break;
    case "creator":
      composition = (
        <div className="flex h-full items-end justify-between gap-3">
          <div className={`${panelRadius} relative h-full min-h-[96px] w-[42%] border border-white/20 bg-black/25 p-2`}>
            <div className="mb-2 h-3 w-9 rounded-full bg-white/45" />
            <div className="space-y-2">
              <div className="h-8 rounded-2xl bg-white/20" />
              <div className="h-12 rounded-2xl bg-white/30" />
              <div className="h-6 rounded-2xl bg-white/15" />
            </div>
          </div>
          <div className="flex w-[48%] flex-col gap-2">
            {panel("h-10 sm:h-12", "rgba(255,255,255,0.28)")}
            {panel("h-12 sm:h-14", "rgba(255,255,255,0.16)")}
            <div className="flex items-center gap-2">
              <div className="h-7 w-7 rounded-full bg-white/30" />
              <div className="flex-1 space-y-1.5">{bar("w-full")}{bar("w-2/3", "bg-white/50")}</div>
            </div>
          </div>
        </div>
      );
      break;
    case "launch":
      composition = (
        <>
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-2">
              {bar("w-14", "bg-white/45")}
              {bar("w-24 sm:w-32")}
            </div>
            <div className="rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.24em] text-white/80">
              Drop
            </div>
          </div>
          <div className="grid flex-1 grid-cols-[1.1fr_0.9fr] gap-2">
            <div className={`${panelRadius} relative overflow-hidden border border-white/15 bg-black/25`}>
              <div className="absolute -right-5 top-3 h-12 w-12 rotate-12 rounded-2xl bg-white/25" />
              <div className="absolute inset-x-3 bottom-3 h-8 rounded-2xl bg-white/70" />
            </div>
            <div className="flex flex-col gap-2">
              {panel("h-8 sm:h-10", "rgba(255,255,255,0.18)")}
              <div className={`${panelRadius} flex-1 border border-white/15 bg-white/12 p-2`}>
                <div className="h-2 w-8 rounded-full bg-white/45" />
                <div className="mt-2 h-6 rounded-2xl bg-white/65" />
              </div>
            </div>
          </div>
        </>
      );
      break;
    case "ritual":
      composition = (
        <div className="flex h-full flex-col justify-between">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-2">
              {bar("w-14", "bg-white/50")}
              {bar("w-20 sm:w-28")}
            </div>
            <div
              className="h-8 w-8 rounded-full sm:h-11 sm:w-11"
              style={{ background: "rgba(255,255,255,0.22)" }}
            />
          </div>
          <div className="grid grid-cols-[0.95fr_1.05fr] items-end gap-2">
            <div className="relative h-16 sm:h-20">
              <div className="absolute inset-x-0 bottom-0 h-full rounded-[30px] bg-white/20" />
              <div
                className="absolute left-[18%] top-[18%] h-8 w-8 rounded-full sm:h-10 sm:w-10"
                style={{ background: template.preview.accent }}
              />
            </div>
            <div className={`${panelRadius} relative h-20 border border-white/15`} style={{ background: template.preview.surface }}>
              <div className="absolute inset-x-4 bottom-3 top-4 rounded-[inherit] bg-white/72" />
            </div>
          </div>
        </div>
      );
      break;
    default:
      composition = (
        <div className="flex h-full flex-col justify-between">
          <div className="grid grid-cols-[1fr_auto] gap-3">
            <div className="space-y-2">
              {bar("w-16", "bg-cyan-100/50")}
              {bar("w-full", "bg-white/90")}
              {bar("w-3/5", "bg-white/45")}
            </div>
            <div className="flex flex-col gap-1.5">
              <div className="h-1.5 w-8 rounded-full" style={{ background: template.preview.accent }} />
              <div className="h-1.5 w-5 rounded-full bg-white/45" />
              <div className="h-1.5 w-10 rounded-full bg-white/25" />
            </div>
          </div>
          <div className="grid flex-1 grid-cols-[1.15fr_0.85fr] gap-2">
            <div className={`${panelRadius} border border-cyan-300/20 bg-slate-950/45`}>
              <div className="grid h-full grid-cols-6 gap-1 p-2 opacity-60">
                {Array.from({ length: 18 }).map((_, index) => (
                  <span key={index} className="rounded-sm bg-white/10" />
                ))}
              </div>
            </div>
            <div className="flex flex-col gap-2">
              {panel("h-9 sm:h-10", "rgba(15,23,42,0.62)")}
              {panel("flex-1", "rgba(255,255,255,0.08)")}
            </div>
          </div>
        </div>
      );
  }

  return (
    <div
      className={`relative overflow-hidden border border-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.18)] ${shellClasses} ${className}`}
      style={{ backgroundImage: template.preview.background }}
    >
      <div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(circle at 85% 12%, ${template.preview.glow} 0%, transparent 48%)`,
        }}
      />
      <div className="absolute inset-0 bg-[linear-gradient(135deg,rgba(255,255,255,0.18),rgba(255,255,255,0.02))]" />
      <div className={`relative h-full ${isFeatured ? "min-h-[180px]" : ""}`}>{composition}</div>
    </div>
  );
}

const SECTION_LABELS: Record<string, string> = {
  hero: "Hero Section",
  "creative-showcase": "Creative Showcase",
  "product-aim": "Product Aim",
  "design-highlights": "Design Highlights",
  "search-presence": "SEO Discovery Copy",
  "trust-bar": "Trust Bar",
  features: "Features / Benefits",
  "how-it-works": "How It Works",
  "social-proof": "Social Proof",
  pricing: "Pricing / Value",
  cta: "CTA / CRM Enquiry",
  footer: "Footer",
};

const FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1744117599541-687f80736f69?auto=format&fit=crop&w=1400&q=80";

/* Color theme presets */
const COLOR_THEMES: LandingEditorTheme[] = [
  { name: "Rose Gold", primary: "#e11d48", secondary: "#fda4af", bg: "#fff1f2", text: "#1c1917" },
  { name: "Ocean Blue", primary: "#2563eb", secondary: "#93c5fd", bg: "#eff6ff", text: "#0f172a" },
  { name: "Forest", primary: "#059669", secondary: "#6ee7b7", bg: "#ecfdf5", text: "#064e3b" },
  { name: "Midnight", primary: "#8b5cf6", secondary: "#c4b5fd", bg: "#0f172a", text: "#f8fafc" },
  { name: "Sunset", primary: "#ea580c", secondary: "#fdba74", bg: "#fff7ed", text: "#1c1917" },
  { name: "Monochrome", primary: "#18181b", secondary: "#a1a1aa", bg: "#fafafa", text: "#18181b" },
];

/* ------------------------------------------------------------------ */
/*  Helpers                                                             */
/* ------------------------------------------------------------------ */

function extractFirstImageSrc(htmlContent: string) {
  const match = htmlContent.match(/<img[^>]+src=["']([^"']+)["']/i);
  return match?.[1] || FALLBACK_IMAGE;
}

function formatDate(value: string) {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "Recently";
  return parsed.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function normalizeMetaData(meta: Record<string, unknown> | null | undefined): LandingMetaState {
  if (!meta) return {};

  let structuredData = meta.structured_data;
  if (typeof structuredData === "string") {
    try {
      structuredData = JSON.parse(structuredData);
    } catch {
      structuredData = meta.structured_data;
    }
  }

  return {
    ...meta,
    structured_data: structuredData as Record<string, unknown> | string | undefined,
  };
}

function serializeMetaData(meta: LandingMetaState): Record<string, string> {
  return Object.fromEntries(
    Object.entries(meta).flatMap(([key, value]) => {
      if (value === undefined || value === null || value === "") return [];
      if (typeof value === "string") return [[key, value]];
      return [[key, JSON.stringify(value)]];
    })
  );
}

/** Parse generated HTML into separate section blocks */
function parseSections(html: string): LandingEditorSection[] {
  const regex = /<section\s+data-section-type=["']([^"']+)["'][^>]*>([\s\S]*?)<\/section>/gi;
  const sections: LandingEditorSection[] = [];
  let match;

  while ((match = regex.exec(html)) !== null) {
    sections.push({
      type: match[1],
      html: match[0],
    });
  }

  if (sections.length === 0 && html.trim()) {
    sections.push({ type: "hero", html: `<section data-section-type="hero">${html}</section>` });
  }

  return sections;
}

/** Reassemble sections into a single HTML string */
function assembleSections(sections: LandingEditorSection[]): string {
  return sections.map((s) => s.html).join("\n\n");
}

/* ------------------------------------------------------------------ */
/*  Page component                                                      */
/* ------------------------------------------------------------------ */

export default function FunnelsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-pink-500" />
        </div>
      }
    >
      <FunnelsContent />
    </Suspense>
  );
}

interface Project {
  id: string;
  name: string;
  brand_data?: Record<string, unknown>;
  uploaded_images?: string[];
}

function FunnelsContent() {
  const searchParams = useSearchParams();
  const preselectedProject = searchParams.get("project");
  const fromCreativeHeadline = searchParams.get("headline");
  const fromCreativeCta = searchParams.get("cta");
  const supabase = useMemo(() => createClient(), []);
  const { model } = useModelPreference();

  const [projects, setProjects] = useState<Project[]>([]);
  const [pages, setPages] = useState<LandingPage[]>([]);
  const [creatives, setCreatives] = useState<AdCreative[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedProject, setSelectedProject] = useState(preselectedProject || "");
  const [selectedTemplate, setSelectedTemplate] = useState(TEMPLATES[0].id);
  const [templateFilter, setTemplateFilter] = useState("All");
  const [preferences, setPreferences] = useState(
    fromCreativeHeadline
      ? `Use every creative asset already generated for this project. Match the ad creative messaging: headline "${fromCreativeHeadline}", CTA "${fromCreativeCta || "Learn More"}". Keep the page focused on the product aim, expressive design, and SEO-rich copy. No fake reviews, testimonials, or link-heavy website sections.`
      : "Use every creative asset already generated for this project. Build a cinematic product showcase around the product aim, expressive design, and SEO-rich copy. No fake reviews, testimonials, or link-heavy website sections."
  );
  const [pageTitle, setPageTitle] = useState(
    fromCreativeHeadline ? `${fromCreativeHeadline} - Showcase Page` : "Product Showcase Landing Page"
  );
  const [generating, setGenerating] = useState(false);

  // Section-level editing state
  const [sections, setSections] = useState<LandingEditorSection[]>([]);
  const [showEditor, setShowEditor] = useState(false);
  const [regeneratingSection, setRegeneratingSection] = useState<string | null>(null);

  // Edit existing page mode
  const [editingPageId, setEditingPageId] = useState<string | null>(null);
  const [editingPageSlug, setEditingPageSlug] = useState<string | null>(null);

  // Preview mode
  const [previewMode, setPreviewMode] = useState<"desktop" | "tablet" | "mobile">("desktop");

  // Color theme
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [selectedColorTheme, setSelectedColorTheme] = useState<typeof COLOR_THEMES[0] | null>(null);

  // SEO metadata
  const [metaData, setMetaData] = useState<LandingMetaState>({});

  // Analytics pixel config
  const [showAnalyticsConfig, setShowAnalyticsConfig] = useState(false);
  const [metaPixelId, setMetaPixelId] = useState("");
  const [ga4Id, setGa4Id] = useState("");
  const [tiktokPixelId, setTiktokPixelId] = useState("");
  const [analyticsSnippet, setAnalyticsSnippet] = useState("");

  // Deploy state
  const [deploying, setDeploying] = useState<string | null>(null);
  const [deployedUrls, setDeployedUrls] = useState<Record<string, string>>({});

  // Template switching for existing pages
  const [switchingTemplate, setSwitchingTemplate] = useState(false);

  const template = TEMPLATES.find((item) => item.id === selectedTemplate) || TEMPLATES[0];
  const filteredPages = pages.filter((page) => page.project_id === selectedProject);
  const previewBase = typeof window === "undefined" ? "/" : `${window.location.origin}/`;

  const selectedProjectData = projects.find((p) => p.id === selectedProject);
  const projectCreatives = useMemo(
    () => creatives.filter((creative) => creative.project_id === selectedProject),
    [creatives, selectedProject]
  );

  const filteredTemplates = templateFilter === "All"
    ? TEMPLATES
    : TEMPLATES.filter((t) => t.category === templateFilter);

  const fetchData = useCallback(async () => {
    setLoading(true);
    const [projectsRes, pagesRes, creativesRes] = await Promise.all([
      supabase.from("projects").select("*"),
      supabase.from("landing_pages").select("*"),
      supabase.from("ad_creatives").select("*"),
    ]);

    if (projectsRes.data) setProjects(projectsRes.data);
    if (creativesRes.data) setCreatives(creativesRes.data as AdCreative[]);
    if (pagesRes.data) {
      setPages(pagesRes.data);
      // Extract deployed URLs from meta_data
      const urls: Record<string, string> = {};
      pagesRes.data.forEach((page: LandingPage) => {
        const meta = page.meta_data as Record<string, string>;
        if (meta?.deployed_url) {
          urls[page.id] = meta.deployed_url;
        }
      });
      setDeployedUrls(urls);
    }
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    if (projects.length === 0) return;
    if (selectedProject && projects.some((project) => project.id === selectedProject)) return;
    setSelectedProject(projects[0].id);
  }, [projects, selectedProject]);

  const assembledHtml = useMemo(() => {
    let html = assembleSections(sections);
    if (selectedColorTheme) {
      html = applyColorTheme(html, selectedColorTheme);
    }
    return html;
  }, [sections, selectedColorTheme]);

  async function generateLandingPage() {
    setGenerating(true);

    try {
      const analyticsPixels = (metaPixelId || ga4Id || tiktokPixelId)
        ? { metaPixelId: metaPixelId || undefined, ga4Id: ga4Id || undefined, tiktokPixelId: tiktokPixelId || undefined }
        : undefined;

      const uploadedImages = selectedProjectData?.uploaded_images || [];
      const brandData = selectedProjectData?.brand_data || {};

      // Step 1: Generate supplementary assets (icons, decorations, images)
      let allAssets: Record<string, string> | null = null;
      try {
        const assetRes = await fetch("/api/ai/generate-assets", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            productImages: uploadedImages,
            brandData,
            template: template.name,
            assetTypes: ["hero-background", "feature-icons", "cta-background"],
          }),
        });

        if (assetRes.ok) {
          const assetData = await assetRes.json();
          // Merge image assets + SVG assets into one object
          allAssets = { ...(assetData.svgAssets || {}), ...(assetData.imageAssets || {}) };
        }
      } catch {
        // Assets are optional — continue without them
      }

      // Step 2: Generate landing page with assets
      const res = await fetch("/api/ai/generate-landing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brandData,
          template: template.name,
          preferences,
          model,
          analyticsPixels,
          productImages: uploadedImages,
          generatedAssets: allAssets,
          creativeAssets: projectCreatives,
        }),
      });

      const data = await res.json();

      if (data.error) {
        toast.error(data.error);
        return;
      }

      const parsedSections = parseSections(data.html);
      setEditingPageId(null);
      setEditingPageSlug(null);
      setSections(parsedSections);
      setShowEditor(true);

      setMetaData(normalizeMetaData((data.metaData ?? {}) as Record<string, unknown>));
      setAnalyticsSnippet(data.analyticsSnippet || "");

      toast.success("Landing page generated! The visual studio is ready.");
    } catch {
      toast.error("Failed to generate landing page");
    } finally {
      setGenerating(false);
    }
  }

  async function regenerateSection(sectionType: string) {
    setRegeneratingSection(sectionType);

    try {
      const res = await fetch("/api/ai/generate-landing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brandData: selectedProjectData?.brand_data || {},
          template: template.name,
          preferences,
          model,
          sectionOnly: true,
          sectionType,
          sectionContext: `This is part of a page with these sections: ${sections.map((s) => s.type).join(", ")}`,
          productImages: selectedProjectData?.uploaded_images || [],
          creativeAssets: projectCreatives,
        }),
      });

      const data = await res.json();

      if (data.error) {
        toast.error(data.error);
        return;
      }

      setSections((prev) =>
        prev.map((s) => (s.type === sectionType ? { type: sectionType, html: data.html } : s))
      );

      toast.success(`${SECTION_LABELS[sectionType] || sectionType} regenerated`);
    } catch {
      toast.error("Failed to regenerate section");
    } finally {
      setRegeneratingSection(null);
    }
  }

  /** Switch template: regenerate the entire page with a new template style */
  async function switchTemplate(newTemplateId: string) {
    const newTemplate = TEMPLATES.find((t) => t.id === newTemplateId);
    if (!newTemplate) return;

    setSelectedTemplate(newTemplateId);
    setSwitchingTemplate(true);

    try {
      const uploadedImages = selectedProjectData?.uploaded_images || [];
      const brandData = selectedProjectData?.brand_data || {};

      // Generate assets for the new template
      let allAssets: Record<string, string> | null = null;
      try {
        const assetRes = await fetch("/api/ai/generate-assets", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            productImages: uploadedImages,
            brandData,
            template: newTemplate.name,
            assetTypes: ["hero-background", "cta-background"],
          }),
        });
        if (assetRes.ok) {
          const assetData = await assetRes.json();
          allAssets = { ...(assetData.svgAssets || {}), ...(assetData.imageAssets || {}) };
        }
      } catch {
        // Continue without generated assets
      }

      const res = await fetch("/api/ai/generate-landing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brandData,
          template: newTemplate.name,
          preferences,
          model,
          productImages: uploadedImages,
          generatedAssets: allAssets,
          creativeAssets: projectCreatives,
        }),
      });

      const data = await res.json();

      if (data.error) {
        toast.error(data.error);
        return;
      }

      const parsedSections = parseSections(data.html);
      setSections(parsedSections);
      setMetaData(normalizeMetaData((data.metaData ?? {}) as Record<string, unknown>));
      setAnalyticsSnippet(data.analyticsSnippet || "");

      toast.success(`Switched to ${newTemplate.name} template`);
    } catch {
      toast.error("Failed to switch template");
    } finally {
      setSwitchingTemplate(false);
    }
  }

  function moveSection(index: number, direction: "up" | "down") {
    const newIndex = direction === "up" ? index - 1 : index + 1;
    if (newIndex < 0 || newIndex >= sections.length) return;

    setSections((prev) => {
      const next = [...prev];
      [next[index], next[newIndex]] = [next[newIndex], next[index]];
      return next;
    });
  }

  function deleteSection(index: number) {
    setSections((prev) => prev.filter((_, i) => i !== index));
  }

  function duplicateSection(index: number) {
    setSections((prev) => {
      const next = [...prev];
      next.splice(index + 1, 0, { ...prev[index] });
      return next;
    });
  }

  function replaceSectionsFromHtml(html: string) {
    const parsedSections = parseSections(html);
    if (parsedSections.length === 0) {
      toast.error("Could not find editable sections in that HTML");
      return;
    }

    setSections(parsedSections);
    toast.success("Page HTML replaced");
  }

  /** Open an existing saved page in the editor for editing */
  function editExistingPage(page: LandingPage) {
    const parsedSections = parseSections(page.html_content);
    setSections(parsedSections);
    setShowEditor(true);
    setEditingPageId(page.id);
    setEditingPageSlug(page.slug);
    setPageTitle(page.title);
    if (page.meta_data) {
      setMetaData(normalizeMetaData(page.meta_data as Record<string, unknown>));
    } else {
      setMetaData({});
    }
    setSelectedProject(page.project_id);
    setAnalyticsSnippet("");
    toast.success("Page loaded in the visual studio. Make your changes and save.");
  }

  async function saveLandingPage() {
    if (sections.length === 0) return;

    const fullHtml = assembledHtml;
    const serializedMetaData = serializeMetaData(metaData);

    if (editingPageId) {
      // Update existing page
      const { error } = await supabase
        .from("landing_pages")
        .update({
          title: pageTitle,
          html_content: analyticsSnippet ? `${analyticsSnippet}\n${fullHtml}` : fullHtml,
          css_content: "",
          meta_data: serializedMetaData,
        })
        .eq("id", editingPageId);

      if (error) {
        toast.error("Failed to update landing page");
        return;
      }

      setPages((prev) =>
        prev.map((p) =>
          p.id === editingPageId
            ? {
                ...p,
                title: pageTitle,
                html_content: analyticsSnippet ? `${analyticsSnippet}\n${fullHtml}` : fullHtml,
                meta_data: serializedMetaData,
              }
            : p
        )
      );
      setEditingPageId(null);
      setEditingPageSlug(null);
      setShowEditor(false);
      setSections([]);
      setAnalyticsSnippet("");
      setSelectedColorTheme(null);
      toast.success("Landing page updated!");
      return;
    }

    // Create new page
    const slugBase = (pageTitle || "landing-page")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    const newPage = {
      project_id: selectedProject,
      title: pageTitle,
      slug: `${slugBase}-${Math.random().toString(36).slice(2, 6)}`,
      html_content: analyticsSnippet ? `${analyticsSnippet}\n${fullHtml}` : fullHtml,
      css_content: "",
      meta_data: serializedMetaData,
      status: "draft" as const,
    };

    const { data, error } = await supabase.from("landing_pages").insert(newPage).select().single();

    if (error) {
      toast.error("Failed to save landing page");
      return;
    }

    setPages((prev) => [data, ...prev]);
    setShowEditor(false);
    setSections([]);
    setAnalyticsSnippet("");
    setSelectedColorTheme(null);
    toast.success("Landing page saved");
  }

  async function deployPage(id: string) {
    setDeploying(id);

    try {
      const res = await fetch("/api/deploy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pageId: id }),
      });

      const data = await res.json();

      if (data.error) {
        toast.error(data.error);
        return;
      }

      // Update page status locally
      setPages((prev) =>
        prev.map((page) =>
          page.id === id ? { ...page, status: "published" as const } : page
        )
      );

      if (data.url) {
        setDeployedUrls((prev) => ({ ...prev, [id]: data.url }));
        copyToClipboard(data.url);

        if (data.hosted) {
          toast.success("Deployed! Public URL copied to clipboard.");
        } else {
          toast.success("Published! URL copied to clipboard.");
        }
      } else {
        toast.success("Page published!");
      }
    } catch {
      toast.error("Failed to deploy page");
    } finally {
      setDeploying(null);
    }
  }

  async function publishPage(id: string) {
    const { error } = await supabase.from("landing_pages").update({ status: "published" }).eq("id", id);

    if (error) {
      toast.error("Failed to publish page");
      return;
    }

    setPages((prev) => prev.map((page) => (page.id === id ? { ...page, status: "published" as const } : page)));
    toast.success("Page published");
  }

  async function deletePage(id: string) {
    if (!confirm("Delete this landing page?")) return;

    const { error } = await supabase.from("landing_pages").delete().eq("id", id);

    if (error) {
      toast.error("Failed to delete page");
      return;
    }

    setPages((prev) => prev.filter((page) => page.id !== id));
    toast.success("Page deleted");
  }

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-pink-500" />
      </div>
    );
  }

  const totalAssets = (selectedProjectData?.uploaded_images?.length || 0) + projectCreatives.length;

  return (
    <div className="space-y-6 pb-20">
      {/* ── Header ── */}
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-semibold tracking-tight">
            Landing <span className="italic">Pages</span>
          </h1>
          <p className="mt-2 text-slate-500">Generate conversion-ready landing pages from your creative assets.</p>
        </div>
        {fromCreativeHeadline && (
          <Badge className="rounded-full bg-emerald-50 px-3 py-1 text-emerald-600 border-emerald-200">
            <Zap className="mr-1 h-3 w-3" />
            From Creative
          </Badge>
        )}
      </div>

      {/* ── Saved Pages (shown first so users see existing work) ── */}
      {filteredPages.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <FileText className="h-4 w-4" />
              Your Pages ({filteredPages.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredPages.map((page, i) => {
                const previewImage = extractFirstImageSrc(page.html_content);
                const deployedUrl = deployedUrls[page.id];
                const isDeploying = deploying === page.id;

                return (
                  <motion.article
                    key={page.id}
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.05 }}
                    className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm hover:shadow-md transition-shadow dark:border-slate-800 dark:bg-slate-900/80"
                  >
                    <div className="relative">
                      <img
                        src={previewImage}
                        alt={`${page.title} preview`}
                        className="h-44 w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        onError={(event) => {
                          event.currentTarget.onerror = null;
                          event.currentTarget.src = FALLBACK_IMAGE;
                        }}
                      />
                      <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/70 to-transparent p-3">
                        <Badge
                          variant={page.status === "published" ? "default" : "secondary"}
                          className={page.status === "published" ? "bg-emerald-500" : ""}
                        >
                          {page.status === "published" && deployedUrl ? (
                            <><Globe className="mr-1 h-3 w-3" /> Live</>
                          ) : (
                            page.status
                          )}
                        </Badge>
                        <span className="rounded-full bg-black/45 px-2.5 py-1 text-xs text-white">{formatDate(page.created_at)}</span>
                      </div>
                    </div>

                    <div className="space-y-3 p-4">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-800 dark:text-slate-100">{page.title}</p>
                        <p className="truncate text-xs text-slate-500">/{page.slug}</p>
                      </div>

                      {deployedUrl && (
                        <div className="flex items-center gap-2 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 p-2">
                          <Globe className="h-3.5 w-3.5 text-emerald-600 flex-shrink-0" />
                          <a
                            href={deployedUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-emerald-700 dark:text-emerald-400 truncate hover:underline font-medium"
                          >
                            {deployedUrl}
                          </a>
                          <button
                            onClick={() => {
                              copyToClipboard(deployedUrl);
                              toast.success("URL copied!");
                            }}
                            className="flex-shrink-0 p-1 rounded hover:bg-emerald-100 dark:hover:bg-emerald-500/20 transition"
                          >
                            <Copy className="h-3 w-3 text-emerald-600" />
                          </button>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => editExistingPage(page)}
                          className="text-violet-600 border-violet-200 hover:bg-violet-50"
                        >
                          <Pencil className="mr-1.5 h-3.5 w-3.5" />
                          Edit
                        </Button>

                        {page.status === "draft" && (
                          <>
                            <Button variant="outline" size="sm" onClick={() => publishPage(page.id)}>
                              Publish
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => deployPage(page.id)}
                              disabled={isDeploying}
                              className="text-emerald-600 border-emerald-200 hover:bg-emerald-50"
                            >
                              {isDeploying ? (
                                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Rocket className="mr-1.5 h-3.5 w-3.5" />
                              )}
                              Deploy Live
                            </Button>
                          </>
                        )}

                        {page.status === "published" && (
                          <>
                            {!deployedUrl && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => deployPage(page.id)}
                                disabled={isDeploying}
                                className="text-emerald-600 border-emerald-200 hover:bg-emerald-50"
                              >
                                {isDeploying ? (
                                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Rocket className="mr-1.5 h-3.5 w-3.5" />
                                )}
                                Deploy Live
                              </Button>
                            )}

                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                const url = deployedUrl || `${window.location.origin}/p/${page.slug}`;
                                copyToClipboard(url);
                                toast.success("URL copied");
                              }}
                            >
                              <Share2 className="mr-1.5 h-3.5 w-3.5" />
                              Share
                            </Button>

                            <Link href={`/p/${page.slug}`} target="_blank">
                              <Button variant="outline" size="sm">
                                <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                                Preview
                              </Button>
                            </Link>
                          </>
                        )}

                        <Button variant="ghost" size="icon" className="ml-auto text-rose-500" onClick={() => deletePage(page.id)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </motion.article>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── Create New Landing Page ── */}
      <Card className="overflow-hidden border-slate-200 dark:border-slate-800">
        <CardHeader className="bg-gradient-to-r from-slate-50 to-white dark:from-slate-900/50 dark:to-slate-900 pb-4">
          <CardTitle className="flex items-center gap-2">
            <Plus className="h-5 w-5" />
            Create New Landing Page
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6 pt-5">

          {/* ─ Row 1: Project + Page Title ─ */}
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label>Project</Label>
              <select
                value={selectedProject}
                onChange={(event) => setSelectedProject(event.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 outline-none focus:border-pink-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label>Page Title</Label>
              <Input value={pageTitle} onChange={(event) => setPageTitle(event.target.value)} placeholder="Offer Page" />
            </div>
          </div>

          {/* ─ Creative-to-Landing banner (conditional) ─ */}
          <AnimatePresence>
            {fromCreativeHeadline && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 dark:border-emerald-500/20 dark:bg-emerald-500/5"
              >
                <div className="flex items-center gap-3">
                  <Sparkles className="h-4 w-4 text-emerald-600 flex-shrink-0" />
                  <div>
                    <p className="text-sm font-semibold text-emerald-800 dark:text-emerald-200">Building from ad creative</p>
                    <p className="text-xs text-emerald-600/70">
                      Headline: &quot;{fromCreativeHeadline}&quot; | CTA: &quot;{fromCreativeCta || "Learn More"}&quot;
                    </p>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* ─ Assets that will be used ─ */}
          {totalAssets > 0 && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <ImageIcon className="h-4 w-4 text-slate-400" />
                <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  Assets ({totalAssets})
                </span>
                <span className="text-xs text-slate-400">These will be embedded into your landing page</span>
              </div>
              <div className="flex gap-3 overflow-x-auto rounded-xl border border-slate-100 bg-slate-50/50 p-3 dark:border-slate-800 dark:bg-slate-800/20">
                {/* Product images */}
                {selectedProjectData?.uploaded_images?.map((url, i) => (
                  <div key={`prod-${i}`} className="relative flex-shrink-0">
                    <img
                      src={url as string}
                      alt={`Product ${i + 1}`}
                      className="h-16 w-16 rounded-lg object-cover ring-1 ring-slate-200 dark:ring-slate-700"
                      onError={(event) => {
                        event.currentTarget.onerror = null;
                        event.currentTarget.src = FALLBACK_IMAGE;
                      }}
                    />
                    <span className="absolute -top-1 -right-1 rounded-full bg-violet-500 px-1.5 py-0.5 text-[9px] font-bold text-white">P</span>
                  </div>
                ))}
                {/* Creative assets */}
                {projectCreatives.map((creative) => (
                  <div key={creative.id} className="relative flex-shrink-0">
                    {creative.type === "video" && creative.image_url ? (
                      <video
                        src={creative.image_url}
                        autoPlay
                        muted
                        loop
                        playsInline
                        className="h-16 w-16 rounded-lg object-cover ring-1 ring-slate-200 dark:ring-slate-700"
                      />
                    ) : (
                      <img
                        src={creative.image_url || FALLBACK_IMAGE}
                        alt={creative.content.headline}
                        className="h-16 w-16 rounded-lg object-cover ring-1 ring-slate-200 dark:ring-slate-700"
                        onError={(event) => {
                          event.currentTarget.onerror = null;
                          event.currentTarget.src = FALLBACK_IMAGE;
                        }}
                      />
                    )}
                    <span className="absolute -top-1 -right-1 rounded-full bg-emerald-500 px-1.5 py-0.5 text-[9px] font-bold text-white">C</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ─ Template selector ─ */}
          <div className="space-y-3">
            <Label>Design Template</Label>

            {/* Category filter pills */}
            <div className="flex flex-wrap gap-2">
              {TEMPLATE_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setTemplateFilter(cat)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                    templateFilter === cat
                      ? "bg-slate-900 text-white shadow-sm dark:bg-white dark:text-slate-900"
                      : "bg-white text-slate-500 ring-1 ring-slate-200 hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-400 dark:ring-slate-700 dark:hover:bg-slate-800"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* Compact template grid */}
            <div className="grid gap-3 grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              <AnimatePresence mode="popLayout">
                {filteredTemplates.map((item) => (
                  <motion.button
                    key={item.id}
                    layout
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.98 }}
                    transition={{ duration: 0.18 }}
                    onClick={() => setSelectedTemplate(item.id)}
                    className={`group relative flex flex-col gap-2.5 rounded-2xl border p-3 text-left transition-all ${
                      selectedTemplate === item.id
                        ? "border-pink-300 bg-white shadow-md ring-2 ring-pink-100 dark:border-pink-500/40 dark:bg-slate-900/90 dark:ring-pink-500/10"
                        : "border-slate-200 bg-white/80 hover:border-slate-300 hover:shadow-sm dark:border-slate-800 dark:bg-slate-950/80 dark:hover:border-slate-700"
                    }`}
                  >
                    <TemplatePreview template={item} />
                    <div>
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{item.name}</p>
                        {selectedTemplate === item.id && (
                          <div className="flex h-5 w-5 items-center justify-center rounded-full bg-pink-500 text-white">
                            <Check className="h-3 w-3" />
                          </div>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500 line-clamp-1">{item.mood}</p>
                      <div className="mt-2 flex items-center gap-1">
                        {item.palette.map((color) => (
                          <span
                            key={color}
                            className="h-3 w-3 rounded-full border border-white/70 ring-1 ring-slate-200 dark:ring-slate-700"
                            style={{ background: color }}
                          />
                        ))}
                      </div>
                    </div>
                  </motion.button>
                ))}
              </AnimatePresence>
            </div>

            {/* Selected template details (compact) */}
            <div className="flex items-center gap-4 rounded-xl border border-slate-100 bg-slate-50/50 p-3 dark:border-slate-800 dark:bg-slate-800/20">
              <TemplatePreview template={template} variant="mini" className="flex-shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="font-semibold text-sm text-slate-900 dark:text-slate-100">{template.name}</p>
                  <Badge variant="outline" className="rounded-full text-[10px] border-pink-200 bg-pink-50/80 text-pink-600 dark:border-pink-500/20 dark:bg-pink-500/10 dark:text-pink-300">
                    {template.category}
                  </Badge>
                </div>
                <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">{template.description}</p>
                <div className="flex flex-wrap gap-1.5 mt-1.5">
                  {template.bestFor.map((useCase) => (
                    <span key={useCase} className="rounded-full bg-white px-2 py-0.5 text-[10px] font-medium text-slate-500 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-400 dark:ring-slate-700">
                      {useCase}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* ─ Preferences ─ */}
          <div className="space-y-2">
            <Label>Creative Preferences</Label>
            <Textarea
              value={preferences}
              onChange={(event) => setPreferences(event.target.value)}
              placeholder="Use every creative asset, focus on product aim, keep the design expressive, and make the page SEO-friendly without fake reviews."
              rows={2}
            />
          </div>

          {/* ─ Analytics (collapsible) ─ */}
          <div className="space-y-2">
            <button
              onClick={() => setShowAnalyticsConfig(!showAnalyticsConfig)}
              className="flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-pink-500 transition-colors"
            >
              <BarChart3 className="h-3.5 w-3.5" />
              Analytics Pixels
              <ChevronDown className={`h-3 w-3 transition-transform ${showAnalyticsConfig ? "rotate-180" : ""}`} />
            </button>

            <AnimatePresence>
              {showAnalyticsConfig && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden"
                >
                  <div className="grid gap-3 md:grid-cols-3 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/20 p-3">
                    <div className="space-y-1">
                      <Label className="text-xs">Meta Pixel ID</Label>
                      <Input value={metaPixelId} onChange={(e) => setMetaPixelId(e.target.value)} placeholder="123456789" className="h-8 text-xs" />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">GA4 ID</Label>
                      <Input value={ga4Id} onChange={(e) => setGa4Id(e.target.value)} placeholder="G-XXXXXXXXXX" className="h-8 text-xs" />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">TikTok Pixel ID</Label>
                      <Input value={tiktokPixelId} onChange={(e) => setTiktokPixelId(e.target.value)} placeholder="CXXXXXXXXX" className="h-8 text-xs" />
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* ─ Generate button ─ */}
          <Button onClick={generateLandingPage} disabled={generating} className="w-full bg-pink-500 hover:bg-pink-600 h-11 text-sm font-semibold">
            {generating ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Generating with AI...
              </>
            ) : (
              <>
                <Sparkles className="mr-2 h-4 w-4" />
                Generate Landing Page
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Section-Level Editor */}
      <AnimatePresence>
        {showEditor && sections.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
          >
            <Card className="overflow-hidden">
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <CardTitle className="flex items-center gap-2">
                    <Eye className="h-5 w-5" />
                    {editingPageId ? "Landing Page Studio" : "Visual Landing Page Studio"}
                    {editingPageId && (
                      <Badge variant="outline" className="ml-2 text-amber-600 border-amber-200 bg-amber-50">
                        Editing: /{editingPageSlug}
                      </Badge>
                    )}
                  </CardTitle>
                  <div className="flex items-center gap-2">
                    {/* Template switcher (regenerate with different template) */}
                    <div className="relative group">
                      <button
                        className="flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition border-slate-200 text-slate-500 hover:text-slate-700 hover:border-slate-300 dark:border-slate-700"
                        disabled={switchingTemplate}
                      >
                        {switchingTemplate ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <LayoutTemplate className="h-3.5 w-3.5" />
                        )}
                        Switch Template
                      </button>
                      {/* Template dropdown */}
                      <div className="absolute right-0 top-full mt-1 hidden group-hover:block z-50">
                        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl p-2 w-56 max-h-64 overflow-y-auto">
                          {TEMPLATES.map((t) => (
                            <button
                              key={t.id}
                              onClick={() => switchTemplate(t.id)}
                              disabled={switchingTemplate}
                              className={`w-full text-left flex items-center gap-3 rounded-lg p-2 text-xs transition hover:bg-slate-50 dark:hover:bg-slate-800 ${
                                selectedTemplate === t.id ? "bg-pink-50 dark:bg-pink-500/10" : ""
                              }`}
                            >
                              <TemplatePreview template={t} variant="mini" className="shrink-0" />
                              <div>
                                <p className="font-semibold text-slate-700 dark:text-slate-200">{t.name}</p>
                                <p className="text-[10px] text-slate-400">{t.eyebrow}</p>
                              </div>
                              {selectedTemplate === t.id && <Check className="ml-auto h-3 w-3 text-pink-500" />}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Color theme picker toggle */}
                    <button
                      onClick={() => setShowColorPicker(!showColorPicker)}
                      className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                        showColorPicker
                          ? "border-pink-300 bg-pink-50 text-pink-600 dark:border-pink-500/30 dark:bg-pink-500/10"
                          : "border-slate-200 text-slate-500 hover:text-slate-700 dark:border-slate-700"
                      }`}
                    >
                      <Pipette className="h-3.5 w-3.5" />
                      Theme
                    </button>

                    {/* Preview mode toggle */}
                    <div className="flex items-center rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
                      {([
                        { mode: "desktop" as const, icon: Monitor, label: "Desktop" },
                        { mode: "tablet" as const, icon: Tablet, label: "Tablet" },
                        { mode: "mobile" as const, icon: Smartphone, label: "Mobile" },
                      ] as const).map(({ mode, icon: Icon, label }) => (
                        <button
                          key={mode}
                          onClick={() => setPreviewMode(mode)}
                          className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition ${
                            previewMode === mode
                              ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                              : "text-slate-500 hover:text-slate-700"
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" /> {label}
                        </button>
                      ))}
                    </div>

                    <Button variant="outline" onClick={() => {
                      setShowEditor(false);
                      setSections([]);
                      setSelectedColorTheme(null);
                      setEditingPageId(null);
                      setEditingPageSlug(null);
                      setMetaData({});
                      setAnalyticsSnippet("");
                    }}>
                      {editingPageId ? "Cancel Edit" : "Discard"}
                    </Button>
                    <Button onClick={saveLandingPage} className="bg-pink-500 hover:bg-pink-600">
                      {editingPageId ? "Update Page" : "Save Page"}
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Color Theme Picker */}
                <AnimatePresence>
                  {showColorPicker && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/20 p-4">
                        <p className="text-xs font-bold uppercase tracking-widest text-slate-400 mb-3">Color Theme</p>
                        <div className="grid grid-cols-3 md:grid-cols-6 gap-3">
                          {COLOR_THEMES.map((theme) => (
                            <button
                              key={theme.name}
                              onClick={() => setSelectedColorTheme(selectedColorTheme?.name === theme.name ? null : theme)}
                              className={`rounded-xl border p-3 text-left transition-all ${
                                selectedColorTheme?.name === theme.name
                                  ? "border-pink-300 ring-2 ring-pink-100 shadow-md"
                                  : "border-slate-200 hover:border-slate-300 dark:border-slate-700"
                              }`}
                            >
                              <div className="flex items-center gap-1.5 mb-2">
                                <span className="h-4 w-4 rounded-full border border-slate-200" style={{ background: theme.primary }} />
                                <span className="h-4 w-4 rounded-full border border-slate-200" style={{ background: theme.secondary }} />
                                <span className="h-4 w-4 rounded-full border border-slate-200" style={{ background: theme.bg }} />
                              </div>
                              <p className="text-[10px] font-semibold text-slate-600 dark:text-slate-300">{theme.name}</p>
                            </button>
                          ))}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
                <AdvancedEditorSuite
                  sections={sections}
                  setSections={setSections}
                  previewMode={previewMode}
                  previewBase={previewBase}
                  pageTitle={pageTitle}
                  setPageTitle={setPageTitle}
                  metaData={metaData}
                  setMetaData={setMetaData}
                  selectedColorTheme={selectedColorTheme}
                  regeneratingSection={regeneratingSection}
                  onMoveSection={moveSection}
                  onDeleteSection={deleteSection}
                  onDuplicateSection={duplicateSection}
                  onRegenerateSection={regenerateSection}
                  onReplaceSectionsFromHtml={replaceSectionsFromHtml}
                />
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Empty state when no pages exist */}
      {filteredPages.length === 0 && !showEditor && (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900/50">
          <FileText className="mx-auto mb-3 h-8 w-8 text-slate-300 dark:text-slate-600" />
          <p className="font-medium">No pages for this project yet.</p>
          <p className="mt-1 text-xs text-slate-400">Use the form above to generate your first landing page.</p>
        </div>
      )}
    </div>
  );
}
