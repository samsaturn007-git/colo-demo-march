"use client";

import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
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
  Palette,
  X,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import toast from "react-hot-toast";
import type { Project } from "@/types";

type ViewMode = "grid" | "list";
type SortMode = "newest" | "oldest" | "name";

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

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<ViewMode>("grid");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortMode, setSortMode] = useState<SortMode>("newest");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const supabase = createClient();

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
            Create your first project — upload product images and let AI build your brand profile, landing pages, and campaigns.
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
            {filteredProjects.map((project) => (
              <motion.div
                key={project.id}
                variants={itemVariants}
                layout
                exit={{ opacity: 0, scale: 0.95 }}
              >
                <Link href={`/projects/${project.id}`} className="block h-full">
                  <div
                    className={`bg-white dark:bg-slate-900/80 backdrop-blur-xl rounded-2xl p-6 border border-slate-100 dark:border-slate-800/80 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] group hover:-translate-y-1 hover:shadow-[0_12px_40px_-12px_rgba(236,72,153,0.15)] hover:border-pink-200 dark:hover:border-pink-500/30 transition-all duration-300 relative overflow-hidden flex flex-col h-full min-h-[230px] ${deletingId === project.id ? "opacity-50 pointer-events-none" : ""}`}
                  >
                    {/* Decorative blob */}
                    <div className="absolute -right-8 -bottom-8 w-32 h-32 bg-pink-50 dark:bg-pink-500/[0.04] rounded-full -z-10 group-hover:scale-[2] transition-transform duration-700" />

                    <div className="flex items-start justify-between mb-4">
                      <div className="flex-1 min-w-0">
                        <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100 line-clamp-1 group-hover:text-pink-600 dark:group-hover:text-pink-400 transition-colors">
                          {project.name}
                        </h3>
                        <p className="text-xs text-slate-400 font-semibold mt-1.5 uppercase tracking-wider">
                          {project.brand_data?.industry || "Uncategorized"}
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="opacity-0 group-hover:opacity-100 transition-opacity text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 -mt-1 -mr-1 w-8 h-8 rounded-lg"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          deleteProject(project.id);
                        }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>

                    <div className="flex-1">
                      <div className="flex flex-wrap gap-1.5 mb-4">
                        {project.brand_data?.tone && (
                          <Badge className="bg-violet-50 dark:bg-violet-500/15 text-violet-600 dark:text-violet-400 border-none shadow-none text-[11px] px-2.5 py-0.5 rounded-lg font-medium">
                            {project.brand_data.tone}
                          </Badge>
                        )}
                        {project.brand_data?.mood && (
                          <Badge className="bg-pink-50 dark:bg-pink-500/15 text-pink-600 dark:text-pink-400 border-none shadow-none text-[11px] px-2.5 py-0.5 rounded-lg font-medium">
                            {project.brand_data.mood}
                          </Badge>
                        )}
                      </div>

                      {project.brand_data?.colors && project.brand_data.colors.length > 0 && (
                        <div className="flex items-center gap-2 mb-4">
                          <Palette className="w-3 h-3 text-slate-400" />
                          <div className="flex gap-1">
                            {project.brand_data.colors.slice(0, 5).map((color) => (
                              <div
                                key={color}
                                className="w-5 h-5 rounded-md border border-slate-200/70 dark:border-slate-700/50 shadow-sm group-hover:scale-110 transition-transform"
                                style={{ backgroundColor: color }}
                                title={color}
                              />
                            ))}
                            {project.brand_data.colors.length > 5 && (
                              <span className="text-[10px] text-slate-400 font-medium ml-1 self-center">
                                +{project.brand_data.colors.length - 5}
                              </span>
                            )}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between pt-4 border-t border-slate-100/80 dark:border-slate-800/60 mt-auto">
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
                </Link>
              </motion.div>
            ))}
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
            {filteredProjects.map((project) => (
              <motion.div
                key={project.id}
                variants={itemVariants}
                layout
                exit={{ opacity: 0, x: -20 }}
              >
                <Link href={`/projects/${project.id}`} className="block">
                  <div
                    className={`bg-white dark:bg-slate-900/80 backdrop-blur-xl rounded-2xl px-6 py-5 border border-slate-100 dark:border-slate-800/80 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] group hover:shadow-[0_8px_30px_-8px_rgba(236,72,153,0.12)] hover:border-pink-200 dark:hover:border-pink-500/30 transition-all duration-300 relative overflow-hidden ${deletingId === project.id ? "opacity-50 pointer-events-none" : ""}`}
                  >
                    <div className="flex items-center gap-5">
                      {/* Icon */}
                      <div className="w-12 h-12 rounded-xl bg-gradient-to-tr from-pink-50 to-pink-100 dark:from-pink-500/10 dark:to-pink-500/5 ring-1 ring-pink-500/20 flex items-center justify-center flex-shrink-0 group-hover:scale-105 transition-transform shadow-sm">
                        <FolderOpen className="w-5 h-5 text-pink-600 dark:text-pink-400" />
                      </div>

                      {/* Info */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-3 mb-1">
                          <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 truncate group-hover:text-pink-600 dark:group-hover:text-pink-400 transition-colors">
                            {project.name}
                          </h3>
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex-shrink-0">
                            {project.brand_data?.industry || "Uncategorized"}
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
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
                          {project.brand_data?.colors && project.brand_data.colors.length > 0 && (
                            <div className="flex gap-0.5 ml-1">
                              {project.brand_data.colors.slice(0, 4).map((color) => (
                                <div
                                  key={color}
                                  className="w-4 h-4 rounded-[4px] border border-slate-200/70 dark:border-slate-700/50"
                                  style={{ backgroundColor: color }}
                                />
                              ))}
                            </div>
                          )}
                          <span className="text-[11px] text-slate-400 flex items-center gap-1 ml-auto flex-shrink-0">
                            <Calendar className="w-3 h-3" />
                            {formatDistanceToNow(new Date(project.created_at), { addSuffix: true })}
                          </span>
                          <span className="text-[11px] text-slate-400 font-semibold flex-shrink-0">
                            {project.uploaded_images?.length || 0} assets
                          </span>
                        </div>
                      </div>

                      {/* Actions */}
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
            ))}
          </AnimatePresence>
        </motion.div>
      )}
    </motion.div>
  );
}
