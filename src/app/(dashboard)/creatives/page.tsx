"use client";

import Image from "next/image";
import Link from "next/link";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { toPng } from "html-to-image";
import {
  ArrowRight,
  ArrowUp,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Film,
  Image as ImageIcon,
  LayoutGrid,
  Lightbulb,
  Loader2,
  Play,
  Sparkles,
  Trash2,
  X,
  ZoomIn,
} from "lucide-react";
import toast from "react-hot-toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useModelPreference } from "@/lib/hooks/useModelPreference";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import type { AdCreative, BrandData, ChatMessage } from "@/types";

const FALLBACK_MEDIA_SRC =
  "https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=1400&q=80";
const DEFAULT_CTA = "Learn More";

type CreativeType = "image" | "video";
type Orientation = "landscape" | "portrait" | "square";
type Quality = "720p" | "1080p";

interface ProjectSummary {
  id: string;
  name: string;
  brand_data?: Record<string, unknown> | null;
  chat_context?: ChatMessage[] | null;
  uploaded_images?: string[] | null;
}

interface ViewerItem {
  id: string;
  title: string;
  subtitle: string;
  platform: AdCreative["platform"];
  media_type: AdCreative["type"];
  format: AdCreative["format"];
  src: string;
  creative_html?: string;
}

const TYPE_OPTIONS: {
  value: CreativeType;
  label: string;
  helper: string;
  icon: typeof ImageIcon;
}[] = [
  { value: "image", label: "Image", helper: "Prompt-led still render", icon: ImageIcon },
  { value: "video", label: "Video", helper: "8s motion concept", icon: Film },
];

const ORIENTATION_OPTIONS: { value: Orientation; label: string }[] = [
  { value: "landscape", label: "Landscape" },
  { value: "portrait", label: "Portrait" },
  { value: "square", label: "Square" },
];

const QUALITY_OPTIONS: { value: Quality; label: string }[] = [
  { value: "720p", label: "720p" },
  { value: "1080p", label: "1080p" },
];

const FORMAT_ASPECT_RATIO: Record<AdCreative["format"], string> = {
  landscape: "16 / 9",
  portrait: "4 / 5",
  square: "1 / 1",
  story: "9 / 16",
};

function getAspectRatio(format: AdCreative["format"]) {
  return FORMAT_ASPECT_RATIO[format] ?? FORMAT_ASPECT_RATIO.landscape;
}

function normalizePrompt(value: string) {
  return value.trim().replace(/\s+/g, " ");
}

function buildCreativeHeadline(prompt: string, fallback: string) {
  const normalized = normalizePrompt(prompt);
  if (!normalized) return fallback;

  const [firstSentence] = normalized.split(/[.!?]/);
  const headline = (firstSentence || normalized).trim();
  if (headline.length <= 60) return headline;
  return `${headline.slice(0, 57).trim()}...`;
}

export default function CreativesPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-pink-500" />
        </div>
      }
    >
      <CreativesContent />
    </Suspense>
  );
}

