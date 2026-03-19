"use client";

import Image from "next/image";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import type { AdCreative } from "@/types";
import {
  Sparkles,
  Loader2,
  Trash2,
  ArrowUp,
  LayoutGrid,
  Film,
  TrendingUp,
  Play,
  Image as ImageIcon,
  X,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
} from "lucide-react";
import toast from "react-hot-toast";

const creativeSuggestions = [
  "UGC-style testimonial for dry skin",
  "Founder story hook for premium buyers",
  "15-second routine reel for TikTok",
  "Bundle launch urgency creative",
];

const generatedPreviewImages = [
  "https://images.unsplash.com/photo-1556228578-0d85b1a4d571?auto=format&fit=crop&w=1400&q=80",
  "https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=1400&q=80",
  "https://images.unsplash.com/photo-1615397323281-79ecbddecedc?auto=format&fit=crop&w=1400&q=80",
  "https://images.unsplash.com/photo-1570194065650-d99fb4a8ceb0?auto=format&fit=crop&w=1400&q=80",
];

const FALLBACK_MEDIA_SRC =
  "https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=1400&q=80";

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

  const [projects, setProjects] = useState<{ id: string; name: string }[]>([]);
  const [creatives, setCreatives] = useState<AdCreative[]>([]);
  const [selectedProject, setSelectedProject] = useState<string>(preselectedProject || "");
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [prompt, setPrompt] = useState(creativeSuggestions[0]);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [activeViewerIndex, setActiveViewerIndex] = useState<number | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    const [projectsRes, creativesRes] = await Promise.all([
      supabase.from("projects").select("id, name"),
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

  const filteredCreatives = useMemo(
    () => creatives.filter((creative) => creative.project_id === selectedProject),
    [creatives, selectedProject]
  );

  const averageCtr =
    filteredCreatives.length === 0
      ? 0
      : filteredCreatives.reduce((sum, creative) => sum + creative.ctr, 0) / filteredCreatives.length;

  const viewerItems = useMemo(
    () =>
      filteredCreatives.map((creative) => ({
        id: creative.id,
        title: creative.content.headline,
        subtitle: creative.content.primary_text,
        platform: creative.platform,
        media_type: creative.type,
        src: failedImages[creative.id] ? FALLBACK_MEDIA_SRC : creative.image_url || FALLBACK_MEDIA_SRC,
      })),
    [filteredCreatives, failedImages]
  );

  const activeViewerItem = activeViewerIndex !== null ? viewerItems[activeViewerIndex] : null;

  useEffect(() => {
    if (projects.length === 0) return;
    if (projects.some((project) => project.id === selectedProject)) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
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

    const index = creatives.length + 1;
    const imageUrl = generatedPreviewImages[index % generatedPreviewImages.length];

    const newCreative: Omit<AdCreative, "id" | "created_at"> = {
      project_id: selectedProjectData.id,
      type: index % 3 === 0 ? "video" : "image",
      platform: index % 3 === 0 ? "tiktok" : "meta",
      format: index % 3 === 0 ? "portrait" : "square",
      content: {
        headline: prompt.slice(0, 60),
        primary_text: `Creative variation #${index} based on: ${prompt}`,
        cta: "Shop Now",
        description: "Direct",
      },
      image_url: imageUrl,
      status: "draft",
      ctr: +(2.7 + (index % 4) * 0.45).toFixed(2),
      cvr: +(4.8 + (index % 3) * 0.55).toFixed(2),
      cpa: +(1450 + (index % 4) * 180).toFixed(2),
      spend: +(18000 + (index % 5) * 4500).toFixed(2),
      roas: +(2.8 + (index % 4) * 0.4).toFixed(2),
      impressions: 10000 + index * 500,
      clicks: 270 + index * 15,
      conversions: 13 + index * 2,
    };

    const { data, error } = await supabase
      .from("ad_creatives")
      .insert(newCreative)
      .select()
      .single();

    setGenerating(false);

    if (error) {
      toast.error("Failed to generate creative");
      return;
    }

    setCreatives((current) => [data as AdCreative, ...current]);
    toast.success("New creative generated");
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
            Elana <span className="italic">Creative Studio</span>
          </h1>
          <p className="mt-2 text-slate-500">
            Studio-image creative library with click-to-view preview for demo playback.
          </p>
        </div>

        <div className="space-y-3 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/80">
          <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">Project Context</p>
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
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <TrendingUp className="h-3.5 w-3.5 text-emerald-500" />
            Avg CTR {averageCtr.toFixed(1)}% across {filteredCreatives.length} creatives
          </div>
        </div>
      </div>

      <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-3">
        <StatPill label="Image creatives" value={String(filteredCreatives.filter((item) => item.type === "image").length)} />
        <StatPill label="Video creatives" value={String(filteredCreatives.filter((item) => item.type === "video").length)} />
        <StatPill
          label="Top ROAS"
          value={`${Math.max(...filteredCreatives.map((item) => item.roas), 0).toFixed(1)}x`}
        />
      </div>

      <div className="grid auto-rows-[310px] grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
        {generating && (
          <div className="bento-card col-span-1 flex flex-col items-center justify-center gap-3 border border-slate-100 p-6 md:col-span-2 xl:col-span-4">
            <Loader2 className="h-7 w-7 animate-spin text-pink-500" />
            <p className="text-sm font-medium text-slate-500">Generating creative variation...</p>
          </div>
        )}

        {filteredCreatives.map((creative, index) => (
          <article
            key={creative.id}
            className={`bento-card group relative overflow-hidden border border-slate-100 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/80 ${
              index === 0 ? "md:col-span-2 md:row-span-2" : ""
            }`}
          >
            <button
              onClick={() => deleteCreative(creative.id)}
              className="absolute right-3 top-3 z-20 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-rose-500 opacity-0 shadow-sm transition group-hover:opacity-100 dark:bg-slate-900/90"
            >
              <Trash2 className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setActiveViewerIndex(index)}
              className="relative mb-4 h-[62%] w-full overflow-hidden rounded-2xl border border-slate-100 bg-slate-50 text-left dark:border-slate-800 dark:bg-slate-900/60"
            >
              <Image
                src={failedImages[creative.id] ? FALLBACK_MEDIA_SRC : creative.image_url || FALLBACK_MEDIA_SRC}
                alt={creative.content.headline}
                fill
                className="object-cover"
                unoptimized
                onError={() => handleImageError(creative.id)}
              />
              <div className="pointer-events-none absolute inset-0 bg-black/0 transition group-hover:bg-black/15" />
              <div className="pointer-events-none absolute bottom-3 right-3 flex h-8 w-8 items-center justify-center rounded-full bg-white/85 text-slate-700 shadow-sm">
                <ZoomIn className="h-4 w-4" />
              </div>

              {creative.type === "video" ? (
                <>
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-black/5 via-transparent to-black/35" />
                  <div className="pointer-events-none absolute left-3 top-3 rounded-full bg-black/55 px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-white">
                    Video
                  </div>
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white/90 text-pink-600 shadow-lg">
                      <Play className="ml-0.5 h-5 w-5" />
                    </div>
                  </div>
                </>
              ) : (
                <div className="pointer-events-none absolute left-3 top-3 rounded-full bg-white/90 px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-700">
                  Image
                </div>
              )}
            </button>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-3">
                <h3 className="line-clamp-1 text-base font-bold text-slate-800 dark:text-slate-100">{creative.content.headline}</h3>
                <Badge variant="outline" className="rounded-full border-slate-200 text-[10px] uppercase tracking-wider text-slate-500">
                  {creative.platform}
                </Badge>
              </div>

              <p className="line-clamp-2 text-sm text-slate-500">{creative.content.primary_text}</p>

              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <Tag label={creative.content.cta} icon={<Sparkles className="h-3 w-3" />} />
                <Tag label={creative.content.description || "Direct"} icon={<Play className="h-3 w-3" />} />
                <Tag label={`CTR ${creative.ctr.toFixed(1)}%`} icon={<TrendingUp className="h-3 w-3" />} />
                <Tag label={`ROAS ${creative.roas.toFixed(1)}x`} icon={<ImageIcon className="h-3 w-3" />} />
              </div>
            </div>
          </article>
        ))}

        {filteredCreatives.length === 0 && !generating && (
          <div className="col-span-full flex h-64 flex-col items-center justify-center gap-3 rounded-3xl border border-dashed border-slate-200 bg-white text-slate-500 dark:border-slate-700 dark:bg-slate-900/60">
            <Film className="h-6 w-6" />
            <p className="font-medium">No creatives in this project yet.</p>
          </div>
        )}
      </div>

      {activeViewerItem && (
        <div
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

          <div className="w-full max-w-5xl" onClick={(event) => event.stopPropagation()}>
            <div className="relative aspect-[4/3] overflow-hidden rounded-3xl bg-slate-900">
              <Image
                src={activeViewerItem.src}
                alt={activeViewerItem.title}
                fill
                className="object-contain"
                unoptimized
                onError={() => handleImageError(activeViewerItem.id)}
              />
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
          </div>
        </div>
      )}

      <div className="pointer-events-none fixed bottom-8 left-[300px] right-8 z-50 flex justify-center px-2">
        <div className="pointer-events-auto w-full max-w-4xl rounded-3xl border border-slate-100 bg-white p-3 shadow-[0_16px_54px_-18px_rgba(15,23,42,0.35)] dark:border-slate-800 dark:bg-slate-900/95">
          <div className="mb-2 flex flex-wrap gap-2 px-1">
            {creativeSuggestions.map((suggestion) => (
              <button
                key={suggestion}
                onClick={() => setPrompt(suggestion)}
                className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-600 transition hover:border-pink-200 hover:bg-pink-50 hover:text-pink-600 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-300"
              >
                {suggestion}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 rounded-2xl bg-slate-50 p-2 dark:bg-slate-900/70">
            <textarea
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              placeholder="Describe your next creative concept..."
              className="min-h-[56px] flex-1 resize-none border-0 bg-transparent px-2 pt-2 text-sm font-medium text-slate-700 outline-none placeholder:text-slate-400 dark:text-slate-200"
            />
            <Button
              className="h-11 w-11 rounded-full bg-pink-500 p-0 text-white hover:bg-pink-600"
              onClick={generateCreative}
              disabled={generating}
            >
              {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowUp className="h-4 w-4" />}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatPill({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-slate-100 bg-white px-4 py-3 shadow-sm dark:border-slate-800 dark:bg-slate-900/80">
      <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-slate-800 dark:text-slate-100">{value}</p>
    </div>
  );
}

function Tag({ label, icon }: { label: string; icon: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-600 dark:bg-slate-800/70 dark:text-slate-300">
      {icon}
      {label}
    </span>
  );
}
