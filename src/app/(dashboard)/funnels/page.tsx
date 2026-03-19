"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createClient } from "@/lib/supabase/client";
import { Plus, FileText, ExternalLink, Loader2, Trash2, Copy, Palette } from "lucide-react";
import toast from "react-hot-toast";
import type { LandingPage } from "@/types";

/* ------------------------------------------------------------------ */
/*  Template data (previously imported from @/lib/demo/elana)          */
/* ------------------------------------------------------------------ */

interface DemoTemplate {
  id: string;
  name: string;
  mood: string;
  palette: string[];
  screenshot: string;
}

const TEMPLATES: DemoTemplate[] = [
  { id: "editorial-luxe", name: "Editorial Luxe", mood: "Elevated luxury editorial", palette: ["#1a1a2e", "#DB4F8A", "#f8e8ef"], screenshot: "https://images.unsplash.com/photo-1742281501985-f0708f8cf878?auto=format&fit=crop&w=900&q=80" },
  { id: "clinical-clean", name: "Clinical Clean", mood: "Derm-grade clinical trust", palette: ["#0f766e", "#f0fdfa", "#ccfbf1"], screenshot: "https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=900&q=80" },
  { id: "story-reel", name: "Story Reel", mood: "Social-first immersive scroll", palette: ["#7c3aed", "#faf5ff", "#ede9fe"], screenshot: "https://images.unsplash.com/photo-1570194065650-d99fb4a8ceb0?auto=format&fit=crop&w=900&q=80" },
];

/* ------------------------------------------------------------------ */
/*  Image constants                                                    */
/* ------------------------------------------------------------------ */

const STUDIO_FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1744117599541-687f80736f69?auto=format&fit=crop&w=1400&q=80";
const STUDIO_HERO_IMAGE =
  "https://images.unsplash.com/photo-1742281501985-f0708f8cf878?auto=format&fit=crop&w=1600&q=80";
const STUDIO_ROUTINE_IMAGE =
  "https://images.unsplash.com/photo-1744115614042-f841d2346b23?auto=format&fit=crop&w=1400&q=80";
const STUDIO_TEXTURE_IMAGE =
  "https://images.unsplash.com/photo-1765053534710-2409e33e65b4?auto=format&fit=crop&w=1400&q=80";
const STUDIO_STACK_IMAGE_A =
  "https://images.unsplash.com/photo-1766940095250-5c7715ab57ea?auto=format&fit=crop&w=1400&q=80";
const STUDIO_STACK_IMAGE_B =
  "https://images.unsplash.com/photo-1739667910465-78029d0bab1a?auto=format&fit=crop&w=1400&q=80";
const STUDIO_PROOF_IMAGE =
  "https://images.unsplash.com/photo-1764168786599-d23392d9a279?auto=format&fit=crop&w=1400&q=80";

/* ------------------------------------------------------------------ */
/*  Pure helper functions                                              */
/* ------------------------------------------------------------------ */

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function imgWithFallback(src: string, fallback = STUDIO_FALLBACK_IMAGE) {
  return `src="${src}" onerror="this.onerror=null;this.src='${fallback}'" loading="lazy"`;
}

function extractFirstImageSrc(htmlContent: string) {
  const match = htmlContent.match(/<img[^>]+src=["']([^"']+)["']/i);
  return match?.[1] || STUDIO_FALLBACK_IMAGE;
}

