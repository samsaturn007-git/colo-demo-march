"use client";

import { useState, useRef, useCallback, useMemo } from "react";
import { toBlob } from "html-to-image";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { LogoPreview } from "./logo-preview";
import { LogoEditor } from "./logo-editor";
import {
  Sparkles, Loader2, Download, RotateCcw, Palette,
  ChevronLeft, ChevronRight, Save, Wand2,
} from "lucide-react";
import toast from "react-hot-toast";
import { createClient } from "@/lib/supabase/client";
import type { Project, LogoTemplate } from "@/types";

interface LogoMakerProps {
  project: Project;
  onLogoSaved: (logoUrl: string) => void;
}

const GOOGLE_FONTS_BASE = "https://fonts.googleapis.com/css2?";
const LOGO_EXPORT_SCALE = 3;

function getFontUrl(fontFamily: string) {
  const encoded = fontFamily.replace(/\s+/g, "+");
  return `${GOOGLE_FONTS_BASE}family=${encoded}:wght@400;500;600;700;800;900&display=swap`;
}

function describeError(error: unknown) {
  if (error instanceof Error) return `${error.name}: ${error.message}`;
  if (typeof error === "string") return error;
  if (error && typeof error === "object") {
    try {
      return JSON.stringify(error);
    } catch {
      return Object.prototype.toString.call(error);
    }
  }
  return String(error);
}

