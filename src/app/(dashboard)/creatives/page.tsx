"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useModelPreference } from "@/lib/hooks/useModelPreference";
import {
  Sparkles,
  Loader2,
  Trash2,
  Image as ImageIcon,
  ArrowUp,
  LayoutGrid,
} from "lucide-react";
import toast from "react-hot-toast";
import type { Project, AdCreative } from "@/types";

interface GeneratedCreative {
  adCopy: Array<{
    headline: string;
    primary_text: string;
    description: string;
    cta: string;
  }>;
  creativeHtml: string;
}

export default function CreativesPage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center h-64"><Loader2 className="animate-spin text-pink-500 w-8 h-8" /></div>}>
      <CreativesContent />
    </Suspense>
  );
}

function CreativesContent() {
  const searchParams = useSearchParams();
  const preselectedProject = searchParams.get("project");

  const [projects, setProjects] = useState<Project[]>([]);
  const [creatives, setCreatives] = useState<AdCreative[]>([]);
  const [selectedProject, setSelectedProject] = useState(preselectedProject || "");
  const [generating, setGenerating] = useState(false);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();
  const { model } = useModelPreference();

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadData() {
    const [projectsRes, creativesRes] = await Promise.all([
      supabase.from("projects").select("*").order("created_at", { ascending: false }),
      supabase.from("ad_creatives").select("*").order("created_at", { ascending: false }),
    ]);
    setProjects(projectsRes.data || []);
    if (projectsRes.data && projectsRes.data.length > 0 && !preselectedProject) {
      setSelectedProject(projectsRes.data[0].id);
    }
    setCreatives(creativesRes.data || []);
    setLoading(false);
  }

  async function generateCreative() {
    if (!selectedProject) {
      toast.error("Select a project first");
      return;
    }

    const project = projects.find((p) => p.id === selectedProject);
    if (!project?.brand_data) {
      toast.error("Project has no brand data");
      return;
    }

    setGenerating(true);
    try {
      const res = await fetch("/api/ai/generate-creative", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brandData: project.brand_data,
          platform: "meta",
          format: "square",
          objective: "traffic",
          productImages: project.uploaded_images,
          model,
        }),
      });
      const data = await res.json();

      if (data.error) {
        toast.error(data.error);
        return;
      }

      toast.success("Creatives generated!");
      // Mock saving immediately for UI flow
      await saveCreative(data.adCopy[0]);
    } catch (error) {
      console.error(error);
      toast.error("Generation failed");
    } finally {
      setGenerating(false);
    }
  }

  async function saveCreative(variant: GeneratedCreative["adCopy"][0]) {
    const { data, error } = await supabase
      .from("ad_creatives")
      .insert({
        project_id: selectedProject,
        type: "image",
        platform: "meta",
        format: "square",
        content: variant,
        status: "draft",
      })
      .select()
      .single();

    if (error) {
      toast.error(error.message);
      return;
    }

    setCreatives([data, ...creatives]);
  }

  async function deleteCreative(id: string) {
    if (!confirm("Delete this creative?")) return;
    const { error } = await supabase.from("ad_creatives").delete().eq("id", id);
    if (error) {
      toast.error(error.message);
    } else {
      setCreatives(creatives.filter((c) => c.id !== id));
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[80vh]">
        <Loader2 className="animate-spin text-pink-500 w-10 h-10" />
      </div>
    );
  }

  return (
    <div className="relative min-h-[90vh] pb-32">
      {/* Top Header */}
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-2 text-sm text-slate-500 font-medium">
          <span>Home</span>
          <span>/</span>
          <span className="text-slate-900 dark:text-slate-50 flex items-center gap-1">
            <LayoutGrid className="w-4 h-4" /> Creatives
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="bg-white dark:bg-slate-900 px-3 py-1 flex items-center gap-1.5 rounded-full border-pink-100 text-pink-600">
            <Sparkles className="w-3 h-3" /> Agent
          </Badge>
        </div>
      </div>

      {/* Bento Grid layout inspired by image 2 */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 auto-rows-[280px]">
        {/* If empty, show a few placeholder bento cards generating */}
        {generating && Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="bento-card flex flex-col items-center justify-center text-slate-400 gap-4 animate-pulse">
            <Loader2 className="w-8 h-8 text-pink-400 animate-spin" />
            <span className="text-sm font-medium">generating...</span>
          </div>
        ))}

        {creatives.map((creative, index) => (
          <div
            key={creative.id}
            className={`bento-card p-6 relative group overflow-hidden flex flex-col justify-between ${index % 3 === 0 ? "md:col-span-2 md:row-span-2" : ""
              }`}
          >
            <div className="absolute top-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity z-10">
              <Button
                variant="outline"
                size="icon"
                className="w-8 h-8 rounded-full bg-white dark:bg-slate-900 text-rose-500 hover:text-rose-600 hover:bg-rose-50 shadow-sm border-none"
                onClick={() => deleteCreative(creative.id)}
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>

            <div className="bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-800/50 rounded-xl flex-1 flex flex-col items-center justify-center w-full mb-4">
              <ImageIcon className="w-12 h-12 text-slate-200" />
            </div>

            <div className="space-y-1">
              <h3 className="font-bold text-slate-800 dark:text-slate-100 text-lg leading-tight line-clamp-1">{creative.content?.headline || "Creative Variant"}</h3>
              <p className="text-sm text-slate-500 line-clamp-2">
                {creative.content?.primary_text}
              </p>
            </div>
          </div>
        ))}

        {creatives.length === 0 && !generating && (
          <div className="col-span-full flex flex-col items-center justify-center h-64 text-slate-400 space-y-4">
            <div className="w-16 h-16 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mb-2">
              <Sparkles className="w-6 h-6 text-pink-400" />
            </div>
            <p className="text-lg font-medium text-slate-600 dark:text-slate-300">No creatives yet.</p>
            <p className="text-sm">Use the prompt bar below to generate your first ad creative.</p>
          </div>
        )}
      </div>

      {/* Floating Prompt Bar (Vibiz style) */}
      <div className="fixed bottom-8 left-[300px] right-8 z-50 flex justify-center pointer-events-none">
        <div className="w-full max-w-3xl pointer-events-auto shadow-[0_12px_48px_rgba(0,0,0,0.08)] bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-3xl p-3 flex flex-col gap-3">

          <div className="flex items-center gap-2 overflow-x-auto pb-1 px-1 scrollbar-hide">
            {["Unleash Innovation", "Seamless Connection", "Create Your Future", "Power in Simplicity"].map((tag) => (
              <span key={tag} className="whitespace-nowrap px-4 py-1.5 bg-slate-50 dark:bg-slate-900/50 hover:bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-semibold rounded-full cursor-pointer transition-colors border border-slate-100 dark:border-slate-800">
                {tag}
              </span>
            ))}
          </div>

          <div className="flex items-start gap-2 bg-slate-50 dark:bg-slate-900/50 rounded-2xl p-2 focus-within:ring-2 focus-within:ring-pink-100 transition-shadow">
            <textarea
              placeholder="Describe your creative idea..."
              className="flex-1 bg-transparent border-none outline-none resize-none pt-2 pl-3 text-sm min-h-[50px] text-slate-700 dark:text-slate-200 placeholder:text-slate-400 font-medium"
            />
            {/* The controls below the textarea inside the same box */}
          </div>

          <div className="flex items-center justify-between px-2">
            <div className="flex items-center gap-3">
              <button className="flex items-center gap-1 text-slate-400 hover:text-slate-600 dark:text-slate-300 text-xs font-semibold px-2 py-1 transition-colors">
                <ImageIcon className="w-3.5 h-3.5" /> Images
              </button>
              <button className="flex items-center gap-1 text-slate-400 hover:text-slate-600 dark:text-slate-300 text-xs font-semibold px-2 py-1 transition-colors">
                1x
              </button>
              <button className="flex items-center gap-1 text-slate-400 hover:text-slate-600 dark:text-slate-300 text-xs font-semibold px-2 py-1 transition-colors">
                Auto
              </button>
            </div>

            <Button
              className="rounded-full w-10 h-10 bg-pink-200 hover:bg-pink-400 text-pink-700 hover:text-white transition-colors p-0 flex items-center justify-center shrink-0 shadow-sm"
              onClick={generateCreative}
              disabled={generating}
            >
              {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowUp className="w-4 h-4" />}
            </Button>
          </div>
        </div>
      </div>

    </div>
  );
}