function formatDate(value: string) {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "Recently";
  return parsed.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function normalizeHexColor(color: string, fallback = "#DB4F8A") {
  const normalized = color.trim();
  return /^#[0-9A-Fa-f]{6}$/.test(normalized) ? normalized : fallback;
}

function escapeXml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function logoWordmark(brandName: string) {
  const tokens = brandName
    .trim()
    .split(/\s+/)
    .map((token) => token.replace(/[^A-Za-z0-9]/g, ""))
    .filter(Boolean);
  if (!tokens.length) return "Elana";
  const primary = tokens[0];
  return `${primary.slice(0, 1).toUpperCase()}${primary.slice(1).toLowerCase()}`;
}

function logoSubline(brandName: string) {
  const tokens = brandName
    .trim()
    .split(/\s+/)
    .map((token) => token.replace(/[^A-Za-z0-9]/g, ""))
    .filter(Boolean);
  const subline = tokens.slice(1).join(" ").toUpperCase();
  return subline || "SKIN STUDIO";
}

function darkenHex(color: string, ratio = 0.34) {
  const safe = normalizeHexColor(color);
  const toChannel = (offset: number) => {
    const value = parseInt(safe.slice(offset, offset + 2), 16);
    return Math.max(0, Math.min(255, Math.round(value * (1 - ratio))));
  };
  const r = toChannel(1).toString(16).padStart(2, "0");
  const g = toChannel(3).toString(16).padStart(2, "0");
  const b = toChannel(5).toString(16).padStart(2, "0");
  return `#${r}${g}${b}`;
}

function buildBrandLogoDataUri(brandName: string, accentColor: string) {
  const safeAccent = normalizeHexColor(accentColor);
  const darkAccent = darkenHex(safeAccent);
  const wordmark = escapeXml(logoWordmark(brandName));
  const subline = escapeXml(logoSubline(brandName));
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 430 120' role='img' aria-label='${wordmark} logo'>
<defs>
  <linearGradient id='word' x1='0%' y1='0%' x2='100%' y2='0%'>
    <stop offset='0%' stop-color='${darkAccent}'/>
    <stop offset='100%' stop-color='${safeAccent}'/>
  </linearGradient>
</defs>
<rect width='430' height='120' fill='transparent'/>
<text x='14' y='73' font-family='Didot,Bodoni MT,Times New Roman,serif' font-size='72' font-style='italic' font-weight='600' letter-spacing='1.2' fill='url(#word)'>${wordmark}</text>
<path d='M16 86 C120 118 298 112 414 84' stroke='${safeAccent}' stroke-width='2.2' fill='none' stroke-linecap='round' opacity='0.55'/>
<text x='20' y='109' font-family='Arial,Helvetica,sans-serif' font-size='11' letter-spacing='4.3' fill='${darkAccent}' opacity='0.85'>${subline}</text>
</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function buildGeneratedHtml(title: string, template: DemoTemplate, preferences: string, brandName: string) {
  void title;
  const safeTemplateName = escapeHtml(template.name);
  const safePreferences = escapeHtml(preferences.trim() || "Premium editorial skincare aesthetic with calm trust cues.");
  const safeBrandName = escapeHtml(brandName.trim() || "Elana Skin Studio");
  const accentColor = normalizeHexColor(template.palette[1] || template.palette[0] || "#DB4F8A");
  const logoSrc = buildBrandLogoDataUri(brandName, accentColor);

  return `
  <section class="relative min-h-screen overflow-hidden bg-[#fff9fb] text-slate-900">
    <div class="pointer-events-none absolute -left-20 -top-20 h-80 w-80 rounded-full bg-pink-300/40 blur-3xl"></div>
    <div class="pointer-events-none absolute right-0 top-24 h-[26rem] w-[26rem] rounded-full bg-rose-200/60 blur-3xl"></div>
    <div class="pointer-events-none absolute left-1/2 top-64 h-96 w-96 -translate-x-1/2 rounded-full bg-fuchsia-100/50 blur-3xl"></div>

    <div class="mx-auto max-w-6xl px-6 pb-20 pt-8">
      <header class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/80 bg-white/70 px-4 py-3 shadow-sm backdrop-blur">
        <div class="flex items-center gap-3">
          <img src="${logoSrc}" alt="${safeBrandName} logo" class="h-12 w-auto max-w-[220px] object-contain" />
          <div>
            <p class="text-[11px] uppercase tracking-[0.24em] text-slate-400">${safeTemplateName} Conversion Blueprint</p>
          </div>
        </div>
        <div class="flex items-center gap-2">
          <a href="#proof" class="rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600">Results</a>
          <a href="#lead-form" class="rounded-full bg-slate-900 px-5 py-2 text-xs font-semibold text-white shadow-sm">Launch Funnel</a>
        </div>
      </header>

      <section class="mt-10 grid gap-10 md:grid-cols-[1.05fr_1fr] md:items-center">
        <div class="space-y-6">
          <p class="inline-flex rounded-full border border-pink-200 bg-white px-4 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-pink-600">Demo-ready landing system</p>
          <h2 class="text-4xl font-semibold leading-tight md:text-[3.2rem]">Premium studio storytelling built for high-intent skincare conversion.</h2>
          <p class="max-w-xl text-base leading-7 text-slate-600">
            This page stacks editorial visuals, clinical trust cues, and a zero-friction capture form so your demo feels production-grade on first view.
          </p>
          <div class="rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-600 shadow-sm">
            <strong>Creative direction:</strong> ${safePreferences}
          </div>
          <div class="flex flex-wrap items-center gap-3">
            <a href="#lead-form" class="rounded-full bg-pink-500 px-7 py-3 text-sm font-semibold text-white shadow-lg shadow-pink-200">Get Consultation Leads</a>
            <a href="#ritual" class="rounded-full border border-slate-200 bg-white px-7 py-3 text-sm font-semibold text-slate-700">Explore Sections</a>
          </div>
          <div class="grid grid-cols-3 gap-3">
            <div class="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
              <p class="text-xs uppercase tracking-[0.16em] text-slate-500">Avg CVR</p>
              <p class="mt-1 text-2xl font-semibold">7.8%</p>
            </div>
            <div class="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
              <p class="text-xs uppercase tracking-[0.16em] text-slate-500">Lead Cost</p>
              <p class="mt-1 text-2xl font-semibold">₹1,490</p>
            </div>
            <div class="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
              <p class="text-xs uppercase tracking-[0.16em] text-slate-500">ROAS</p>
              <p class="mt-1 text-2xl font-semibold">4.6x</p>
            </div>
          </div>
        </div>

        <div class="relative">
          <div class="overflow-hidden rounded-[2rem] border border-white/80 bg-white p-3 shadow-[0_28px_90px_-34px_rgba(15,23,42,0.45)]">
            <img ${imgWithFallback(template.screenshot, STUDIO_HERO_IMAGE)} alt="Template preview" class="h-[410px] w-full rounded-[1.5rem] object-cover" />
          </div>
          <div class="absolute -bottom-8 -left-6 hidden w-48 rounded-2xl border border-white/80 bg-white p-2 shadow-xl md:block">
            <img ${imgWithFallback(STUDIO_ROUTINE_IMAGE, STUDIO_HERO_IMAGE)} alt="Routine visual" class="h-32 w-full rounded-xl object-cover" />
            <p class="px-1 pt-2 text-xs font-medium text-slate-600">Routine journey card</p>
          </div>
          <div class="absolute -right-5 top-12 hidden w-48 rounded-2xl border border-white/80 bg-white p-2 shadow-xl md:block">
            <img ${imgWithFallback(STUDIO_TEXTURE_IMAGE, STUDIO_HERO_IMAGE)} alt="Texture close-up" class="h-32 w-full rounded-xl object-cover" />
            <p class="px-1 pt-2 text-xs font-medium text-slate-600">Texture proof visual</p>
          </div>
        </div>
      </section>

      <section class="mt-14 rounded-3xl border border-white/80 bg-white/80 p-5 shadow-sm backdrop-blur">
        <div class="grid gap-3 md:grid-cols-5">
          <p class="rounded-xl bg-white px-4 py-3 text-center text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Derm tested</p>
          <p class="rounded-xl bg-white px-4 py-3 text-center text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Refill-ready</p>
          <p class="rounded-xl bg-white px-4 py-3 text-center text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Peptide complex</p>
          <p class="rounded-xl bg-white px-4 py-3 text-center text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Sensitive safe</p>
          <p class="rounded-xl bg-white px-4 py-3 text-center text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">24h concierge</p>
        </div>
      </section>

      <section id="ritual" class="mt-14 grid gap-5 md:grid-cols-[1.1fr_1fr]">
        <article class="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm">
          <p class="text-xs font-semibold uppercase tracking-[0.18em] text-pink-500">Narrative commerce</p>
          <h3 class="mt-3 text-3xl font-semibold leading-tight">Guide visitors from skin concern to conversion in three focused steps.</h3>
          <div class="mt-5 space-y-3">
            <div class="flex gap-3 rounded-2xl bg-slate-50 p-4">
              <span class="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-pink-100 text-xs font-semibold text-pink-600">1</span>
              <p class="text-sm text-slate-600">Open with studio-quality visuals and one proof metric above the fold.</p>
            </div>
            <div class="flex gap-3 rounded-2xl bg-slate-50 p-4">
              <span class="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-pink-100 text-xs font-semibold text-pink-600">2</span>
              <p class="text-sm text-slate-600">Educate with ingredient and routine modules before CTA pressure.</p>
            </div>
            <div class="flex gap-3 rounded-2xl bg-slate-50 p-4">
              <span class="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-pink-100 text-xs font-semibold text-pink-600">3</span>
              <p class="text-sm text-slate-600">Convert with a concise form, social proof, and one clear promise.</p>
            </div>
          </div>
        </article>

        <article class="overflow-hidden rounded-3xl border border-slate-100 bg-white shadow-sm">
          <img ${imgWithFallback(STUDIO_STACK_IMAGE_A, STUDIO_HERO_IMAGE)} alt="Product highlight" class="h-56 w-full object-cover" />
          <div class="grid gap-3 p-5">
            <h3 class="text-sm font-semibold uppercase tracking-[0.18em] text-slate-500">Creative stack</h3>
            <div class="grid grid-cols-2 gap-3">
              <img ${imgWithFallback(STUDIO_STACK_IMAGE_B, STUDIO_TEXTURE_IMAGE)} alt="Serum texture" class="h-32 w-full rounded-xl object-cover" />
              <img ${imgWithFallback(STUDIO_STACK_IMAGE_A, STUDIO_ROUTINE_IMAGE)} alt="Routine sequence" class="h-32 w-full rounded-xl object-cover" />
            </div>
            <p class="text-sm leading-6 text-slate-600">Mix macro texture, studio product, and human-centered routine shots to lift perceived brand value in demos.</p>
          </div>
        </article>
      </section>

      <section id="proof" class="mt-14 grid gap-6 rounded-3xl border border-slate-100 bg-white p-6 md:grid-cols-[1fr_1.1fr] md:p-8">
        <img ${imgWithFallback(STUDIO_PROOF_IMAGE, STUDIO_FALLBACK_IMAGE)} alt="Client portrait" class="h-80 w-full rounded-2xl object-cover" />
        <div class="space-y-4">
          <p class="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">Social proof block</p>
          <h3 class="text-3xl font-semibold leading-tight">"My skin looked visibly calmer in under two weeks."</h3>
          <p class="text-sm leading-7 text-slate-600">Position authentic testimonial cards beside outcomes and offer details to increase conversion confidence.</p>
          <div class="grid gap-3 md:grid-cols-2">
            <div class="rounded-2xl bg-slate-50 p-4 text-sm text-slate-600">+67% hydration lift in user trial group</div>
            <div class="rounded-2xl bg-slate-50 p-4 text-sm text-slate-600">42% returning customer rate from bundle campaigns</div>
          </div>
          <div class="rounded-2xl border border-slate-100 bg-white p-4">
            <p class="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Client-ready talking point</p>
            <p class="mt-2 text-sm leading-6 text-slate-600">This block is optimized for walkthrough demos where you explain outcomes before showing campaign numbers.</p>
          </div>
        </div>
      </section>

      <section id="lead-form" class="mt-14 rounded-3xl bg-slate-900 p-8 text-white md:p-10">
        <div class="grid gap-8 md:grid-cols-[1.2fr_1fr] md:items-center">
          <div>
            <p class="text-xs uppercase tracking-[0.2em] text-pink-200">Lead Capture</p>
            <h3 class="mt-2 text-3xl font-semibold">Book your personalized Elana routine consultation.</h3>
            <p class="mt-3 max-w-md text-sm leading-7 text-slate-300">Capture qualified leads for demos with a premium intake experience and clear turnaround promise.</p>
            <div class="mt-5 grid gap-2 text-sm text-slate-300">
              <p>- Concierge response within 24 hours</p>
              <p>- Routine PDF with AM/PM steps</p>
              <p>- Optional product bundle recommendation</p>
            </div>
          </div>
          <form class="space-y-3 rounded-2xl bg-white p-5 text-slate-900">
            <input name="name" required placeholder="Name" class="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-pink-400" />
            <input name="email" type="email" required placeholder="Email" class="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-pink-400" />
            <input name="phone" placeholder="Phone" class="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-pink-400" />
            <button type="submit" class="h-11 w-full rounded-xl bg-pink-500 px-3 text-sm font-semibold text-white">Get Consultation</button>
            <p class="text-center text-xs text-slate-500">No spam. Demo-safe lead capture flow.</p>
          </form>
        </div>
      </section>
    </div>
  </section>`;
}

/* ------------------------------------------------------------------ */
/*  Page component                                                     */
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
  brand_data?: { business_name?: string };
}

function FunnelsContent() {
  const searchParams = useSearchParams();
  const preselectedProject = searchParams.get("project");
  const supabase = useMemo(() => createClient(), []);

  const [projects, setProjects] = useState<Project[]>([]);
  const [pages, setPages] = useState<LandingPage[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedProject, setSelectedProject] = useState(preselectedProject || "");
  const [selectedTemplate, setSelectedTemplate] = useState(TEMPLATES[0].id);
  const [preferences, setPreferences] = useState("Focus on luxury trust signals, ingredient blocks, and soft conversion copy.");
  const [pageTitle, setPageTitle] = useState("Elana Premium Conversion Page");
  const [generating, setGenerating] = useState(false);
  const [generatedHtml, setGeneratedHtml] = useState("");
  const [showPreview, setShowPreview] = useState(false);

  const template = TEMPLATES.find((item) => item.id === selectedTemplate) || TEMPLATES[0];
  const filteredPages = pages.filter((page) => page.project_id === selectedProject);
  const previewBase = typeof window === "undefined" ? "/" : `${window.location.origin}/`;

  /* Fetch projects and landing pages from Supabase */
  const fetchData = useCallback(async () => {
    setLoading(true);
    const [projectsRes, pagesRes] = await Promise.all([
      supabase.from("projects").select("*"),
      supabase.from("landing_pages").select("*"),
    ]);

    if (projectsRes.data) setProjects(projectsRes.data);
    if (pagesRes.data) setPages(pagesRes.data);
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  /* Default selectedProject to first project from DB */
  useEffect(() => {
    if (projects.length === 0) return;
    if (selectedProject && projects.some((project) => project.id === selectedProject)) return;
    setSelectedProject(projects[0].id);
  }, [projects, selectedProject]);

  async function generateLandingPage() {
    setGenerating(true);
    window.setTimeout(() => {
      const selectedProjectData = projects.find((project) => project.id === selectedProject);
      const brandName = selectedProjectData?.brand_data?.business_name || selectedProjectData?.name || "Elana Skin Studio";
      setGeneratedHtml(buildGeneratedHtml(pageTitle || "Elana Demo Landing", template, preferences, brandName));
      setShowPreview(true);
      setGenerating(false);
      toast.success("Website design generated for demo");
    }, 750);
  }

  async function saveLandingPage() {
    if (!generatedHtml.trim()) return;

    const slugBase = (pageTitle || "elana-demo-page")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    const newPage = {
      project_id: selectedProject,
      title: pageTitle,
      slug: `${slugBase}-${Math.random().toString(36).slice(2, 6)}`,
      html_content: generatedHtml,
      css_content: "",
      meta_data: {
        description: `${pageTitle} - generated demo page`,
      },
      status: "draft" as const,
    };

    const { data, error } = await supabase.from("landing_pages").insert(newPage).select().single();

    if (error) {
      toast.error("Failed to save landing page");
      return;
    }

    setPages((prev) => [data, ...prev]);
    setShowPreview(false);
    setGeneratedHtml("");
    toast.success("Landing page saved");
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

  return (
    <div className="space-y-6 pb-20">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-semibold tracking-tight">
            Website <span className="italic">Design Studio</span>
          </h1>
          <p className="mt-2 text-slate-500">Static, fully functional funnel pages for polished client demos.</p>
        </div>
        <Badge className="rounded-full bg-pink-50 px-3 py-1 text-pink-600">Project: Elana</Badge>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Plus className="h-5 w-5" />
            Generate New Website Page
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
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
              <Input value={pageTitle} onChange={(event) => setPageTitle(event.target.value)} placeholder="Elana Offer Page" />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Design Template</Label>
            <div className="grid gap-3 md:grid-cols-3">
              {TEMPLATES.map((item) => (
                <button
                  key={item.id}
                  onClick={() => setSelectedTemplate(item.id)}
                  className={`overflow-hidden rounded-2xl border text-left transition ${
                    selectedTemplate === item.id
                      ? "border-pink-300 ring-2 ring-pink-100"
                      : "border-slate-200 hover:border-pink-200"
                  }`}
                >
                  <img
                    src={item.screenshot}
                    alt={item.name}
                    className="h-28 w-full object-cover"
                    onError={(event) => {
                      event.currentTarget.onerror = null;
                      event.currentTarget.src = STUDIO_HERO_IMAGE;
                    }}
                  />
                  <div className="space-y-1 p-3">
                    <p className="text-sm font-semibold text-slate-800">{item.name}</p>
                    <p className="text-xs text-slate-500">{item.mood}</p>
                    <div className="flex items-center gap-1.5 pt-1">
                      {item.palette.map((color) => (
                        <span key={color} className="h-3.5 w-3.5 rounded-full border border-slate-200" style={{ background: color }} />
                      ))}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label>Creative Preferences</Label>
            <Textarea
              value={preferences}
              onChange={(event) => setPreferences(event.target.value)}
              placeholder="Include testimonials, ingredient highlights, and low-friction lead form"
              rows={3}
            />
          </div>

          <Button onClick={generateLandingPage} disabled={generating} className="bg-pink-500 hover:bg-pink-600">
            {generating ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <Palette className="mr-2 h-4 w-4" />
                Generate Website Design
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {showPreview && generatedHtml && (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle>Live Preview</CardTitle>
              <div className="flex items-center gap-2">
                <Button variant="outline" onClick={() => setShowPreview(false)}>
                  Discard
                </Button>
                <Button onClick={saveLandingPage} className="bg-pink-500 hover:bg-pink-600">
                  Save Page
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-hidden rounded-lg border">
              <iframe
                srcDoc={`<!DOCTYPE html><html><head><base href="${previewBase}" /><script src="https://cdn.tailwindcss.com"></script><style>body{margin:0;font-family:system-ui,-apple-system,sans-serif;}</style></head><body>${generatedHtml}</body></html>`}
                className="h-[640px] w-full"
                title="Generated Preview"
              />
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Landing Pages ({filteredPages.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {filteredPages.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm text-slate-500">
              No pages for this project yet. Generate a website design to start your demo gallery.
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {filteredPages.map((page) => {
                const previewImage = extractFirstImageSrc(page.html_content);

                return (
                  <article key={page.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                    <div className="relative">
                      <img
                        src={previewImage}
                        alt={`${page.title} preview`}
                        className="h-44 w-full object-cover"
                        onError={(event) => {
                          event.currentTarget.onerror = null;
                          event.currentTarget.src = STUDIO_FALLBACK_IMAGE;
                        }}
                      />
                      <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/70 to-transparent p-3">
                        <Badge variant={page.status === "published" ? "default" : "secondary"}>{page.status}</Badge>
                        <span className="rounded-full bg-black/45 px-2.5 py-1 text-xs text-white">{formatDate(page.created_at)}</span>
                      </div>
                    </div>

                    <div className="space-y-3 p-4">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-800">{page.title}</p>
                        <p className="truncate text-xs text-slate-500">/{page.slug}</p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {page.status === "draft" && (
                          <Button variant="outline" size="sm" onClick={() => publishPage(page.id)}>
                            Publish
                          </Button>
                        )}

                        {page.status === "published" && (
                          <>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                navigator.clipboard.writeText(`${window.location.origin}/p/${page.slug}`);
                                toast.success("Public URL copied");
                              }}
                            >
                              <Copy className="mr-1.5 h-3.5 w-3.5" />
                              Copy URL
                            </Button>

                            <Link href={`/p/${page.slug}`} target="_blank">
                              <Button variant="outline" size="sm">
                                <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                                Open
                              </Button>
                            </Link>
                          </>
                        )}

                        <Button variant="ghost" size="icon" className="ml-auto text-rose-500" onClick={() => deletePage(page.id)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