export function LogoMaker({ project, onLogoSaved }: LogoMakerProps) {
  const [templates, setTemplates] = useState<LogoTemplate[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [activeTemplate, setActiveTemplate] = useState<LogoTemplate | null>(null);
  const logoRef = useRef<HTMLDivElement>(null);
  const loadedFontsRef = useRef(new Set<string>());
  const pendingFontsRef = useRef(new Map<string, Promise<void>>());
  const supabase = useMemo(() => createClient(), []);

  const loadFont = useCallback((fontFamily: string) => {
    if (!fontFamily || loadedFontsRef.current.has(fontFamily)) return Promise.resolve();

    const pendingLoad = pendingFontsRef.current.get(fontFamily);
    if (pendingLoad) return pendingLoad;

    const fontLoad = (async () => {
      const response = await fetch(getFontUrl(fontFamily), { cache: "force-cache" });
      if (!response.ok) {
        throw new Error(`Failed to load font CSS for ${fontFamily}`);
      }

      const fontCss = await response.text();
      const style = document.createElement("style");
      style.dataset.logoFont = fontFamily;
      style.textContent = fontCss;
      document.head.appendChild(style);

      loadedFontsRef.current.add(fontFamily);

      if (document.fonts) {
        await Promise.allSettled([
          document.fonts.load(`400 16px "${fontFamily}"`),
          document.fonts.load(`700 16px "${fontFamily}"`),
        ]);
      }
    })()
      .catch((error) => {
        console.error(`Font preload error for ${fontFamily}:`, describeError(error));
      })
      .finally(() => {
        pendingFontsRef.current.delete(fontFamily);
      });

    pendingFontsRef.current.set(fontFamily, fontLoad);
    return fontLoad;
  }, []);

  const activeFontFamily = activeTemplate?.fontFamily;

  const exportLogoBlob = useCallback(async () => {
    if (!logoRef.current) {
      throw new Error("Logo preview is not ready yet");
    }

    if (activeFontFamily) {
      await loadFont(activeFontFamily);
      if (document.fonts) {
        await document.fonts.ready;
      }
    }

    const baseOptions = {
      pixelRatio: LOGO_EXPORT_SCALE,
      backgroundColor: undefined,
      cacheBust: true,
    };

    // Try with font embedding first
    try {
      const blob = await toBlob(logoRef.current, {
        ...baseOptions,
        preferredFontFormat: "woff2" as const,
      });
      if (blob) return blob;
    } catch (error) {
      console.warn("Logo export with fonts failed, trying without:", describeError(error));
    }

    // Fallback: skip fonts entirely to avoid cross-origin issues
    try {
      const blob = await toBlob(logoRef.current, {
        ...baseOptions,
        skipFonts: true,
      });
      if (blob) return blob;
    } catch (error) {
      console.warn("Logo export skipFonts failed, trying minimal:", describeError(error));
    }

    // Last resort: minimal options with filter to skip external stylesheets
    const blob = await toBlob(logoRef.current, {
      pixelRatio: LOGO_EXPORT_SCALE,
      skipFonts: true,
      filter: (node: HTMLElement) => {
        if (node.tagName === "LINK" && (node as HTMLLinkElement).rel === "stylesheet") return false;
        if (node.tagName === "STYLE" && (node as HTMLStyleElement).dataset?.logoFont) return false;
        return true;
      },
    });
    if (!blob) throw new Error("Logo export returned an empty image after all attempts");
    return blob;
  }, [activeFontFamily, loadFont]);

  async function generateTemplates() {
    setGenerating(true);
    try {
      const res = await fetch("/api/ai/generate-logos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brandData: project.brand_data,
          projectName: project.name,
        }),
      });

      if (!res.ok) throw new Error("Failed to generate logos");

      const { templates: newTemplates } = await res.json();
      setTemplates(newTemplates);
      setSelectedIndex(0);
      setActiveTemplate(newTemplates[0]);

      // Preload all fonts
      const fonts = new Set<string>(newTemplates.map((t: LogoTemplate) => t.fontFamily));
      void Promise.all(Array.from(fonts, (font) => loadFont(font)));

      toast.success("8 logo templates generated!");
    } catch {
      toast.error("Failed to generate logo templates");
    } finally {
      setGenerating(false);
    }
  }

  function selectTemplate(index: number) {
    setSelectedIndex(index);
    setActiveTemplate({ ...templates[index] });
  }

  function updateTemplate(updates: Partial<LogoTemplate>) {
    if (!activeTemplate) return;
    const updated = { ...activeTemplate, ...updates };
    setActiveTemplate(updated);

    // Load font if changed
    if (updates.fontFamily) void loadFont(updates.fontFamily);
  }

  function resetToOriginal() {
    if (templates[selectedIndex]) {
      setActiveTemplate({ ...templates[selectedIndex] });
      toast.success("Reset to original template");
    }
  }

  async function downloadLogo() {
    try {
      const blob = await exportLogoBlob();
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.download = `${project.name.replace(/\s+/g, "-").toLowerCase()}-logo.png`;
      link.href = objectUrl;
      link.click();
      URL.revokeObjectURL(objectUrl);
      toast.success("Logo downloaded!");
    } catch (error) {
      const msg = describeError(error);
      console.error("Download logo error:", msg);
      toast.error(`Failed to export logo: ${msg.slice(0, 80)}`);
    }
  }

  async function saveAsProjectLogo() {
    setSaving(true);
    try {
      const blob = await exportLogoBlob();

      // Upload to Supabase Storage
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const filename = `${user.id}/${Date.now()}-logo.png`;
      const { error: uploadError } = await supabase.storage
        .from("project-images")
        .upload(filename, blob, { contentType: "image/png", upsert: true });

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage
        .from("project-images")
        .getPublicUrl(filename);

      const logoUrl = urlData.publicUrl;

      // Update project record — store logo_url inside brand_data JSONB
      const updatedBrandData = { ...(project.brand_data || {}), logo_url: logoUrl };
      const { error: updateError } = await supabase
        .from("projects")
        .update({ brand_data: updatedBrandData })
        .eq("id", project.id);

      if (updateError) throw updateError;

      onLogoSaved(logoUrl);
      toast.success("Logo saved as project logo!");
    } catch (err) {
      const msg = describeError(err);
      console.error("Save logo error:", msg);
      toast.error(`Failed to save logo: ${msg.slice(0, 80)}`);
    } finally {
      setSaving(false);
    }
  }

  // No templates yet — show generate CTA
  if (templates.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <div className="w-20 h-20 rounded-2xl bg-gradient-to-tr from-pink-50 to-violet-50 dark:from-pink-500/10 dark:to-violet-500/10 border border-pink-200/30 dark:border-pink-500/20 flex items-center justify-center mb-6 shadow-sm">
          <Wand2 className="w-9 h-9 text-pink-400" />
        </div>
        <h3 className="text-2xl font-semibold text-slate-800 dark:text-slate-100 font-[family-name:var(--font-playfair)] italic mb-3">
          AI Logo Maker
        </h3>
        <p className="text-slate-500 max-w-md mb-8 leading-relaxed">
          Generate logo templates tailored to your brand&apos;s colors, style, and personality.
          Pick a template, customize it, and set it as your project logo.
        </p>
        <motion.div whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.96 }}>
          <Button
            onClick={generateTemplates}
            disabled={generating}
            className="rounded-xl bg-gradient-to-r from-pink-500 to-violet-500 hover:from-pink-600 hover:to-violet-600 text-white shadow-lg shadow-pink-500/25 font-semibold px-8 h-12 transition-all border-0"
          >
            {generating ? (
              <>
                <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                Generating templates...
              </>
            ) : (
              <>
                <Sparkles className="w-5 h-5 mr-2" />
                Generate Logo Templates
              </>
            )}
          </Button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Template Gallery */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-slate-500 font-semibold">Templates</p>
            <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-100">
              Choose a starting point
            </h3>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={generateTemplates}
            disabled={generating}
            className="rounded-xl text-xs"
          >
            {generating ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 mr-1.5" />}
            Regenerate
          </Button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {templates.map((t, i) => (
            <motion.button
              key={t.id}
              onClick={() => selectTemplate(i)}
              className={`rounded-2xl border-2 p-3 transition-all text-left ${
                selectedIndex === i
                  ? "border-pink-400 dark:border-pink-500 bg-pink-50/50 dark:bg-pink-500/5 shadow-md shadow-pink-200/40 dark:shadow-pink-500/10"
                  : "border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900/60 hover:border-pink-200 dark:hover:border-pink-500/30"
              }`}
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.98 }}
            >
              <div className="min-h-[80px] flex items-center justify-center mb-2 rounded-xl bg-[repeating-conic-gradient(#f1f5f9_0%_25%,#fff_0%_50%)] dark:bg-[repeating-conic-gradient(#1e293b_0%_25%,#0f172a_0%_50%)] bg-[length:12px_12px] overflow-hidden">
                <LogoPreview template={t} projectName={project.name} scale={0.45} />
              </div>
              <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 line-clamp-1">{t.name}</p>
              <p className="text-[10px] text-slate-400 capitalize">{t.layout}</p>
            </motion.button>
          ))}
        </div>
      </div>

      {/* Editor + Live Preview */}
      {activeTemplate && (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          {/* Preview Panel */}
          <div className="lg:col-span-3">
            <div className="rounded-3xl border border-slate-100 dark:border-slate-800/80 bg-white dark:bg-slate-900/80 p-6 shadow-[0_10px_40px_-20px_rgba(0,0,0,0.08)]">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Palette className="w-4 h-4 text-pink-500" />
                  <h3 className="font-semibold text-slate-800 dark:text-slate-100">Live Preview</h3>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="ghost" size="sm" onClick={resetToOriginal} className="text-xs rounded-lg">
                    <RotateCcw className="w-3 h-3 mr-1" /> Reset
                  </Button>
                  <Badge className="bg-slate-100 dark:bg-slate-800 text-slate-500 border-none shadow-none text-[10px]">
                    {activeTemplate.layout}
                  </Badge>
                </div>
              </div>

              {/* Checkerboard background for transparency */}
              <div className="rounded-2xl min-h-[260px] flex items-center justify-center bg-[repeating-conic-gradient(#f1f5f9_0%_25%,#fff_0%_50%)] dark:bg-[repeating-conic-gradient(#1e293b_0%_25%,#0f172a_0%_50%)] bg-[length:16px_16px] border border-slate-100 dark:border-slate-800 p-8">
                <LogoPreview
                  ref={logoRef}
                  template={activeTemplate}
                  projectName={project.name}
                  scale={1}
                />
              </div>

              {/* Actions */}
              <div className="flex items-center gap-3 mt-5">
                <Button
                  onClick={saveAsProjectLogo}
                  disabled={saving}
                  className="flex-1 rounded-xl bg-gradient-to-r from-pink-500 to-pink-600 hover:from-pink-600 hover:to-pink-700 text-white shadow-lg shadow-pink-500/25 font-semibold h-11 transition-all border-0"
                >
                  {saving ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4 mr-2" />
                      Set as Project Logo
                    </>
                  )}
                </Button>
                <Button
                  variant="outline"
                  onClick={downloadLogo}
                  className="rounded-xl h-11 px-5"
                >
                  <Download className="w-4 h-4 mr-2" />
                  Download PNG
                </Button>
              </div>

              {/* Template navigation */}
              <div className="flex items-center justify-center gap-3 mt-4">
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={selectedIndex === 0}
                  onClick={() => selectTemplate(selectedIndex - 1)}
                  className="rounded-lg"
                >
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <span className="text-xs text-slate-400 tabular-nums">
                  {selectedIndex + 1} / {templates.length}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={selectedIndex === templates.length - 1}
                  onClick={() => selectTemplate(selectedIndex + 1)}
                  className="rounded-lg"
                >
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </div>

          {/* Editor Panel */}
          <div className="lg:col-span-2">
            <div className="rounded-3xl border border-slate-100 dark:border-slate-800/80 bg-white dark:bg-slate-900/80 p-5 shadow-[0_10px_40px_-20px_rgba(0,0,0,0.08)]">
              <div className="flex items-center gap-2 mb-5">
                <div className="w-8 h-8 rounded-xl bg-pink-50 dark:bg-pink-500/10 flex items-center justify-center">
                  <Sparkles className="w-4 h-4 text-pink-500" />
                </div>
                <div>
                  <h3 className="font-semibold text-slate-800 dark:text-slate-100 text-sm">Customize</h3>
                  <p className="text-[11px] text-slate-400">Fine-tune your logo</p>
                </div>
              </div>
              <LogoEditor template={activeTemplate} onChange={updateTemplate} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
