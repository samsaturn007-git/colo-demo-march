"use client";

import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { motion, AnimatePresence, Variants } from "framer-motion";
import {
  Plus,
  FolderOpen,
  ArrowRight,
  Trash2,
  LayoutGrid,
  List,
  Search,
  SlidersHorizontal,
  Calendar,
  ChevronRight,
  X,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import toast from "react-hot-toast";
import type { Project } from "@/types";

type ViewMode = "grid" | "list";
type SortMode = "newest" | "oldest" | "name";
type LogoStyle = "wordmark" | "monogram" | "seal" | "script";

interface BrandKitSelection {
  colorIndex: number;
  logoStyle: LogoStyle;
}

const BRAND_KIT_STORAGE_KEY = "equator.projects.brand-kit.v1";

const LOGO_STYLE_OPTIONS: Array<{ value: LogoStyle; label: string }> = [
  { value: "wordmark", label: "Wordmark" },
  { value: "monogram", label: "Monogram" },
  { value: "seal", label: "Seal" },
  { value: "script", label: "Script" },
];

const FALLBACK_PALETTE = ["#DB4F8A", "#FCE7EF", "#F8BBD0", "#1F2937"];

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.06, delayChildren: 0.05 },
  },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 300, damping: 24 } },
};

function normalizeHex(color: string) {
  const trimmed = color.trim();
  return /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed : "#DB4F8A";
}

