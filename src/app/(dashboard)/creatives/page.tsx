"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useModelPreference } from "@/lib/hooks/useModelPreference";
import {
  Sparkles,
  Loader2,
  Trash2,
  Image as ImageIcon,
  ArrowUp,
  LayoutGrid,
  Pencil,
  Check,
  Copy,
  Eye,
  Download,
} from "lucide-react";
import toast from "react-hot-toast";
import { toPng } from "html-to-image";
import type { Project, AdCreative } from "@/types";

type Platform = "meta" | "tiktok" | "linkedin" | "x";
type Format = "square" | "portrait" | "landscape" | "story";

const PLATFORM_LABELS: Record<Platform, string> = {
  meta: "Meta",
  tiktok: "TikTok",
  linkedin: "LinkedIn",
  x: "X",
};

const FORMAT_LABELS: Record<Format, string> = {
  square: "1:1",
  portrait: "4:5",
  landscape: "16:9",
  story: "9:16",
};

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
  const [prompt, setPrompt] = useState("");
  const [platform, setPlatform] = useState<Platform>("meta");
  const [format, setFormat] = useState<Format>("square");
  const [quantity, setQuantity] = useState(1);

  // Edit & preview state
  const [editingCreative, setEditingCreative] = useState<AdCreative | null>(null);
  const [editHeadline, setEditHeadline] = useState("");
  const [editPrimaryText, setEditPrimaryText] = useState("");
  const [editCta, setEditCta] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [previewCreative, setPreviewCreative] = useState<AdCreative | null>(null);

  // Filter
  const [filterPlatform, setFilterPlatform] = useState<Platform | "all">("all");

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
          platform,
          format,
          objective: "traffic",
          productImages: project.uploaded_images,
          customPrompt: prompt || undefined,
          model,
        }),
      });
      const data = await res.json();

      if (data.error) {
        toast.error(data.error);
        return;
      }

      toast.success("Creatives generated!");

      const variants = data.adCopy || [];
      const creativeHtml = data.creativeHtml || "";
      const count = Math.min(quantity, variants.length || 1);

      for (let i = 0; i < count; i++) {
        const variant = variants[i] || variants[0];
        if (variant) {
          await saveCreative(variant, creativeHtml, platform, format);
        }
      }
    } catch (error) {
      console.error(error);
      toast.error("Generation failed");
    } finally {
      setGenerating(false);
    }
  }

  async function saveCreative(
    variant: { headline: string; primary_text: string; description: string; cta: string },
    creativeHtml: string,
    plat: Platform,
    fmt: Format,
  ) {
    const { data, error } = await supabase
      .from("ad_creatives")
      .insert({
        project_id: selectedProject,
        type: "image",
        platform: plat,
        format: fmt,
        content: variant,
        creative_html: creativeHtml,
        status: "draft",
      })
      .select()
      .single();

    if (error) {
      toast.error(error.message);
      return;
    }

    setCreatives((prev) => [data, ...prev]);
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

  async function approveCreative(id: string) {
    const { error } = await supabase
      .from("ad_creatives")
      .update({ status: "approved" })
      .eq("id", id);

    if (error) {
      toast.error(error.message);
    } else {
      setCreatives(creatives.map((c) => (c.id === id ? { ...c, status: "approved" } : c)));
      toast.success("Creative approved!");
    }
  }

  function startEditing(creative: AdCreative) {
    setEditingCreative(creative);
    setEditHeadline(creative.content?.headline || "");
    setEditPrimaryText(creative.content?.primary_text || "");
    setEditCta(creative.content?.cta || "");
    setEditDescription(creative.content?.description || "");
  }

  async function saveEdit() {
    if (!editingCreative) return;

    const updatedContent = {
      headline: editHeadline,
      primary_text: editPrimaryText,
      cta: editCta,
      description: editDescription,
    };

    const { error } = await supabase
      .from("ad_creatives")
      .update({ content: updatedContent })
      .eq("id", editingCreative.id);

    if (error) {
      toast.error(error.message);
    } else {
      setCreatives(
        creatives.map((c) =>
          c.id === editingCreative.id ? { ...c, content: updatedContent } : c
        )
      );
      setEditingCreative(null);
      toast.success("Creative updated!");
    }
  }

  async function exportCreativeAsImage(creative: AdCreative) {
    const el = document.getElementById(`creative-preview-${creative.id}`);
    if (!el) {
      toast.error("Preview not available");
      return;
    }
    try {
      const dataUrl = await toPng(el);
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = `creative-${creative.content?.headline?.slice(0, 20) || "ad"}.png`;
      a.click();
      toast.success("Exported as image!");
    } catch {
      toast.error("Export failed");
    }
  }

  function copyCreativeText(creative: AdCreative) {
    const text = `Headline: ${creative.content?.headline}\nPrimary Text: ${creative.content?.primary_text}\nCTA: ${creative.content?.cta}\nDescription: ${creative.content?.description || ""}`;
    navigator.clipboard.writeText(text);
    toast.success("Copied to clipboard!");
  }

  const filteredCreatives =
    filterPlatform === "all"
      ? creatives
      : creatives.filter((c) => c.platform === filterPlatform);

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
          <Select value={filterPlatform} onValueChange={(v) => setFilterPlatform(v as Platform | "all")}>
            <SelectTrigger className="w-[130px] h-8 text-xs">
              <SelectValue placeholder="All Platforms" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Platforms</SelectItem>
              <SelectItem value="meta">Meta</SelectItem>
              <SelectItem value="tiktok">TikTok</SelectItem>
              <SelectItem value="linkedin">LinkedIn</SelectItem>
              <SelectItem value="x">X</SelectItem>
            </SelectContent>
          </Select>
          <Badge variant="outline" className="bg-white dark:bg-slate-900 px-3 py-1 flex items-center gap-1.5 rounded-full border-pink-100 text-pink-600">
            <Sparkles className="w-3 h-3" /> Agent
          </Badge>
        </div>
      </div>

      {/* Bento Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 auto-rows-[280px]">
        {generating && Array.from({ length: quantity }).map((_, i) => (
          <div key={i} className="bento-card flex flex-col items-center justify-center text-slate-400 gap-4 animate-pulse">
            <Loader2 className="w-8 h-8 text-pink-400 animate-spin" />
            <span className="text-sm font-medium">generating...</span>
          </div>
        ))}

        {filteredCreatives.map((creative, index) => (
          <div
            key={creative.id}
            className={`bento-card p-6 relative group overflow-hidden flex flex-col justify-between ${index % 3 === 0 ? "md:col-span-2 md:row-span-2" : ""}`}
          >
            <div className="absolute top-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity z-10 flex gap-1">
              <Button variant="outline" size="icon" className="w-8 h-8 rounded-full bg-white dark:bg-slate-900 shadow-sm border-none" onClick={() => copyCreativeText(creative)}>
                <Copy className="w-3.5 h-3.5 text-slate-500" />
              </Button>
              <Button variant="outline" size="icon" className="w-8 h-8 rounded-full bg-white dark:bg-slate-900 shadow-sm border-none" onClick={() => startEditing(creative)}>
                <Pencil className="w-3.5 h-3.5 text-slate-500" />
              </Button>
              {creative.creative_html && (
                <Button variant="outline" size="icon" className="w-8 h-8 rounded-full bg-white dark:bg-slate-900 shadow-sm border-none" onClick={() => setPreviewCreative(creative)}>
                  <Eye className="w-3.5 h-3.5 text-slate-500" />
                </Button>
              )}
              {creative.status === "draft" && (
                <Button variant="outline" size="icon" className="w-8 h-8 rounded-full bg-white dark:bg-slate-900 shadow-sm border-none" onClick={() => approveCreative(creative.id)}>
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                </Button>
              )}
              <Button variant="outline" size="icon" className="w-8 h-8 rounded-full bg-white dark:bg-slate-900 text-rose-500 hover:text-rose-600 hover:bg-rose-50 shadow-sm border-none" onClick={() => deleteCreative(creative.id)}>
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>

            {/* Creative visual preview */}
            <div
              id={`creative-preview-${creative.id}`}
              className="bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-800/50 rounded-xl flex-1 flex flex-col items-center justify-center w-full mb-4 overflow-hidden relative"
            >
              {creative.creative_html ? (
                <div
                  className="w-full h-full"
                  dangerouslySetInnerHTML={{ __html: creative.creative_html }}
                />
              ) : (
                <ImageIcon className="w-12 h-12 text-slate-200" />
              )}
            </div>

            <div className="space-y-1">
              <div className="flex items-center gap-2 mb-1">
                <Badge variant="outline" className="text-[10px] px-1.5 py-0">{PLATFORM_LABELS[creative.platform]}</Badge>
                <Badge variant="outline" className="text-[10px] px-1.5 py-0">{FORMAT_LABELS[creative.format]}</Badge>
                <Badge variant={creative.status === "approved" ? "default" : "secondary"} className="text-[10px] px-1.5 py-0">
                  {creative.status}
                </Badge>
              </div>
              <h3 className="font-bold text-slate-800 dark:text-slate-100 text-lg leading-tight line-clamp-1">
                {creative.content?.headline || "Creative Variant"}
              </h3>
              <p className="text-sm text-slate-500 line-clamp-2">
                {creative.content?.primary_text}
              </p>
            </div>
          </div>
        ))}

        {filteredCreatives.length === 0 && !generating && (
          <div className="col-span-full flex flex-col items-center justify-center h-64 text-slate-400 space-y-4">
            <div className="w-16 h-16 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mb-2">
              <Sparkles className="w-6 h-6 text-pink-400" />
            </div>
            <p className="text-lg font-medium text-slate-600 dark:text-slate-300">No creatives yet.</p>
            <p className="text-sm">Use the prompt bar below to generate your first ad creative.</p>
          </div>
        )}
      </div>

      {/* Floating Prompt Bar */}
      <div className="fixed bottom-8 left-[300px] right-8 z-50 flex justify-center pointer-events-none">
        <div className="w-full max-w-3xl pointer-events-auto shadow-[0_12px_48px_rgba(0,0,0,0.08)] bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-3xl p-3 flex flex-col gap-3">

          <div className="flex items-center gap-2 overflow-x-auto pb-1 px-1 scrollbar-hide">
            {["Unleash Innovation", "Seamless Connection", "Create Your Future", "Power in Simplicity"].map((tag) => (
              <span key={tag} onClick={() => setPrompt(tag)} className="whitespace-nowrap px-4 py-1.5 bg-slate-50 dark:bg-slate-900/50 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-semibold rounded-full cursor-pointer transition-colors border border-slate-100 dark:border-slate-800">
                {tag}
              </span>
            ))}
          </div>

          <div className="flex items-start gap-2 bg-slate-50 dark:bg-slate-900/50 rounded-2xl p-2 focus-within:ring-2 focus-within:ring-pink-100 transition-shadow">
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Describe your creative idea..."
              className="flex-1 bg-transparent border-none outline-none resize-none pt-2 pl-3 text-sm min-h-[50px] text-slate-700 dark:text-slate-200 placeholder:text-slate-400 font-medium"
            />
          </div>

          <div className="flex items-center justify-between px-2">
            <div className="flex items-center gap-3">
              <Select value={selectedProject} onValueChange={setSelectedProject}>
                <SelectTrigger className="w-[140px] h-7 text-xs border-slate-200">
                  <SelectValue placeholder="Project" />
                </SelectTrigger>
                <SelectContent>
                  {projects.map((p) => (
                    <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={platform} onValueChange={(v) => setPlatform(v as Platform)}>
                <SelectTrigger className="w-[100px] h-7 text-xs border-slate-200">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="meta">Meta</SelectItem>
                  <SelectItem value="tiktok">TikTok</SelectItem>
                  <SelectItem value="linkedin">LinkedIn</SelectItem>
                  <SelectItem value="x">X</SelectItem>
                </SelectContent>
              </Select>

              <Select value={format} onValueChange={(v) => setFormat(v as Format)}>
                <SelectTrigger className="w-[80px] h-7 text-xs border-slate-200">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="square">1:1</SelectItem>
                  <SelectItem value="portrait">4:5</SelectItem>
                  <SelectItem value="landscape">16:9</SelectItem>
                  <SelectItem value="story">9:16</SelectItem>
                </SelectContent>
              </Select>

              <Select value={String(quantity)} onValueChange={(v) => setQuantity(Number(v))}>
                <SelectTrigger className="w-[60px] h-7 text-xs border-slate-200">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">1x</SelectItem>
                  <SelectItem value="2">2x</SelectItem>
                  <SelectItem value="3">3x</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Button
              className="rounded-full w-10 h-10 bg-pink-200 hover:bg-pink-400 text-pink-700 hover:text-white transition-colors p-0 flex items-center justify-center shrink-0 shadow-sm"
              onClick={generateCreative}
              disabled={generating || !selectedProject}
            >
              {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowUp className="w-4 h-4" />}
            </Button>
          </div>
        </div>
      </div>

      {/* Edit Dialog */}
      <Dialog open={!!editingCreative} onOpenChange={() => setEditingCreative(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit Creative</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Headline</label>
              <Input value={editHeadline} onChange={(e) => setEditHeadline(e.target.value)} />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Primary Text</label>
              <textarea
                value={editPrimaryText}
                onChange={(e) => setEditPrimaryText(e.target.value)}
                className="w-full border rounded-md p-2 text-sm min-h-[80px] bg-background"
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Description</label>
              <Input value={editDescription} onChange={(e) => setEditDescription(e.target.value)} />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">CTA</label>
              <Input value={editCta} onChange={(e) => setEditCta(e.target.value)} />
            </div>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => setEditingCreative(null)}>Cancel</Button>
              <Button onClick={saveEdit} className="bg-indigo-600 hover:bg-indigo-700">Save Changes</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Preview Dialog */}
      <Dialog open={!!previewCreative} onOpenChange={() => setPreviewCreative(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between">
              <span>Creative Preview</span>
              {previewCreative && (
                <Button variant="outline" size="sm" onClick={() => exportCreativeAsImage(previewCreative)}>
                  <Download className="w-3 h-3 mr-1" /> Export PNG
                </Button>
              )}
            </DialogTitle>
          </DialogHeader>
          {previewCreative?.creative_html && (
            <div className="border rounded-lg overflow-hidden bg-white">
              <div
                id={`preview-export-${previewCreative.id}`}
                dangerouslySetInnerHTML={{ __html: previewCreative.creative_html }}
              />
            </div>
          )}
          {previewCreative && (
            <div className="mt-4 space-y-2 text-sm">
              <p><strong>Headline:</strong> {previewCreative.content?.headline}</p>
              <p><strong>Primary Text:</strong> {previewCreative.content?.primary_text}</p>
              <p><strong>CTA:</strong> {previewCreative.content?.cta}</p>
              {previewCreative.content?.description && (
                <p><strong>Description:</strong> {previewCreative.content?.description}</p>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
