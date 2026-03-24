"use client";

import Image from "next/image";
import Link from "next/link";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import type { AdCreative, BrandData, ChatMessage } from "@/types";
import { useModelPreference } from "@/lib/hooks/useModelPreference";
import { motion, AnimatePresence } from "framer-motion";
import { toPng } from "html-to-image";
import {
  Loader2,
  Trash2,
  ArrowUp,
  LayoutGrid,
  Film,
  Play,
  Image as ImageIcon,
  X,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  Download,
  ArrowRight,
  Lightbulb,
} from "lucide-react";
import toast from "react-hot-toast";

const FALLBACK_MEDIA_SRC =
  "https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=1400&q=80";

type CreativeType = "image" | "video";
type Orientation = "landscape" | "portrait" | "square";
type Quality = "720p" | "1080p";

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

  const [projects, setProjects] = useState<{ id: string; name: string; brand_data?: Record<string, unknown>; chat_context?: ChatMessage[]; uploaded_images?: string[] }[]>([]);
  const [creatives, setCreatives] = useState<AdCreative[]>([]);
  const [selectedProject, setSelectedProject] = useState<string>(preselectedProject || "");
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [activeViewerIndex, setActiveViewerIndex] = useState<number | null>(null);

  // Generation options
  const [creativeType, setCreativeType] = useState<CreativeType>("image");
  const [orientation, setOrientation] = useState<Orientation>("landscape");
  const [quality, setQuality] = useState<Quality>("1080p");

  const fetchData = useCallback(async () => {
    setLoading(true);
    const [projectsRes, creativesRes] = await Promise.all([
      supabase.from("projects").select("id, name, brand_data, chat_context, uploaded_images"),
      supabase.from("ad_creatives").select("*"),
    ]);

    const fetchedProjects = projectsRes.data ?? [];
    const fetchedCreatives = (creativesRes.data ?? []) as AdCreative[];

    setProjects(fetchedProjects);
    setCreatives(fetchedCreatives);

    if (fetchedProjects.length > 0) {
      setSelectedProject((current) => {
        if (current && fetchedProjects.some((p) => p.id === current)) return current;
        return fetchedProjects[0].id;
      });
    }

    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const selectedProjectData = projects.find((project) => project.id === selectedProject) || projects[0];

  // Generate context-aware prompt suggestions from brand data + chat context
  const promptSuggestions = useMemo(() => {
    if (!selectedProjectData) return [];
    const brand = selectedProjectData.brand_data as BrandData | undefined;
    const chat = selectedProjectData.chat_context ?? [];
    const suggestions: string[] = [];

    if (!brand) {
      return [
        "A bold product hero shot with dramatic lighting",
        "Minimalist lifestyle ad with soft tones",
        "Eye-catching social media banner with vibrant colors",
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

    // Core product-focused suggestions
    if (product) {
      suggestions.push(`Hero shot of ${product} with ${mood || "premium"} lighting`);
    }
    if (audience) {
      suggestions.push(`Lifestyle scene showing ${audience} using ${name}'s product`);
    }
    if (usps.length > 0) {
      suggestions.push(`Ad highlighting "${usps[0]}" as the key differentiator`);
    }
    if (tone) {
      suggestions.push(`A ${tone.toLowerCase()} brand story visual for ${name}`);
    }
    if (features.length > 0) {
      suggestions.push(`Product showcase focusing on ${features.slice(0, 2).join(" and ")}`);
    }
    if (style) {
      suggestions.push(`${style} styled visual for social media`);
    }

    // Extract creative-related insights from chat context
    const assistantMessages = chat
      .filter((m) => m.role === "assistant")
      .slice(-5);

    for (const msg of assistantMessages) {
      // Pull from creative preview metadata if available
      if (msg.metadata?.creativePreview) {
        const cp = msg.metadata.creativePreview;
        suggestions.push(`Ad with headline "${cp.headline}" and CTA "${cp.cta}"`);
      }
      // Pull from brand canvas visual direction
      if (msg.metadata?.brandCanvas?.visualDirection) {
        suggestions.push(`Visual in the style: ${msg.metadata.brandCanvas.visualDirection}`);
      }
    }

    // Ensure we have good variety — return up to 4 unique suggestions
    return [...new Set(suggestions)].slice(0, 4);
  }, [selectedProjectData]);

  const filteredCreatives = useMemo(
    () => creatives.filter((creative) => creative.project_id === selectedProject),
    [creatives, selectedProject]
  );

  const viewerItems = useMemo(
    () =>
      filteredCreatives.map((creative) => ({
        id: creative.id,
        title: creative.content.headline,
        subtitle: creative.content.primary_text,
        platform: creative.platform,
        media_type: creative.type,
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
    if (activeViewerIndex === null) return;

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
    if (!selectedProjectData) return;

    setGenerating(true);

    try {
      const res = await fetch("/api/ai/generate-creatives", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brandData: selectedProjectData.brand_data || {},
          customPrompt: prompt,
          modelId: model,
          type: creativeType,
          orientation,
          quality: creativeType === "video" ? "720p" : quality,
          uploadedImages: selectedProjectData.uploaded_images || [],
        }),
      });

      const data = await res.json();

      if (data.error) {
        toast.error(data.error);
        return;
      }

      // Save directly to database
      const formatMap: Record<string, AdCreative["format"]> = {
        landscape: "landscape",
        portrait: "portrait",
        square: "square",
      };

      const brandData = selectedProjectData.brand_data as Record<string, unknown> | undefined;

      const newCreative = {
        project_id: selectedProjectData.id,
        type: data.type,
        platform: "meta",
        format: formatMap[orientation] || "landscape",
        content: {
          headline: (brandData?.business_name as string) || "Creative",
          primary_text: prompt || "",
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
    const el = document.getElementById(`creative-export-${creativeId}`);
    if (!el) {
      toast.error("Could not find creative element");
      return;
    }
    try {
      const dataUrl = await toPng(el, { cacheBust: true, pixelRatio: 2 });
      const link = document.createElement("a");
      link.download = `creative-${creativeId.slice(0, 8)}.png`;
      link.href = dataUrl;
      link.click();
      toast.success("Creative exported as PNG");
    } catch {
      toast.error("Export failed");
    }
  }

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-pink-500" />
      </div>
    );
  }

  return (
    <div className="relative min-h-[90vh] pb-40">
      <div className="mb-8 flex items-start justify-between gap-4">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm font-medium text-slate-500">
            <span>Home</span>
            <span>/</span>
            <span className="flex items-center gap-1 text-slate-900 dark:text-slate-50">
              <LayoutGrid className="h-4 w-4" /> Creatives
            </span>
          </div>
          <h1 className="text-4xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Creative <span className="italic">Studio</span>
          </h1>
          <p className="mt-2 text-slate-500">
            Generate images and videos with AI-powered creative tools.
          </p>
        </div>

        <div className="space-y-3 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/80">
          <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">Project</p>
          <select
            value={selectedProject}
            onChange={(event) => setSelectedProject(event.target.value)}
            className="h-10 min-w-[220px] rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 outline-none focus:border-pink-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </select>
          <p className="text-xs text-slate-400">{filteredCreatives.length} creative{filteredCreatives.length !== 1 ? "s" : ""}</p>
        </div>
      </div>

      {/* Creative gallery grid */}
      <div className="columns-1 gap-5 space-y-5 md:columns-2 xl:columns-3">
        <AnimatePresence>
          {generating && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="col-span-full flex flex-col items-center justify-center gap-4 rounded-3xl border border-dashed border-pink-200 bg-gradient-to-br from-pink-50 to-violet-50 p-8 dark:border-pink-500/20 dark:from-pink-500/5 dark:to-violet-500/5"
            >
              <div className="relative">
                <div className="absolute inset-0 animate-ping rounded-full bg-pink-400/20" />
                <Loader2 className="relative h-8 w-8 animate-spin text-pink-500" />
              </div>
              <div className="text-center">
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">Generating {creativeType}...</p>
                <p className="mt-1 text-xs text-slate-400">
                  {creativeType === "video" ? "8s video render — may take 1-3 minutes" : "High-fidelity image render"}
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {filteredCreatives.map((creative, index) => (
          <motion.article
            key={creative.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.05, duration: 0.3 }}
            className="group relative break-inside-avoid overflow-hidden rounded-2xl border border-slate-200/60 bg-white shadow-sm transition-all hover:shadow-xl hover:border-slate-300/80 dark:border-slate-700/60 dark:bg-slate-900/80 dark:hover:border-slate-600/80"
          >
            {/* Hover action buttons */}
            <div className="absolute right-3 top-3 z-20 flex items-center gap-1.5 opacity-0 transition-opacity group-hover:opacity-100">
              <button
                onClick={() => exportCreativeAsPng(creative.id)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-slate-600 shadow-sm backdrop-blur-sm transition hover:bg-white hover:text-blue-500 dark:bg-slate-900/90 dark:text-slate-300"
                title="Export as PNG"
              >
                <Download className="h-3.5 w-3.5" />
              </button>
              <Link href={`/funnels?project=${selectedProject}&fromCreative=${creative.id}&headline=${encodeURIComponent(creative.content.headline)}&cta=${encodeURIComponent(creative.content.cta)}`}>
                <button
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-slate-600 shadow-sm backdrop-blur-sm transition hover:bg-white hover:text-emerald-500 dark:bg-slate-900/90 dark:text-slate-300"
                  title="Create Landing Page"
                >
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </Link>
              <button
                onClick={() => deleteCreative(creative.id)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-rose-500 shadow-sm backdrop-blur-sm transition hover:bg-white dark:bg-slate-900/90"
                title="Delete"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Creative media */}
            <div id={`creative-export-${creative.id}`}>
              <button
                type="button"
                onClick={() => setActiveViewerIndex(index)}
                className="relative w-full overflow-hidden bg-slate-100 text-left dark:bg-slate-800/60"
                style={{ aspectRatio: creative.format === "portrait" ? "4/5" : creative.format === "square" ? "1/1" : "16/10" }}
              >
                {creative.type === "video" && creative.image_url ? (
                  <video
                    src={creative.image_url}
                    className="h-full w-full object-cover"
                    muted
                    loop
                    playsInline
                    onMouseEnter={(e) => (e.target as HTMLVideoElement).play()}
                    onMouseLeave={(e) => { const v = e.target as HTMLVideoElement; v.pause(); v.currentTime = 0; }}
                  />
                ) : creative.creative_html ? (
                  <iframe
                    srcDoc={`<!DOCTYPE html><html><head><style>body{margin:0;display:flex;align-items:center;justify-content:center;min-height:100vh;overflow:hidden;}</style></head><body>${creative.creative_html}</body></html>`}
                    className="h-full w-full border-0 pointer-events-none"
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
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-transparent opacity-0 transition group-hover:opacity-100" />
                <div className="pointer-events-none absolute bottom-3 right-3 flex h-8 w-8 items-center justify-center rounded-full bg-white/85 text-slate-700 shadow-sm opacity-0 transition group-hover:opacity-100">
                  <ZoomIn className="h-4 w-4" />
                </div>

                {creative.type === "video" && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white/90 text-pink-600 shadow-lg backdrop-blur-sm">
                      <Play className="ml-0.5 h-5 w-5" />
                    </div>
                  </div>
                )}

                {/* Type badge */}
                <div className="pointer-events-none absolute left-3 top-3">
                  <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider backdrop-blur-sm ${
                    creative.type === "video"
                      ? "bg-pink-500/80 text-white"
                      : "bg-white/80 text-slate-600 dark:bg-slate-900/80 dark:text-slate-300"
                  }`}>
                    {creative.type}
                  </span>
                </div>
              </button>
            </div>

            {/* Minimal content footer */}
            <div className="p-4">
              <h3 className="line-clamp-1 text-sm font-semibold text-slate-800 dark:text-slate-100">
                {creative.content.headline}
              </h3>
              {creative.content.primary_text && (
                <p className="mt-1 line-clamp-2 text-xs text-slate-500 leading-relaxed">
                  {creative.content.primary_text}
                </p>
              )}
              <div className="mt-3 flex items-center gap-2">
                <Badge variant="outline" className="rounded-full border-slate-200 text-[10px] font-medium capitalize text-slate-500 dark:border-slate-700">
                  {creative.format}
                </Badge>
                <Badge variant="outline" className="rounded-full border-slate-200 text-[10px] font-medium capitalize text-slate-500 dark:border-slate-700">
                  {creative.platform}
                </Badge>
              </div>
            </div>
          </motion.article>
        ))}

        {filteredCreatives.length === 0 && !generating && (
          <div className="col-span-full flex h-64 flex-col items-center justify-center gap-3 rounded-3xl border border-dashed border-slate-200 bg-white text-slate-500 dark:border-slate-700 dark:bg-slate-900/60">
            <Film className="h-6 w-6" />
            <p className="font-medium">No creatives in this project yet.</p>
            <p className="text-sm text-slate-400">Use the prompt bar below to generate your first creative.</p>
          </div>
        )}
      </div>

      {/* Full-screen viewer with creative HTML rendering */}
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
              className="absolute right-5 top-5 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
              onClick={() => setActiveViewerIndex(null)}
            >
              <X className="h-5 w-5" />
            </button>

            <button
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

            <button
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

            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="w-full max-w-5xl"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="relative aspect-[4/3] overflow-hidden rounded-3xl bg-slate-900">
                {activeViewerItem.creative_html ? (
                  <iframe
                    srcDoc={`<!DOCTYPE html><html><head><style>body{margin:0;display:flex;align-items:center;justify-content:center;min-height:100vh;overflow:hidden;background:#0f172a;}</style></head><body>${activeViewerItem.creative_html}</body></html>`}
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
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-white">
                <div>
                  <p className="text-lg font-semibold">{activeViewerItem.title}</p>
                  <p className="text-sm text-white/70">{activeViewerItem.subtitle}</p>
                </div>
                <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-white/80">
                  <span className="rounded-full border border-white/30 px-2 py-1">{activeViewerItem.media_type}</span>
                  <span className="rounded-full border border-white/30 px-2 py-1">{activeViewerItem.platform}</span>
                  <span className="rounded-full border border-white/30 px-2 py-1">
                    {(activeViewerIndex ?? 0) + 1} / {viewerItems.length}
                  </span>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom prompt bar */}
      <div className="pointer-events-none fixed bottom-8 left-[300px] right-8 z-50 flex justify-center px-2">
        <motion.div
          initial={{ y: 50, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.3, type: "spring", damping: 20 }}
          className="pointer-events-auto w-full max-w-3xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900"
        >
          {/* Context-aware prompt suggestions */}
          {!prompt && promptSuggestions.length > 0 && (
            <div className="flex flex-wrap gap-1.5 px-3 pt-3 pb-1">
              {promptSuggestions.map((suggestion) => (
                <button
                  key={suggestion}
                  onClick={() => setPrompt(suggestion)}
                  className="group/chip flex items-center gap-1 rounded-full border border-pink-200 bg-pink-50 px-2.5 py-1 text-[11px] font-medium text-pink-700 transition-all hover:border-pink-400 hover:bg-pink-100 dark:border-pink-500/20 dark:bg-pink-500/10 dark:text-pink-300 dark:hover:border-pink-500/40 dark:hover:bg-pink-500/20"
                >
                  <Lightbulb className="h-3 w-3 shrink-0 text-pink-400 group-hover/chip:text-pink-500" />
                  <span className="line-clamp-1">{suggestion}</span>
                </button>
              ))}
            </div>
          )}
          <div className="flex items-end gap-2 p-3">
            <textarea
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              placeholder="Describe your creative concept..."
              rows={1}
              className="min-h-[40px] max-h-[120px] flex-1 resize-none border-0 bg-transparent px-1 text-sm text-slate-700 outline-none placeholder:text-slate-400 dark:text-slate-200"
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  if (!generating) generateCreative();
                }
              }}
            />
            <Button
              className="h-9 w-9 shrink-0 rounded-full bg-pink-500 p-0 text-white hover:bg-pink-600"
              onClick={generateCreative}
              disabled={generating}
            >
              {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowUp className="h-4 w-4" />}
            </Button>
          </div>
          <div className="flex items-center gap-1.5 border-t border-slate-100 px-3 py-2 dark:border-slate-800">
            {/* Image / Video toggle */}
            <div className="flex h-7 overflow-hidden rounded-md bg-slate-100 dark:bg-slate-800">
              <button
                onClick={() => setCreativeType("image")}
                className={`flex items-center gap-1 px-2.5 text-[11px] font-medium transition ${
                  creativeType === "image"
                    ? "bg-pink-500 text-white"
                    : "text-slate-600 hover:text-slate-800 dark:text-slate-300"
                }`}
              >
                <ImageIcon className="h-3 w-3" /> Image
              </button>
              <button
                onClick={() => { setCreativeType("video"); setQuality("720p"); }}
                className={`flex items-center gap-1 px-2.5 text-[11px] font-medium transition ${
                  creativeType === "video"
                    ? "bg-pink-500 text-white"
                    : "text-slate-600 hover:text-slate-800 dark:text-slate-300"
                }`}
              >
                <Film className="h-3 w-3" /> Video
              </button>
            </div>
            {/* Orientation */}
            <select
              value={orientation}
              onChange={(e) => setOrientation(e.target.value as Orientation)}
              className="h-7 rounded-md border-0 bg-slate-100 px-2 text-[11px] font-medium text-slate-600 outline-none dark:bg-slate-800 dark:text-slate-300"
            >
              <option value="landscape">Landscape</option>
              <option value="portrait">Portrait</option>
              <option value="square">Square</option>
            </select>
            {/* Quality */}
            <select
              value={creativeType === "video" ? "720p" : quality}
              onChange={(e) => setQuality(e.target.value as Quality)}
              disabled={creativeType === "video"}
              className="h-7 rounded-md border-0 bg-slate-100 px-2 text-[11px] font-medium text-slate-600 outline-none disabled:opacity-50 dark:bg-slate-800 dark:text-slate-300"
            >
              <option value="720p">720p</option>
              {creativeType === "image" && <option value="1080p">1080p</option>}
            </select>
            <span className="ml-auto text-[10px] text-slate-400">
              {creativeType === "image" ? "Adaptive image pipeline" : "8s motion render"}
            </span>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