function CreativesContent() {
  const searchParams = useSearchParams();
  const preselectedProject = searchParams.get("project");
  const supabase = useMemo(() => createClient(), []);
  const { model } = useModelPreference();

  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [creatives, setCreatives] = useState<AdCreative[]>([]);
  const [selectedProject, setSelectedProject] = useState<string>(preselectedProject || "");
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [activeViewerIndex, setActiveViewerIndex] = useState<number | null>(null);
  const [useReferenceImages, setUseReferenceImages] = useState(false);

  const [creativeType, setCreativeType] = useState<CreativeType>("image");
  const [orientation, setOrientation] = useState<Orientation>("landscape");
  const [quality, setQuality] = useState<Quality>("1080p");

  const fetchData = useCallback(async () => {
    setLoading(true);

    const [projectsRes, creativesRes] = await Promise.all([
      supabase
        .from("projects")
        .select("id, name, brand_data, chat_context, uploaded_images")
        .order("created_at", { ascending: false }),
      supabase.from("ad_creatives").select("*").order("created_at", { ascending: false }),
    ]);

    const fetchedProjects = (projectsRes.data ?? []) as ProjectSummary[];
    const fetchedCreatives = (creativesRes.data ?? []) as AdCreative[];

    setProjects(fetchedProjects);
    setCreatives(fetchedCreatives);

    if (fetchedProjects.length > 0) {
      setSelectedProject((current) => {
        if (current && fetchedProjects.some((project) => project.id === current)) {
          return current;
        }

        return fetchedProjects[0].id;
      });
    }

    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const selectedProjectData =
    projects.find((project) => project.id === selectedProject) ?? projects[0] ?? null;
  const selectedBrand = selectedProjectData?.brand_data as BrandData | undefined;
  const selectedProjectName = selectedProjectData?.name || "Creative Studio";
  const uploadedImageCount = useMemo(
    () =>
      (selectedProjectData?.uploaded_images ?? []).filter(
        (url): url is string => typeof url === "string" && url.trim().length > 0
      ).length,
    [selectedProjectData]
  );

  const promptSuggestions = useMemo(() => {
    if (!selectedProjectData) return [];

    const brand = selectedProjectData.brand_data as BrandData | undefined;
    const chat = selectedProjectData.chat_context ?? [];
    const suggestions: string[] = [];

    if (!brand) {
      return [
        "Moody product hero shot with sculpted lighting and clean reflections",
        "Lifestyle ad that shows the product in a real everyday setting",
        "Premium social creative with bold color accents and dramatic focus",
      ];
    }

    const name = brand.business_name || "the brand";
    const product = brand.product_description || "";
    const audience = brand.target_audience || "";
    const tone = brand.tone || "";
    const mood = brand.mood || "";
    const style = brand.style || "";
    const usps = brand.usps || [];
    const features = brand.product_features || [];

    if (product) {
      suggestions.push(`Hero shot of ${product} with ${mood || "premium"} lighting`);
    }
    if (audience) {
      suggestions.push(`Lifestyle scene showing ${audience} using ${name}`);
    }
    if (usps.length > 0) {
      suggestions.push(`Performance-led ad built around "${usps[0]}"`);
    }
    if (tone) {
      suggestions.push(`A ${tone.toLowerCase()} brand story visual for ${name}`);
    }
    if (features.length > 0) {
      suggestions.push(`Close-up showcase focusing on ${features.slice(0, 2).join(" and ")}`);
    }
    if (style) {
      suggestions.push(`${style} styled social creative with premium art direction`);
    }

    const assistantMessages = chat.filter((message) => message.role === "assistant").slice(-5);

    for (const message of assistantMessages) {
      if (message.metadata?.creativePreview) {
        const preview = message.metadata.creativePreview;
        suggestions.push(`Ad with headline "${preview.headline}" and CTA "${preview.cta}"`);
      }

      if (message.metadata?.brandCanvas?.visualDirection) {
        suggestions.push(`Visual direction inspired by ${message.metadata.brandCanvas.visualDirection}`);
      }
    }

    return [...new Set(suggestions)].slice(0, 4);
  }, [selectedProjectData]);

  const filteredCreatives = useMemo(
    () => creatives.filter((creative) => creative.project_id === selectedProject),
    [creatives, selectedProject]
  );

  const totalImages = filteredCreatives.filter((creative) => creative.type === "image").length;
  const totalVideos = filteredCreatives.filter((creative) => creative.type === "video").length;

  const viewerItems = useMemo<ViewerItem[]>(
    () =>
      filteredCreatives.map((creative) => ({
        id: creative.id,
        title: creative.content.headline,
        subtitle: creative.content.primary_text,
        platform: creative.platform,
        media_type: creative.type,
        format: creative.format,
        src: failedImages[creative.id] ? FALLBACK_MEDIA_SRC : creative.image_url || FALLBACK_MEDIA_SRC,
        creative_html: creative.creative_html,
      })),
    [filteredCreatives, failedImages]
  );

  const activeViewerItem = activeViewerIndex !== null ? viewerItems[activeViewerIndex] : null;

  useEffect(() => {
    if (projects.length === 0) return;
    if (projects.some((project) => project.id === selectedProject)) return;

    setSelectedProject(projects[0].id);
  }, [projects, selectedProject]);

  useEffect(() => {
    setUseReferenceImages(uploadedImageCount > 0);
  }, [selectedProjectData?.id, uploadedImageCount]);

  useEffect(() => {
    if (viewerItems.length === 0) {
      if (activeViewerIndex !== null) setActiveViewerIndex(null);
      return;
    }

    if (activeViewerIndex !== null && activeViewerIndex > viewerItems.length - 1) {
      setActiveViewerIndex(viewerItems.length - 1);
    }
  }, [activeViewerIndex, viewerItems.length]);

  useEffect(() => {
    if (activeViewerIndex === null || viewerItems.length === 0) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setActiveViewerIndex(null);
        return;
      }

      if (event.key === "ArrowRight") {
        setActiveViewerIndex((current) => {
          if (current === null) return null;
          return (current + 1) % viewerItems.length;
        });
      }

      if (event.key === "ArrowLeft") {
        setActiveViewerIndex((current) => {
          if (current === null) return null;
          return (current - 1 + viewerItems.length) % viewerItems.length;
        });
      }
    };

    window.addEventListener("keydown", onKeyDown);
    document.body.style.overflow = "hidden";

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = "";
    };
  }, [activeViewerIndex, viewerItems.length]);

  function handleImageError(id: string) {
    setFailedImages((current) => (current[id] ? current : { ...current, [id]: true }));
  }

  async function generateCreative() {
    if (!selectedProjectData) {
      toast.error("Create or select a project first");
      return;
    }

    const trimmedPrompt = normalizePrompt(prompt);
    if (trimmedPrompt !== prompt) {
      setPrompt(trimmedPrompt);
    }

    setGenerating(true);

    try {
      const res = await fetch("/api/ai/generate-creatives", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brandData: selectedProjectData.brand_data || {},
          customPrompt: trimmedPrompt,
          modelId: model,
          type: creativeType,
          orientation,
          quality: creativeType === "video" ? "720p" : quality,
          uploadedImages: selectedProjectData.uploaded_images || [],
          useReferenceImages,
        }),
      });

      const data = await res.json();

      if (!res.ok || data.error) {
        toast.error(data.error || "Generation failed");
        return;
      }

      const formatMap: Record<string, AdCreative["format"]> = {
        landscape: "landscape",
        portrait: "portrait",
        square: "square",
      };

      const brandData = selectedProjectData.brand_data as Record<string, unknown> | undefined;
      const brandName =
        (typeof brandData?.business_name === "string" && brandData.business_name) ||
        selectedProjectData.name ||
        "Creative";

      const newCreative = {
        project_id: selectedProjectData.id,
        type: data.type,
        platform: "meta",
        format: formatMap[orientation] || "landscape",
        content: {
          headline: buildCreativeHeadline(
            trimmedPrompt,
            creativeType === "video" ? `${brandName} motion concept` : brandName
          ),
          primary_text:
            trimmedPrompt ||
            `Generated from ${brandName} brand context${useReferenceImages ? " with product references" : ""}`,
          cta: DEFAULT_CTA,
        },
        image_url: data.url,
        status: "draft",
      };

      const { data: saved, error } = await supabase
        .from("ad_creatives")
        .insert(newCreative)
        .select()
        .single();

      if (error) {
        toast.error("Failed to save creative");
        return;
      }

      setCreatives((current) => [saved as AdCreative, ...current]);
      toast.success(`${data.type === "video" ? "Video" : "Image"} creative generated`);
    } catch {
      toast.error("Failed to generate creative");
    } finally {
      setGenerating(false);
    }
  }

  async function deleteCreative(id: string) {
    if (!confirm("Delete this creative?")) return;

    const { error } = await supabase.from("ad_creatives").delete().eq("id", id);

    if (error) {
      toast.error("Failed to delete creative");
      return;
    }

    setCreatives((current) => current.filter((creative) => creative.id !== id));
    toast.success("Creative removed");
  }

  async function exportCreativeAsPng(creativeId: string) {
    const element = document.getElementById(`creative-export-${creativeId}`);
    if (!element) {
      toast.error("Could not find creative element");
      return;
    }

    try {
      const dataUrl = await toPng(element, { cacheBust: true, pixelRatio: 2 });
      const link = document.createElement("a");
      link.download = `creative-${creativeId.slice(0, 8)}.png`;
      link.href = dataUrl;
      link.click();
      toast.success("Creative exported");
    } catch {
      toast.error("Export failed");
    }
  }

  async function downloadCreative(creative: AdCreative) {
    if (!creative.image_url) {
      await exportCreativeAsPng(creative.id);
      return;
    }

    try {
      const response = await fetch(creative.image_url);
      if (!response.ok) throw new Error("download_failed");

      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = `creative-${creative.id.slice(0, 8)}.${creative.type === "video" ? "mp4" : "png"}`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      toast.success(creative.type === "video" ? "Video downloaded" : "Creative downloaded");
    } catch {
      if (creative.type === "image") {
        await exportCreativeAsPng(creative.id);
        return;
      }

      window.open(creative.image_url, "_blank", "noopener,noreferrer");
      toast.success("Opened video in a new tab");
    }
  }

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-pink-500" />
      </div>
    );
  }

  if (projects.length === 0) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center">
        <div className="max-w-lg rounded-[32px] border border-slate-200 bg-white p-8 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900/80">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-pink-100 text-pink-600 dark:bg-pink-500/10 dark:text-pink-300">
            <Sparkles className="h-6 w-6" />
          </div>
          <h1 className="mt-5 text-2xl font-semibold text-slate-900 dark:text-slate-50">
            Create a project first
          </h1>
          <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">
            The creatives page needs project brand context before it can generate ad concepts.
          </p>
          <Button asChild className="mt-6 rounded-xl bg-pink-500 text-white hover:bg-pink-600">
            <Link href="/projects">Go to Projects</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-10">
      <section className="relative overflow-hidden rounded-[32px] border border-slate-200/70 bg-white/90 p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/80 sm:p-8">
        <div className="absolute inset-0 bg-gradient-to-br from-pink-50 via-white to-indigo-50 dark:from-pink-500/10 dark:via-slate-900 dark:to-indigo-500/10" />
        <div className="absolute -left-10 top-0 h-40 w-40 rounded-full bg-pink-200/50 blur-3xl dark:bg-pink-500/20" />
        <div className="absolute bottom-0 right-0 h-40 w-40 rounded-full bg-indigo-200/50 blur-3xl dark:bg-indigo-500/20" />

        <div className="relative grid gap-6 lg:grid-cols-[minmax(0,1.4fr),320px]">
          <div>
            <div className="mb-3 flex items-center gap-2 text-sm font-medium text-slate-500">
              <span>Home</span>
              <span>/</span>
              <span className="flex items-center gap-1 text-slate-900 dark:text-slate-50">
                <LayoutGrid className="h-4 w-4" /> Creatives
              </span>
            </div>

            <div className="flex flex-wrap items-end gap-3">
              <h1 className="text-4xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
                Creative <span className="italic">Studio</span>
              </h1>
              <Badge className="rounded-full bg-slate-900 px-3 py-1 text-xs text-white dark:bg-slate-50 dark:text-slate-900">
                {filteredCreatives.length} asset{filteredCreatives.length !== 1 ? "s" : ""}
              </Badge>
            </div>

            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-300">
              Prompt-led image and video generation for {selectedProjectName}. Your written brief now
              drives the scene first, while the project brand data keeps the result on-brand.
            </p>

            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-white/70 bg-white/75 p-4 backdrop-blur dark:border-white/10 dark:bg-slate-950/30">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
                  Images
                </p>
                <p className="mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-50">
                  {totalImages}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Still creatives ready for export
                </p>
              </div>

              <div className="rounded-2xl border border-white/70 bg-white/75 p-4 backdrop-blur dark:border-white/10 dark:bg-slate-950/30">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
                  Videos
                </p>
                <p className="mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-50">
                  {totalVideos}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Motion concepts from the same project context
                </p>
              </div>

              <div className="rounded-2xl border border-white/70 bg-white/75 p-4 backdrop-blur dark:border-white/10 dark:bg-slate-950/30">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
                  References
                </p>
                <p className="mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-50">
                  {uploadedImageCount}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Uploaded product images available for guidance
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-[28px] border border-white/70 bg-white/80 p-5 shadow-sm backdrop-blur dark:border-white/10 dark:bg-slate-950/40">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
              Active Project
            </p>
            <select
              value={selectedProject}
              onChange={(event) => setSelectedProject(event.target.value)}
              className="mt-3 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 outline-none focus:border-pink-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </select>

            <div className="mt-5 space-y-4">
              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-900/80">
                <p className="text-xs font-medium uppercase tracking-[0.16em] text-slate-400">
                  Brand Snapshot
                </p>
                <p className="mt-2 text-sm font-semibold text-slate-800 dark:text-slate-100">
                  {selectedBrand?.business_name || selectedProjectName}
                </p>
                <p className="mt-1 text-sm leading-6 text-slate-500 dark:text-slate-400">
                  {selectedBrand?.product_description ||
                    "This project will still generate from the typed prompt even if the brand profile is minimal."}
                </p>
              </div>

              <div className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-slate-50/80 px-4 py-3 text-sm dark:border-slate-800 dark:bg-slate-900/80">
                <div>
                  <p className="font-medium text-slate-800 dark:text-slate-100">Model preference</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{model}</p>
                </div>
                <div className="rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-600 dark:text-emerald-300">
                  Ready
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-900/80">
                <p className="text-xs font-medium uppercase tracking-[0.16em] text-slate-400">
                  Prompt Behavior
                </p>
                <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">
                  Typed prompt: primary creative brief. Brand context: supporting guidance. Uploaded
                  product images: optional reference anchors.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-[360px,minmax(0,1fr)]">
        <aside className="self-start xl:sticky xl:top-8">
          <div className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/80">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
                  Compose
                </p>
                <h2 className="mt-2 text-xl font-semibold text-slate-900 dark:text-slate-50">
                  Shape the next creative
                </h2>
              </div>
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-pink-500/10 text-pink-500">
                <Sparkles className="h-5 w-5" />
              </div>
            </div>

            <p className="mt-3 text-sm leading-6 text-slate-500 dark:text-slate-400">
              Your prompt is treated as the main brief, so what you type should match the scene you
              expect to see.
            </p>

            {promptSuggestions.length > 0 && (
              <div className="mt-5">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
                  Prompt Starters
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {promptSuggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => setPrompt(suggestion)}
                      className="group/chip flex items-center gap-1.5 rounded-full border border-pink-200 bg-pink-50 px-3 py-1.5 text-xs font-medium text-pink-700 transition hover:border-pink-400 hover:bg-pink-100 dark:border-pink-500/20 dark:bg-pink-500/10 dark:text-pink-300 dark:hover:border-pink-500/40 dark:hover:bg-pink-500/20"
                    >
                      <Lightbulb className="h-3.5 w-3.5 text-pink-400 group-hover/chip:text-pink-500" />
                      <span className="line-clamp-1">{suggestion}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-5 space-y-2">
              <label
                htmlFor="creative-prompt"
                className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400"
              >
                Creative Brief
              </label>
              <textarea
                id="creative-prompt"
                value={prompt}
                onChange={(event) => setPrompt(event.target.value)}
                placeholder="Describe the scene, hook, product setup, or motion you want to generate..."
                rows={6}
                className="min-h-[150px] w-full resize-none rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm leading-6 text-slate-700 outline-none transition focus:border-pink-300 focus:bg-white dark:border-slate-700 dark:bg-slate-950/40 dark:text-slate-100"
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    if (!generating) void generateCreative();
                  }
                }}
              />
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>{normalizePrompt(prompt).length} characters</span>
                <span>Press Enter to generate, Shift+Enter for a new line</span>
              </div>
            </div>

            <div className="mt-6 space-y-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
                  Output Type
                </p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {TYPE_OPTIONS.map((option) => {
                    const Icon = option.icon;
                    const isActive = creativeType === option.value;

                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => {
                          setCreativeType(option.value);
                          if (option.value === "video") {
                            setQuality("720p");
                          }
                        }}
                        className={cn(
                          "rounded-2xl border px-3 py-3 text-left transition",
                          isActive
                            ? "border-pink-400 bg-pink-50 text-pink-700 shadow-sm dark:border-pink-500/40 dark:bg-pink-500/10 dark:text-pink-200"
                            : "border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 hover:bg-white dark:border-slate-700 dark:bg-slate-950/40 dark:text-slate-300 dark:hover:border-slate-600"
                        )}
                        aria-pressed={isActive}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Icon className="h-4 w-4" />
                            <span className="text-sm font-medium">{option.label}</span>
                          </div>
                          {isActive && <Check className="h-4 w-4" />}
                        </div>
                        <p className="mt-2 text-xs text-current/80">{option.helper}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
                  Orientation
                </p>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {ORIENTATION_OPTIONS.map((option) => {
                    const isActive = orientation === option.value;

                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => setOrientation(option.value)}
                        className={cn(
                          "rounded-xl border px-3 py-2 text-xs font-medium transition",
                          isActive
                            ? "border-pink-400 bg-pink-50 text-pink-700 dark:border-pink-500/40 dark:bg-pink-500/10 dark:text-pink-200"
                            : "border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 hover:bg-white dark:border-slate-700 dark:bg-slate-950/40 dark:text-slate-300 dark:hover:border-slate-600"
                        )}
                        aria-pressed={isActive}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
                  Quality
                </p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {QUALITY_OPTIONS.map((option) => {
                    const isActive = quality === option.value;
                    const isDisabled = creativeType === "video" && option.value === "1080p";

                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => !isDisabled && setQuality(option.value)}
                        disabled={isDisabled}
                        className={cn(
                          "rounded-xl border px-3 py-2 text-xs font-medium transition",
                          isActive && !isDisabled
                            ? "border-pink-400 bg-pink-50 text-pink-700 dark:border-pink-500/40 dark:bg-pink-500/10 dark:text-pink-200"
                            : "border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 hover:bg-white dark:border-slate-700 dark:bg-slate-950/40 dark:text-slate-300 dark:hover:border-slate-600",
                          isDisabled && "cursor-not-allowed opacity-50"
                        )}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-2 text-xs text-slate-400">
                  {creativeType === "video"
                    ? "Video generation currently renders at 720p."
                    : "Choose the still image resolution for the next render."}
                </p>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
                  Reference Mode
                </p>
                <button
                  type="button"
                  onClick={() => setUseReferenceImages((current) => !current)}
                  disabled={uploadedImageCount === 0}
                  className={cn(
                    "mt-3 flex w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition",
                    useReferenceImages
                      ? "border-pink-400 bg-pink-50 text-pink-700 dark:border-pink-500/40 dark:bg-pink-500/10 dark:text-pink-200"
                      : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-white dark:border-slate-700 dark:bg-slate-950/40 dark:text-slate-300 dark:hover:border-slate-600",
                    uploadedImageCount === 0 && "cursor-not-allowed opacity-60"
                  )}
                >
                  <div>
                    <p className="text-sm font-medium">Use uploaded product images</p>
                    <p className="mt-1 text-xs text-current/80">
                      {uploadedImageCount > 0
                        ? useReferenceImages
                          ? `${uploadedImageCount} image reference${uploadedImageCount !== 1 ? "s" : ""} will guide the output`
                          : "Prompt-led mode keeps the scene freer and less tied to product photos"
                        : "Add product images in the project to enable reference-guided generation"}
                    </p>
                  </div>
                  <div
                    className={cn(
                      "flex h-6 w-11 rounded-full p-0.5 transition",
                      useReferenceImages ? "justify-end bg-pink-500" : "justify-start bg-slate-300 dark:bg-slate-700"
                    )}
                  >
                    <span className="block h-5 w-5 rounded-full bg-white shadow-sm" />
                  </div>
                </button>
              </div>
            </div>

            <Button
              className="mt-6 h-12 w-full rounded-2xl bg-pink-500 text-white hover:bg-pink-600"
              onClick={() => void generateCreative()}
              disabled={generating || !selectedProjectData}
            >
              {generating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Generating {creativeType}...
                </>
              ) : (
                <>
                  <ArrowUp className="h-4 w-4" />
                  Generate {creativeType}
                </>
              )}
            </Button>
          </div>
        </aside>

        <section className="space-y-4">
          <div className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/80">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
                  Gallery
                </p>
                <h2 className="mt-2 text-xl font-semibold text-slate-900 dark:text-slate-50">
                  Generated creatives
                </h2>
                <p className="mt-1 text-sm leading-6 text-slate-500 dark:text-slate-400">
                  Review results, inspect them full screen, download the asset, or pass a concept to
                  the landing page builder.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <Badge
                  variant="outline"
                  className="rounded-full border-slate-200 px-3 py-1 text-xs font-medium text-slate-600 dark:border-slate-700 dark:text-slate-300"
                >
                  {totalImages} images
                </Badge>
                <Badge
                  variant="outline"
                  className="rounded-full border-slate-200 px-3 py-1 text-xs font-medium text-slate-600 dark:border-slate-700 dark:text-slate-300"
                >
                  {totalVideos} videos
                </Badge>
                <Badge
                  variant="outline"
                  className="rounded-full border-slate-200 px-3 py-1 text-xs font-medium text-slate-600 dark:border-slate-700 dark:text-slate-300"
                >
                  {useReferenceImages ? "Reference-guided" : "Prompt-led"}
                </Badge>
              </div>
            </div>
          </div>

          <AnimatePresence>
            {generating && (
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                className="flex flex-col items-center justify-center gap-4 rounded-[28px] border border-dashed border-pink-200 bg-gradient-to-br from-pink-50 to-indigo-50 p-8 text-center dark:border-pink-500/20 dark:from-pink-500/5 dark:to-indigo-500/5"
              >
                <div className="relative">
                  <div className="absolute inset-0 animate-ping rounded-full bg-pink-400/20" />
                  <Loader2 className="relative h-8 w-8 animate-spin text-pink-500" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                    Generating {creativeType}...
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    {creativeType === "video"
                      ? "Motion renders can take a minute or two."
                      : "Your typed brief is being used as the primary scene direction."}
                  </p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {filteredCreatives.length === 0 && !generating ? (
            <div className="flex min-h-[420px] flex-col items-center justify-center gap-4 rounded-[28px] border border-dashed border-slate-200 bg-white px-6 text-center dark:border-slate-700 dark:bg-slate-900/60">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300">
                <Film className="h-6 w-6" />
              </div>
              <div>
                <p className="text-lg font-semibold text-slate-800 dark:text-slate-100">
                  No creatives in this project yet
                </p>
                <p className="mt-2 max-w-md text-sm leading-6 text-slate-500 dark:text-slate-400">
                  Start with a short scene description, product hook, or motion idea. The page will use
                  that as the main creative brief.
                </p>
              </div>
            </div>
          ) : (
            <div className="grid gap-5 md:grid-cols-2 2xl:grid-cols-3">
              {filteredCreatives.map((creative, index) => (
                <motion.article
                  key={creative.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.04, duration: 0.25 }}
                  className="group relative overflow-hidden rounded-[28px] border border-slate-200/70 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg dark:border-slate-800 dark:bg-slate-900/80"
                >
                  <div className="absolute right-3 top-3 z-20 flex items-center gap-1.5 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100">
                    <button
                      type="button"
                      onClick={() => void downloadCreative(creative)}
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-slate-600 shadow-sm backdrop-blur transition hover:bg-white hover:text-blue-500 dark:bg-slate-900/90 dark:text-slate-300"
                      title={creative.type === "video" ? "Download video" : "Download creative"}
                    >
                      <Download className="h-4 w-4" />
                    </button>

                    <Link
                      href={`/funnels?project=${selectedProject}&fromCreative=${creative.id}&headline=${encodeURIComponent(
                        creative.content.headline
                      )}&cta=${encodeURIComponent(creative.content.cta || DEFAULT_CTA)}`}
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-slate-600 shadow-sm backdrop-blur transition hover:bg-white hover:text-emerald-500 dark:bg-slate-900/90 dark:text-slate-300"
                      title="Create landing page"
                    >
                      <ArrowRight className="h-4 w-4" />
                    </Link>

                    <button
                      type="button"
                      onClick={() => void deleteCreative(creative.id)}
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-rose-500 shadow-sm backdrop-blur transition hover:bg-white dark:bg-slate-900/90"
                      title="Delete creative"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div id={`creative-export-${creative.id}`}>
                    <button
                      type="button"
                      onClick={() => setActiveViewerIndex(index)}
                      className="relative block w-full overflow-hidden bg-slate-100 text-left dark:bg-slate-800/60"
                      style={{ aspectRatio: getAspectRatio(creative.format) }}
                    >
                      {creative.type === "video" && creative.image_url ? (
                        <video
                          src={creative.image_url}
                          className="h-full w-full object-cover"
                          muted
                          loop
                          playsInline
                          onMouseEnter={(event) => void event.currentTarget.play()}
                          onMouseLeave={(event) => {
                            event.currentTarget.pause();
                            event.currentTarget.currentTime = 0;
                          }}
                        />
                      ) : creative.creative_html ? (
                        <iframe
                          srcDoc={`<!DOCTYPE html><html><head><style>body{margin:0;display:flex;align-items:center;justify-content:center;min-height:100vh;overflow:hidden;}</style></head><body>${creative.creative_html}</body></html>`}
                          className="pointer-events-none h-full w-full border-0"
                          title={creative.content.headline}
                        />
                      ) : (
                        <Image
                          src={failedImages[creative.id] ? FALLBACK_MEDIA_SRC : creative.image_url || FALLBACK_MEDIA_SRC}
                          alt={creative.content.headline}
                          fill
                          className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                          unoptimized
                          onError={() => handleImageError(creative.id)}
                        />
                      )}

                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent opacity-0 transition group-hover:opacity-100" />
                      <div className="pointer-events-none absolute bottom-3 right-3 flex h-9 w-9 items-center justify-center rounded-full bg-white/85 text-slate-700 shadow-sm opacity-0 transition group-hover:opacity-100">
                        <ZoomIn className="h-4 w-4" />
                      </div>

                      {creative.type === "video" && (
                        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white/90 text-pink-600 shadow-lg backdrop-blur-sm">
                            <Play className="ml-0.5 h-5 w-5" />
                          </div>
                        </div>
                      )}

                      <div className="pointer-events-none absolute left-3 top-3">
                        <span
                          className={cn(
                            "rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider backdrop-blur-sm",
                            creative.type === "video"
                              ? "bg-pink-500/85 text-white"
                              : "bg-white/85 text-slate-600 dark:bg-slate-900/85 dark:text-slate-300"
                          )}
                        >
                          {creative.type}
                        </span>
                      </div>
                    </button>
                  </div>

                  <div className="space-y-3 p-4">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                        {creative.content.headline}
                      </h3>
                      {creative.content.primary_text && (
                        <p className="mt-2 line-clamp-3 text-xs leading-6 text-slate-500 dark:text-slate-400">
                          {creative.content.primary_text}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Badge
                        variant="outline"
                        className="rounded-full border-slate-200 text-[10px] font-medium capitalize text-slate-500 dark:border-slate-700 dark:text-slate-300"
                      >
                        {creative.format}
                      </Badge>
                      <Badge
                        variant="outline"
                        className="rounded-full border-slate-200 text-[10px] font-medium capitalize text-slate-500 dark:border-slate-700 dark:text-slate-300"
                      >
                        {creative.platform}
                      </Badge>
                      <Badge
                        variant="outline"
                        className="rounded-full border-slate-200 text-[10px] font-medium capitalize text-slate-500 dark:border-slate-700 dark:text-slate-300"
                      >
                        {creative.status}
                      </Badge>
                    </div>
                  </div>
                </motion.article>
              ))}
            </div>
          )}
        </section>
      </div>

      <AnimatePresence>
        {activeViewerItem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[90] flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
            onClick={() => setActiveViewerIndex(null)}
          >
            <button
              type="button"
              className="absolute right-5 top-5 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
              onClick={() => setActiveViewerIndex(null)}
            >
              <X className="h-5 w-5" />
            </button>

            {viewerItems.length > 1 && (
              <button
                type="button"
                className="absolute left-5 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25 md:flex"
                onClick={(event) => {
                  event.stopPropagation();
                  setActiveViewerIndex((current) => {
                    if (current === null) return null;
                    return (current - 1 + viewerItems.length) % viewerItems.length;
                  });
                }}
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
            )}

            {viewerItems.length > 1 && (
              <button
                type="button"
                className="absolute right-5 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25 md:flex"
                onClick={(event) => {
                  event.stopPropagation();
                  setActiveViewerIndex((current) => {
                    if (current === null) return null;
                    return (current + 1) % viewerItems.length;
                  });
                }}
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            )}

            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              className="w-full max-w-6xl"
              onClick={(event) => event.stopPropagation()}
            >
              <div
                className="relative overflow-hidden rounded-[28px] bg-slate-950 shadow-2xl"
                style={{ aspectRatio: getAspectRatio(activeViewerItem.format) }}
              >
                {activeViewerItem.media_type === "video" ? (
                  <video
                    src={activeViewerItem.src}
                    className="h-full w-full object-contain"
                    controls
                    autoPlay
                    loop
                    playsInline
                  />
                ) : activeViewerItem.creative_html ? (
                  <iframe
                    srcDoc={`<!DOCTYPE html><html><head><style>body{margin:0;display:flex;align-items:center;justify-content:center;min-height:100vh;overflow:hidden;background:#020617;}</style></head><body>${activeViewerItem.creative_html}</body></html>`}
                    className="h-full w-full border-0"
                    title={activeViewerItem.title}
                  />
                ) : (
                  <Image
                    src={activeViewerItem.src}
                    alt={activeViewerItem.title}
                    fill
                    className="object-contain"
                    unoptimized
                    onError={() => handleImageError(activeViewerItem.id)}
                  />
                )}
              </div>

              <div className="mt-4 flex flex-wrap items-start justify-between gap-3 text-white">
                <div>
                  <p className="text-lg font-semibold">{activeViewerItem.title}</p>
                  {activeViewerItem.subtitle && (
                    <p className="mt-1 max-w-2xl text-sm text-white/70">
                      {activeViewerItem.subtitle}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs uppercase tracking-wider text-white/80">
                  <span className="rounded-full border border-white/30 px-2.5 py-1">
                    {activeViewerItem.media_type}
                  </span>
                  <span className="rounded-full border border-white/30 px-2.5 py-1">
                    {activeViewerItem.platform}
                  </span>
                  <span className="rounded-full border border-white/30 px-2.5 py-1">
                    {activeViewerItem.format}
                  </span>
                  <span className="rounded-full border border-white/30 px-2.5 py-1">
                    {(activeViewerIndex ?? 0) + 1} / {viewerItems.length}
                  </span>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