function hexToRgba(hex: string, alpha: number) {
  const safe = normalizeHex(hex);
  const r = Number.parseInt(safe.slice(1, 3), 16);
  const g = Number.parseInt(safe.slice(3, 5), 16);
  const b = Number.parseInt(safe.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function projectPalette(project: Project) {
  const colors = project.brand_data?.colors?.filter(Boolean) || [];
  if (colors.length === 0) return FALLBACK_PALETTE;
  return colors.map(normalizeHex);
}

function logoWord(projectName: string) {
  const [first] = projectName.trim().split(/\s+/);
  if (!first) return "Brand";
  return `${first.slice(0, 1).toUpperCase()}${first.slice(1).toLowerCase()}`;
}

function logoMonogram(projectName: string) {
  const parts = projectName
    .split(/\s+/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length === 0) return "BR";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

// ─── Skeleton ────────────────────────────────────────────────
function SkeletonPulse({ className }: { className?: string }) {
  return <div className={`animate-pulse rounded-xl bg-slate-200/70 dark:bg-slate-800/70 ${className || ""}`} />;
}

function ProjectsSkeleton() {
  return (
    <div className="relative min-h-[90vh] pb-32">
      <SkeletonPulse className="w-40 h-4 mb-8" />
      <div className="flex justify-between mb-12">
        <div>
          <SkeletonPulse className="w-72 h-12 mb-3" />
          <SkeletonPulse className="w-56 h-5" />
        </div>
        <SkeletonPulse className="w-40 h-11 rounded-full" />
      </div>
      <div className="flex gap-3 mb-8">
        <SkeletonPulse className="flex-1 h-12 rounded-2xl" />
        <SkeletonPulse className="w-24 h-12 rounded-2xl" />
      </div>
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {[...Array(6)].map((_, i) => (
          <SkeletonPulse key={i} className="h-56 rounded-3xl" />
        ))}
      </div>
    </div>
  );
}

function BrandKitLogo({
  projectName,
  color,
  style,
}: {
  projectName: string;
  color: string;
  style: LogoStyle;
}) {
  const mono = logoMonogram(projectName);
  const word = logoWord(projectName);
  const accent = normalizeHex(color);

  if (style === "monogram") {
    return (
      <div
        className="h-14 w-14 rounded-2xl border border-white/70 flex items-center justify-center font-black text-lg tracking-wide shadow-md"
        style={{ backgroundColor: hexToRgba(accent, 0.16), color: accent }}
      >
        {mono}
      </div>
    );
  }

  if (style === "seal") {
    return (
      <div
        className="h-14 w-14 rounded-full border-2 border-dashed flex items-center justify-center text-[11px] font-bold tracking-[0.22em] shadow-md"
        style={{ borderColor: accent, color: accent, backgroundColor: hexToRgba(accent, 0.08) }}
      >
        {mono}
      </div>
    );
  }

  if (style === "script") {
    return (
      <div className="leading-none text-[28px] italic font-[family-name:var(--font-playfair)]" style={{ color: accent }}>
        {word}
      </div>
    );
  }

  return (
    <div className="text-[21px] font-semibold tracking-tight" style={{ color: accent }}>
      {word}
    </div>
  );
}

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<ViewMode>("grid");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortMode, setSortMode] = useState<SortMode>("newest");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [brandKitSelections, setBrandKitSelections] = useState<Record<string, BrandKitSelection>>(() => {
    if (typeof window === "undefined") return {};
    try {
      const stored = window.localStorage.getItem(BRAND_KIT_STORAGE_KEY);
      if (!stored) return {};
      const parsed = JSON.parse(stored) as Record<string, BrandKitSelection>;
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  });
  const supabase = useMemo(() => createClient(), []);

  useEffect(() => {
    loadProjects();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadProjects() {
    const { data, error } = await supabase
      .from("projects")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      toast.error(error.message);
    } else {
      setProjects(data || []);
    }
    setLoading(false);
  }

  async function deleteProject(id: string) {
    if (!confirm("Are you sure you want to delete this project and all its data? This action cannot be undone.")) return;

    setDeletingId(id);
    const { error } = await supabase.from("projects").delete().eq("id", id);
    if (error) {
      toast.error(error.message);
    } else {
      setProjects(projects.filter((p) => p.id !== id));
      toast.success("Project deleted successfully");
    }
    setDeletingId(null);
  }

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(BRAND_KIT_STORAGE_KEY, JSON.stringify(brandKitSelections));
  }, [brandKitSelections]);

  function selectionFor(project: Project): BrandKitSelection {
    const palette = projectPalette(project);
    const saved = brandKitSelections[project.id];
    return {
      colorIndex: Math.min(saved?.colorIndex ?? 0, palette.length - 1),
      logoStyle: saved?.logoStyle ?? "wordmark",
    };
  }

  function selectBrandColor(projectId: string, colorIndex: number) {
    setBrandKitSelections((current) => ({
      ...current,
      [projectId]: {
        colorIndex,
        logoStyle: current[projectId]?.logoStyle || "wordmark",
      },
    }));
  }

  function selectLogoStyle(projectId: string, logoStyle: LogoStyle) {
    setBrandKitSelections((current) => ({
      ...current,
      [projectId]: {
        colorIndex: current[projectId]?.colorIndex ?? 0,
        logoStyle,
      },
    }));
  }

  const filteredProjects = useMemo(() => {
    let result = [...projects];

    // Search filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.brand_data?.industry?.toLowerCase().includes(q) ||
          p.brand_data?.tone?.toLowerCase().includes(q) ||
          p.brand_data?.mood?.toLowerCase().includes(q)
      );
    }

    // Sort
    switch (sortMode) {
      case "oldest":
        result.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
        break;
      case "name":
        result.sort((a, b) => a.name.localeCompare(b.name));
        break;
      default: // newest
        result.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    }

    return result;
  }, [projects, searchQuery, sortMode]);

  if (loading) {
    return <ProjectsSkeleton />;
  }

  return (
    <motion.div
      className="relative min-h-[90vh] pb-32"
      variants={containerVariants}
      initial="hidden"
      animate="show"
    >
      {/* Ambient light */}
      <div className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-pink-100/40 via-transparent to-transparent opacity-60 dark:from-pink-500/[0.07] dark:via-transparent dark:to-transparent dark:opacity-100" />

      {/* Breadcrumb */}
      <motion.div variants={itemVariants} className="flex items-center justify-between mb-8 shrink-0">
        <div className="flex items-center gap-2 text-sm text-slate-400 font-medium">
          <Link href="/dashboard" className="hover:text-slate-700 dark:hover:text-slate-200 transition-colors">Home</Link>
          <span className="text-slate-300 dark:text-slate-600">/</span>
          <span className="text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
            <LayoutGrid className="w-3.5 h-3.5" /> Projects
          </span>
        </div>
      </motion.div>

      {/* Hero Header */}
      <motion.div variants={itemVariants} className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10 relative">
        <div className="absolute -left-20 -top-20 w-64 h-64 bg-pink-200/20 rounded-full blur-3xl pointer-events-none -z-10 dark:bg-pink-500/[0.06]" />

        <div>
          <h1 className="text-4xl md:text-5xl font-semibold text-slate-900 dark:text-slate-50 font-[family-name:var(--font-playfair)] tracking-tight mb-3">
            Your <span className="italic">Projects</span>
          </h1>
          <p className="text-slate-500 flex items-center gap-2">
            Manage your brand profiles and marketing funnels
            {projects.length > 0 && (
              <Badge className="bg-pink-50 dark:bg-pink-500/15 text-pink-600 dark:text-pink-400 border-none shadow-none text-xs px-2 py-0.5 rounded-full font-semibold">
                {projects.length}
              </Badge>
            )}
          </p>
        </div>

        <motion.div whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.96 }}>
          <Link href="/projects/new">
            <Button className="rounded-xl bg-gradient-to-r from-pink-500 to-pink-600 hover:from-pink-600 hover:to-pink-700 text-white shadow-lg shadow-pink-500/25 font-semibold transition-all border-0 h-11 px-6">
              <Plus className="w-4 h-4 mr-2" />
              Create Project
            </Button>
          </Link>
        </motion.div>
      </motion.div>

      {/* Search & Controls Bar */}
      {projects.length > 0 && (
        <motion.div variants={itemVariants} className="flex flex-col sm:flex-row gap-3 mb-8">
          {/* Search */}
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Search projects by name, industry, tone..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-12 pl-11 pr-10 bg-white dark:bg-slate-900/80 backdrop-blur-xl border border-slate-100 dark:border-slate-800/80 rounded-2xl text-sm text-slate-700 dark:text-slate-200 placeholder:text-slate-400 outline-none transition-all focus:border-pink-300 dark:focus:border-pink-500/40 focus:ring-2 focus:ring-pink-100 dark:focus:ring-pink-500/10 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)]"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Sort Dropdown */}
          <div className="flex gap-2">
            <select
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              className="h-12 px-4 bg-white dark:bg-slate-900/80 border border-slate-100 dark:border-slate-800/80 rounded-2xl text-sm text-slate-700 dark:text-slate-200 outline-none transition-all focus:border-pink-300 dark:focus:border-pink-500/40 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] cursor-pointer appearance-none pr-8"
              style={{ backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%2394a3b8' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E")`, backgroundRepeat: "no-repeat", backgroundPosition: "right 12px center" }}
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="name">A — Z</option>
            </select>

            {/* View Toggle */}
            <div className="flex h-12 bg-white dark:bg-slate-900/80 border border-slate-100 dark:border-slate-800/80 rounded-2xl overflow-hidden shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)]">
              <button
                onClick={() => setViewMode("grid")}
                className={`w-12 flex items-center justify-center transition-colors ${viewMode === "grid" ? "bg-pink-50 dark:bg-pink-500/15 text-pink-600 dark:text-pink-400" : "text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"}`}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode("list")}
                className={`w-12 flex items-center justify-center transition-colors border-l border-slate-100 dark:border-slate-800 ${viewMode === "list" ? "bg-pink-50 dark:bg-pink-500/15 text-pink-600 dark:text-pink-400" : "text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"}`}
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>
        </motion.div>
      )}

      {/* Search result info */}
      {searchQuery && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6 flex items-center gap-2 text-sm text-slate-500"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span>
            {filteredProjects.length} result{filteredProjects.length !== 1 ? "s" : ""} for &ldquo;{searchQuery}&rdquo;
          </span>
          <button onClick={() => setSearchQuery("")} className="text-pink-500 hover:text-pink-600 font-medium ml-1">
            Clear
          </button>
        </motion.div>
      )}

      {filteredProjects.length > 0 && (
        <motion.div
          variants={itemVariants}
          className="mb-8 rounded-3xl border border-slate-100 dark:border-slate-800/80 bg-gradient-to-br from-white via-pink-50/50 to-rose-50/70 dark:from-slate-900/80 dark:via-slate-900/70 dark:to-slate-900/60 shadow-[0_10px_50px_-28px_rgba(236,72,153,0.35)] p-5 md:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400 font-semibold">Brand Kit Playground</p>
              <h2 className="text-xl md:text-2xl font-semibold text-slate-800 dark:text-slate-100 font-[family-name:var(--font-playfair)] italic">
                Curate colors and logos in one place
              </h2>
            </div>
            <Badge className="bg-white/80 dark:bg-slate-800/90 text-slate-600 dark:text-slate-300 border border-slate-200/70 dark:border-slate-700/70 shadow-none rounded-full px-3 py-1">
              {filteredProjects.length} Active Kits
            </Badge>
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            {filteredProjects.slice(0, 3).map((project) => {
              const palette = projectPalette(project);
              const selection = selectionFor(project);
              const activeColor = palette[selection.colorIndex] || palette[0];
              return (
                <Link key={`kit-hero-${project.id}`} href={`/projects/${project.id}`} className="group">
                  <div className="rounded-2xl border border-white/80 dark:border-slate-700/80 bg-white/85 dark:bg-slate-900/75 backdrop-blur-md p-4 hover:-translate-y-0.5 transition-all duration-300">
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div>
                        <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 line-clamp-1">{project.name}</p>
                        <p className="text-[11px] uppercase tracking-wider text-slate-400">{project.brand_data?.industry || "Brand Project"}</p>
                      </div>
                      <span className="h-5 w-5 rounded-md border border-white/80 shadow-sm" style={{ backgroundColor: activeColor }} />
                    </div>
                    <div
                      className="rounded-xl border border-slate-100/80 dark:border-slate-700/70 p-3 min-h-[76px] flex items-center justify-center"
                      style={{
                        background: `linear-gradient(135deg, ${hexToRgba(activeColor, 0.2)} 0%, ${hexToRgba(activeColor, 0.06)} 100%)`,
                      }}
                    >
                      {(project.logo_url || project.brand_data?.logo_url) ? (
                        <Image src={(project.logo_url || project.brand_data?.logo_url)!} alt={`${project.name} logo`} width={100} height={60} className="object-contain max-h-[60px]" />
                      ) : (
                        <BrandKitLogo projectName={project.name} color={activeColor} style={selection.logoStyle} />
                      )}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </motion.div>
      )}

      {/* Empty State */}
      {projects.length === 0 ? (
        <motion.div variants={itemVariants} className="flex flex-col items-center justify-center py-32 text-center relative">
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-gradient-to-br from-pink-100/40 to-violet-100/30 dark:from-pink-500/[0.05] dark:to-violet-500/[0.03] rounded-full blur-[80px] pointer-events-none -z-10" />
          <div className="w-20 h-20 rounded-2xl bg-gradient-to-tr from-pink-50 to-pink-100 dark:from-pink-500/10 dark:to-pink-500/5 border border-pink-200/30 dark:border-pink-500/20 flex items-center justify-center mb-6 shadow-sm">
            <FolderOpen className="w-9 h-9 text-pink-400 dark:text-pink-500/60" />
          </div>
          <h3 className="text-2xl font-semibold text-slate-800 dark:text-slate-100 font-[family-name:var(--font-playfair)] italic mb-3">
            No projects yet
          </h3>
          <p className="text-slate-500 max-w-sm mb-8 leading-relaxed">
            Create your first project — upload product images and let AI build your brand profile and landing pages.
          </p>
          <motion.div whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.96 }}>
            <Link href="/projects/new">
              <Button className="rounded-xl bg-gradient-to-r from-pink-500 to-pink-600 hover:from-pink-600 hover:to-pink-700 text-white shadow-lg shadow-pink-500/25 font-semibold px-8 h-12 transition-all border-0">
                <Plus className="w-5 h-5 mr-2" />
                Create Project
              </Button>
            </Link>
          </motion.div>
        </motion.div>
      ) : filteredProjects.length === 0 ? (
        <motion.div variants={itemVariants} className="flex flex-col items-center justify-center py-24 text-center">
          <div className="w-16 h-16 rounded-2xl bg-slate-100 dark:bg-slate-800/50 flex items-center justify-center mb-4">
            <Search className="w-7 h-7 text-slate-300 dark:text-slate-600" />
          </div>
          <p className="text-slate-600 dark:text-slate-300 font-semibold">No matching projects</p>
          <p className="text-slate-400 text-sm mt-1.5">Try a different search term.</p>
        </motion.div>
      ) : viewMode === "grid" ? (
        /* ─── Grid View ─────────────────────────────────────── */
        <motion.div
          className="grid gap-5 md:grid-cols-2 lg:grid-cols-3"
          variants={containerVariants}
          initial="hidden"
          animate="show"
        >
          <AnimatePresence mode="popLayout">
            {filteredProjects.map((project) => {
              const palette = projectPalette(project);
              const selection = selectionFor(project);
              const activeColor = palette[selection.colorIndex] || palette[0];
              const secondaryColor = palette[(selection.colorIndex + 1) % palette.length] || activeColor;

              return (
                <motion.div
                  key={project.id}
                  variants={itemVariants}
                  layout
                  exit={{ opacity: 0, scale: 0.95 }}
                >
                  <Link href={`/projects/${project.id}`} className="block h-full">
                    <div
                      className={`rounded-3xl border border-slate-100 dark:border-slate-800/80 bg-white/90 dark:bg-slate-900/85 backdrop-blur-xl shadow-[0_18px_60px_-34px_rgba(15,23,42,0.35)] group hover:-translate-y-1 hover:border-pink-200 dark:hover:border-pink-500/35 transition-all duration-300 relative overflow-hidden flex flex-col h-full min-h-[360px] ${deletingId === project.id ? "opacity-50 pointer-events-none" : ""}`}
                    >
                      <div
                        className="h-[120px] border-b border-white/60 dark:border-slate-700/40 relative overflow-hidden"
                        style={{
                          background: `radial-gradient(circle at 15% 20%, ${hexToRgba(activeColor, 0.42)} 0%, transparent 48%), linear-gradient(135deg, ${hexToRgba(activeColor, 0.2)} 0%, ${hexToRgba(secondaryColor, 0.28)} 100%)`,
                        }}
                      >
                        <div className="absolute inset-0 opacity-40 [background:linear-gradient(to_right,rgba(255,255,255,0.45)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.45)_1px,transparent_1px)] [background-size:20px_20px]" />
                        <div className="absolute left-4 top-4 right-4 flex items-start justify-between gap-3 z-10">
                          <div>
                            <p className="text-[11px] uppercase tracking-[0.18em] text-slate-600/80 dark:text-slate-200/70 font-semibold">
                              {project.brand_data?.industry || "Brand Project"}
                            </p>
                            <h3 className="text-[21px] mt-1 font-semibold text-slate-900 dark:text-slate-50 line-clamp-1 font-[family-name:var(--font-playfair)]">
                              {project.name}
                            </h3>
                          </div>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="opacity-0 group-hover:opacity-100 transition-opacity text-slate-500 hover:text-rose-500 hover:bg-white/80 dark:hover:bg-rose-500/10 -mt-1 -mr-1 w-8 h-8 rounded-lg"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              deleteProject(project.id);
                            }}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>

                        <div className="absolute left-4 bottom-3 flex items-center gap-2">
                          {project.brand_data?.tone && (
                            <Badge className="bg-white/85 dark:bg-slate-800/85 text-slate-700 dark:text-slate-200 border border-white/80 dark:border-slate-700/70 shadow-none text-[10px] px-2 py-0 rounded-md font-medium">
                              {project.brand_data.tone}
                            </Badge>
                          )}
                          {project.brand_data?.mood && (
                            <Badge className="bg-white/80 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border border-white/80 dark:border-slate-700/70 shadow-none text-[10px] px-2 py-0 rounded-md font-medium">
                              {project.brand_data.mood}
                            </Badge>
                          )}
                        </div>
                      </div>

                      <div className="p-5 flex-1 flex flex-col">
                        <div
                          className="rounded-2xl border border-slate-100 dark:border-slate-700/70 p-4 mb-4 min-h-[96px] flex items-center justify-center"
                          style={{
                            background: `linear-gradient(140deg, ${hexToRgba(activeColor, 0.19)} 0%, ${hexToRgba(secondaryColor, 0.12)} 100%)`,
                          }}
                        >
                          {(project.logo_url || project.brand_data?.logo_url) ? (
                            <Image src={(project.logo_url || project.brand_data?.logo_url)!} alt={`${project.name} logo`} width={120} height={80} className="object-contain max-h-[80px]" />
                          ) : (
                            <BrandKitLogo projectName={project.name} color={activeColor} style={selection.logoStyle} />
                          )}
                        </div>

                        <div className="space-y-3 mb-4">
                          <div className="flex items-center justify-between">
                            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">Color Kit</p>
                            <span className="text-[11px] text-slate-500">{activeColor}</span>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {palette.slice(0, 6).map((color, index) => (
                              <button
                                key={`${project.id}-${color}-${index}`}
                                type="button"
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  selectBrandColor(project.id, index);
                                }}
                                className={`h-6 w-6 rounded-md border transition-all ${selection.colorIndex === index ? "ring-2 ring-offset-2 ring-offset-white dark:ring-offset-slate-900 ring-slate-500 scale-110" : "hover:scale-105"}`}
                                style={{ backgroundColor: color, borderColor: hexToRgba(color, 0.45) }}
                                title={color}
                              />
                            ))}
                          </div>
                        </div>

                        <div className="space-y-2 mb-4">
                          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">Logo Style</p>
                          <div className="grid grid-cols-2 gap-1.5">
                            {LOGO_STYLE_OPTIONS.map((option) => (
                              <button
                                key={`${project.id}-${option.value}`}
                                type="button"
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  selectLogoStyle(project.id, option.value);
                                }}
                                className={`h-7 rounded-lg text-[11px] font-medium border transition-colors ${
                                  selection.logoStyle === option.value
                                    ? "bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100"
                                    : "bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600"
                                }`}
                              >
                                {option.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-4 border-t border-slate-100/80 dark:border-slate-800/70 mt-auto">
                          <div className="flex items-center gap-3">
                            <span className="text-[11px] font-bold tracking-widest uppercase text-slate-400">
                              {project.uploaded_images?.length || 0} Assets
                            </span>
                            <span className="text-slate-300 dark:text-slate-700">·</span>
                            <span className="text-[11px] text-slate-400 flex items-center gap-1">
                              <Calendar className="w-3 h-3" />
                              {formatDistanceToNow(new Date(project.created_at), { addSuffix: true })}
                            </span>
                          </div>
                          <ChevronRight className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-pink-500 dark:group-hover:text-pink-400 group-hover:translate-x-1 transition-all" />
                        </div>
                      </div>
                    </div>
                  </Link>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </motion.div>
      ) : (
        /* ─── List View ─────────────────────────────────────── */
        <motion.div
          className="space-y-3"
          variants={containerVariants}
          initial="hidden"
          animate="show"
        >
          <AnimatePresence mode="popLayout">
            {filteredProjects.map((project) => {
              const palette = projectPalette(project);
              const selection = selectionFor(project);
              const activeColor = palette[selection.colorIndex] || palette[0];
              return (
                <motion.div
                  key={project.id}
                  variants={itemVariants}
                  layout
                  exit={{ opacity: 0, x: -20 }}
                >
                  <Link href={`/projects/${project.id}`} className="block">
                    <div
                      className={`bg-white dark:bg-slate-900/80 backdrop-blur-xl rounded-2xl px-4 sm:px-6 py-5 border border-slate-100 dark:border-slate-800/80 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] group hover:shadow-[0_8px_30px_-8px_rgba(236,72,153,0.12)] hover:border-pink-200 dark:hover:border-pink-500/30 transition-all duration-300 relative overflow-hidden ${deletingId === project.id ? "opacity-50 pointer-events-none" : ""}`}
                    >
                      <div className="flex flex-col lg:flex-row lg:items-center gap-4">
                        <div className="flex items-center gap-4 min-w-0 lg:w-[320px]">
                          <div
                            className="w-12 h-12 rounded-xl ring-1 flex items-center justify-center flex-shrink-0 shadow-sm"
                            style={{
                              background: `linear-gradient(135deg, ${hexToRgba(activeColor, 0.25)} 0%, ${hexToRgba(activeColor, 0.08)} 100%)`,
                              borderColor: hexToRgba(activeColor, 0.3),
                            }}
                          >
                            <FolderOpen className="w-5 h-5" style={{ color: activeColor }} />
                          </div>

                          <div className="min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 truncate group-hover:text-pink-600 dark:group-hover:text-pink-400 transition-colors">
                                {project.name}
                              </h3>
                              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex-shrink-0">
                                {project.brand_data?.industry || "Uncategorized"}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              {project.brand_data?.tone && (
                                <Badge className="bg-violet-50 dark:bg-violet-500/15 text-violet-600 dark:text-violet-400 border-none shadow-none text-[10px] px-2 py-0 rounded-md font-medium">
                                  {project.brand_data.tone}
                                </Badge>
                              )}
                              {project.brand_data?.mood && (
                                <Badge className="bg-pink-50 dark:bg-pink-500/15 text-pink-600 dark:text-pink-400 border-none shadow-none text-[10px] px-2 py-0 rounded-md font-medium">
                                  {project.brand_data.mood}
                                </Badge>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-2">
                            <div
                              className="rounded-lg px-2.5 py-1 border border-slate-200/70 dark:border-slate-700/60 bg-slate-50/80 dark:bg-slate-800/60 min-w-[120px] flex items-center justify-center"
                            >
                              <BrandKitLogo projectName={project.name} color={activeColor} style={selection.logoStyle} />
                            </div>
                            <div className="flex flex-wrap gap-1">
                              {palette.slice(0, 6).map((color, index) => (
                                <button
                                  key={`${project.id}-list-${color}-${index}`}
                                  type="button"
                                  onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    selectBrandColor(project.id, index);
                                  }}
                                  className={`h-5 w-5 rounded-[6px] border transition-all ${
                                    selection.colorIndex === index ? "ring-2 ring-offset-1 ring-offset-white dark:ring-offset-slate-900 ring-slate-500 scale-110" : ""
                                  }`}
                                  style={{ backgroundColor: color, borderColor: hexToRgba(color, 0.45) }}
                                />
                              ))}
                            </div>
                            <div className="flex gap-1 ml-auto">
                              {LOGO_STYLE_OPTIONS.slice(0, 3).map((option) => (
                                <button
                                  key={`${project.id}-list-style-${option.value}`}
                                  type="button"
                                  onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    selectLogoStyle(project.id, option.value);
                                  }}
                                  className={`h-6 rounded-md px-2 text-[10px] border ${
                                    selection.logoStyle === option.value
                                      ? "bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100"
                                      : "bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                                  }`}
                                >
                                  {option.label}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 text-[11px] text-slate-400">
                            <span className="font-semibold tracking-widest uppercase">{project.uploaded_images?.length || 0} assets</span>
                            <span>·</span>
                            <span className="flex items-center gap-1">
                              <Calendar className="w-3 h-3" />
                              {formatDistanceToNow(new Date(project.created_at), { addSuffix: true })}
                            </span>
                            <span>·</span>
                            <span>{activeColor}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 flex-shrink-0">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="opacity-0 group-hover:opacity-100 transition-opacity text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 w-8 h-8 rounded-lg"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              deleteProject(project.id);
                            }}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                          <div className="w-8 h-8 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-700 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all">
                            <ArrowRight className="w-3.5 h-3.5 text-pink-500" />
                          </div>
                        </div>
                      </div>
                    </div>
                  </Link>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </motion.div>
      )}
    </motion.div>
  );
}
