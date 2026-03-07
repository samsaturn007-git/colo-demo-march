"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { motion, Variants, AnimatePresence } from "framer-motion";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useDropzone } from "react-dropzone";
import {
  FileText,
  Sparkles,
  Megaphone,
  Check,
  ArrowRight,
  FolderOpen,
  ChevronRight,
  LayoutGrid,
  Users,
  Palette,
  Target,
  MessageSquare,
  Copy,
  X,
  ZoomIn,
  ImageIcon,
  Pencil,
  Upload,
  Loader2,
  BarChart3,
  Trash2,
} from "lucide-react";
import toast from "react-hot-toast";
import type { Project, BrandData } from "@/types";

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.08, delayChildren: 0.05 },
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

function DetailSkeleton() {
  return (
    <div className="relative min-h-[90vh] pb-32">
      <SkeletonPulse className="w-48 h-4 mb-8" />
      <div className="mb-12">
        <SkeletonPulse className="w-80 h-12 mb-3" />
        <div className="flex gap-2">
          <SkeletonPulse className="w-24 h-7 rounded-full" />
          <SkeletonPulse className="w-28 h-7 rounded-full" />
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-8">
        {[...Array(3)].map((_, i) => <SkeletonPulse key={i} className="h-44 rounded-2xl" />)}
      </div>
      <SkeletonPulse className="h-96 rounded-3xl mb-8" />
      <SkeletonPulse className="h-64 rounded-3xl" />
    </div>
  );
}

// ─── Image Lightbox ──────────────────────────────────────────
function ImageLightbox({
  images,
  activeIndex,
  onClose,
  onNavigate,
}: {
  images: string[];
  activeIndex: number;
  onClose: () => void;
  onNavigate: (index: number) => void;
}) {
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft" && activeIndex > 0) onNavigate(activeIndex - 1);
      if (e.key === "ArrowRight" && activeIndex < images.length - 1) onNavigate(activeIndex + 1);
    },
    [activeIndex, images.length, onClose, onNavigate]
  );

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [handleKeyDown]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <button
        className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors"
        onClick={onClose}
      >
        <X className="w-5 h-5" />
      </button>

      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 text-white/70 text-sm font-medium">
        {activeIndex + 1} / {images.length}
      </div>

      {activeIndex > 0 && (
        <button
          className="absolute left-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors"
          onClick={(e) => { e.stopPropagation(); onNavigate(activeIndex - 1); }}
        >
          <ChevronRight className="w-5 h-5 rotate-180" />
        </button>
      )}

      {activeIndex < images.length - 1 && (
        <button
          className="absolute right-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors"
          onClick={(e) => { e.stopPropagation(); onNavigate(activeIndex + 1); }}
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      )}

      <motion.div
        key={activeIndex}
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="relative w-full max-w-3xl aspect-square rounded-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <Image src={images[activeIndex]} alt={`Asset ${activeIndex + 1}`} fill className="object-contain" />
      </motion.div>
    </motion.div>
  );
}

// ─── Quick Action Card ───────────────────────────────────────
function QuickActionCard({
  href,
  icon: Icon,
  title,
  description,
  color,
}: {
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  color: "pink" | "violet" | "orange";
}) {
  const colorMap = {
    pink: {
      bg: "bg-pink-100 dark:bg-pink-500/15",
      blob: "bg-pink-50 dark:bg-pink-500/[0.04]",
      text: "text-pink-600 dark:text-pink-400",
      hover: "hover:border-pink-200 dark:hover:border-pink-500/30",
      chevron: "group-hover:text-pink-500 dark:group-hover:text-pink-400",
    },
    violet: {
      bg: "bg-violet-100 dark:bg-violet-500/15",
      blob: "bg-violet-50 dark:bg-violet-500/[0.04]",
      text: "text-violet-600 dark:text-violet-400",
      hover: "hover:border-violet-200 dark:hover:border-violet-500/30",
      chevron: "group-hover:text-violet-500 dark:group-hover:text-violet-400",
    },
    orange: {
      bg: "bg-orange-100 dark:bg-orange-500/15",
      blob: "bg-orange-50 dark:bg-orange-500/[0.04]",
      text: "text-orange-600 dark:text-orange-400",
      hover: "hover:border-orange-200 dark:hover:border-orange-500/30",
      chevron: "group-hover:text-orange-500 dark:group-hover:text-orange-400",
    },
  };

  const c = colorMap[color];

  return (
    <Link href={href} className="block">
      <motion.div
        whileHover={{ y: -4 }}
        className={`bg-white dark:bg-slate-900/80 backdrop-blur-xl rounded-2xl p-6 border border-slate-100 dark:border-slate-800/80 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] group transition-all duration-300 h-full min-h-[160px] relative overflow-hidden flex flex-col justify-between ${c.hover}`}
      >
        <div className={`absolute -right-6 -bottom-6 w-28 h-28 ${c.blob} rounded-full -z-10 group-hover:scale-[2] transition-transform duration-700`} />
        <div className="flex items-center justify-between mb-5">
          <div className={`w-12 h-12 rounded-2xl ${c.bg} flex items-center justify-center group-hover:scale-110 transition-transform`}>
            <Icon className={`w-5 h-5 ${c.text}`} />
          </div>
          <ChevronRight className={`w-5 h-5 text-slate-300 dark:text-slate-600 ${c.chevron} group-hover:translate-x-1 transition-all`} />
        </div>
        <div>
          <h3 className="font-bold text-slate-800 dark:text-slate-100 text-lg">{title}</h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 font-medium mt-0.5">{description}</p>
        </div>
      </motion.div>
    </Link>
  );
}

export default function ProjectDetailPage() {
  const { id } = useParams();
  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [editingBrand, setEditingBrand] = useState(false);
  const [editBrand, setEditBrand] = useState<BrandData | null>(null);
  const [uploading, setUploading] = useState(false);
  const [projectStats, setProjectStats] = useState({ pages: 0, creatives: 0, leads: 0, campaigns: 0 });
  const supabase = createClient();

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: { "image/*": [".png", ".jpg", ".jpeg", ".webp"] },
    onDrop: uploadImages,
    noClick: false,
  });

  useEffect(() => {
    async function load() {
      const { data, error } = await supabase
        .from("projects")
        .select("*")
        .eq("id", id)
        .single();

      if (error) {
        toast.error(error.message);
      } else {
        setProject(data);
        const [pagesRes, creativesRes, leadsRes, campaignsRes] = await Promise.all([
          supabase.from("landing_pages").select("id", { count: "exact", head: true }).eq("project_id", id),
          supabase.from("ad_creatives").select("id", { count: "exact", head: true }).eq("project_id", id),
          supabase.from("leads").select("id", { count: "exact", head: true }).eq("project_id", id),
          supabase.from("campaigns").select("id", { count: "exact", head: true }).eq("project_id", id),
        ]);
        setProjectStats({
          pages: pagesRes.count || 0,
          creatives: creativesRes.count || 0,
          leads: leadsRes.count || 0,
          campaigns: campaignsRes.count || 0,
        });
      }
      setLoading(false);
    }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  function startEditBrand() {
    if (!project?.brand_data) return;
    setEditBrand({ ...project.brand_data });
    setEditingBrand(true);
  }

  async function saveBrandEdit() {
    if (!project || !editBrand) return;
    const { error } = await supabase
      .from("projects")
      .update({ brand_data: editBrand })
      .eq("id", project.id);

    if (error) {
      toast.error(error.message);
    } else {
      setProject({ ...project, brand_data: editBrand });
      setEditingBrand(false);
      toast.success("Brand data updated!");
    }
  }

  async function uploadImages(files: File[]) {
    if (!project) return;
    setUploading(true);

    try {
      const uploadedUrls: string[] = [];
      for (const file of files) {
        const fileName = `${project.id}/${Date.now()}-${file.name}`;
        const { error: uploadError } = await supabase.storage
          .from("project-images")
          .upload(fileName, file);

        if (uploadError) {
          toast.error(`Failed to upload ${file.name}`);
          continue;
        }

        const { data: urlData } = supabase.storage
          .from("project-images")
          .getPublicUrl(fileName);

        uploadedUrls.push(urlData.publicUrl);
      }

      if (uploadedUrls.length > 0) {
        const newImages = [...(project.uploaded_images || []), ...uploadedUrls];
        const { error } = await supabase
          .from("projects")
          .update({ uploaded_images: newImages })
          .eq("id", project.id);

        if (error) {
          toast.error(error.message);
        } else {
          setProject({ ...project, uploaded_images: newImages });
          toast.success(`${uploadedUrls.length} image(s) uploaded!`);
        }
      }
    } catch {
      toast.error("Upload failed");
    }
    setUploading(false);
  }

  async function deleteImage(index: number) {
    if (!project) return;
    const newImages = project.uploaded_images.filter((_, i) => i !== index);
    const { error } = await supabase
      .from("projects")
      .update({ uploaded_images: newImages })
      .eq("id", project.id);

    if (error) {
      toast.error(error.message);
    } else {
      setProject({ ...project, uploaded_images: newImages });
      toast.success("Image removed");
    }
  }

  async function deleteProject() {
    if (!project) return;
    if (!confirm("Delete this project and all associated data?")) return;

    await Promise.all([
      supabase.from("leads").delete().eq("project_id", project.id),
      supabase.from("ad_creatives").delete().eq("project_id", project.id),
      supabase.from("landing_pages").delete().eq("project_id", project.id),
      supabase.from("campaigns").delete().eq("project_id", project.id),
    ]);

    const { error } = await supabase.from("projects").delete().eq("id", project.id);
    if (error) {
      toast.error(error.message);
    } else {
      toast.success("Project deleted");
      window.location.href = "/projects";
    }
  }

  const copyColor = useCallback((color: string) => {
    navigator.clipboard.writeText(color);
    toast.success(`Copied ${color}`);
  }, []);

  if (loading) return <DetailSkeleton />;

  if (!project) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] text-center">
        <div className="w-20 h-20 rounded-2xl bg-gradient-to-tr from-slate-100 to-slate-50 dark:from-slate-800 dark:to-slate-800/50 flex items-center justify-center mb-4 shadow-sm">
          <FolderOpen className="w-9 h-9 text-slate-300 dark:text-slate-600" />
        </div>
        <h2 className="text-2xl font-semibold text-slate-800 dark:text-slate-100 font-[family-name:var(--font-playfair)] italic">
          Project not found
        </h2>
        <p className="text-slate-500 mt-2">The project you are looking for does not exist.</p>
        <Link href="/dashboard" className="mt-6 text-pink-500 font-medium hover:text-pink-600 transition-colors flex items-center gap-1">
          Return to Dashboard <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  const brand = project.brand_data;

  return (
    <motion.div
      className="relative min-h-[90vh] pb-32"
      variants={containerVariants}
      initial="hidden"
      animate="show"
    >
      {/* Ambient light */}
      <div className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-pink-100/40 via-transparent to-transparent opacity-60 dark:from-pink-500/[0.07] dark:via-transparent dark:to-transparent dark:opacity-100" />
      <div className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(ellipse_at_bottom_left,_var(--tw-gradient-stops))] from-violet-100/30 via-transparent to-transparent opacity-50 dark:from-violet-500/[0.05] dark:via-transparent dark:to-transparent dark:opacity-100" />

      {/* Breadcrumb */}
      <motion.div variants={itemVariants} className="flex items-center justify-between mb-8 shrink-0">
        <div className="flex items-center gap-2 text-sm text-slate-400 font-medium">
          <Link href="/dashboard" className="hover:text-slate-700 dark:hover:text-slate-200 transition-colors">Home</Link>
          <span className="text-slate-300 dark:text-slate-600">/</span>
          <Link href="/projects" className="hover:text-slate-700 dark:hover:text-slate-200 transition-colors flex items-center gap-1">
            <LayoutGrid className="w-3.5 h-3.5" /> Projects
          </Link>
          <span className="text-slate-300 dark:text-slate-600">/</span>
          <span className="text-slate-700 dark:text-slate-200 truncate max-w-[200px]">{project.name}</span>
        </div>
      </motion.div>

      {/* Hero Header */}
      <motion.div variants={itemVariants} className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10 relative">
        <div className="absolute -left-20 -top-20 w-64 h-64 bg-pink-200/20 rounded-full blur-3xl pointer-events-none -z-10 dark:bg-pink-500/[0.06]" />

        <div>
          <h1 className="text-4xl md:text-5xl font-semibold text-slate-900 dark:text-slate-50 font-[family-name:var(--font-playfair)] tracking-tight mb-3">
            {project.name.split(" ").map((word, i) =>
              i === 0 ? (
                <span key={i} className="italic">{word} </span>
              ) : (
                <span key={i}>{word} </span>
              )
            )}
          </h1>
          {brand && (
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="bg-pink-50 dark:bg-pink-500/15 text-pink-600 dark:text-pink-400 border border-pink-100 dark:border-pink-500/20 shadow-none hover:bg-pink-100 dark:hover:bg-pink-500/25 rounded-full px-3">
                {brand.industry}
              </Badge>
              <Badge className="bg-violet-50 dark:bg-violet-500/15 text-violet-600 dark:text-violet-400 border border-violet-100 dark:border-violet-500/20 shadow-none hover:bg-violet-100 dark:hover:bg-violet-500/25 rounded-full px-3">
                {brand.tone} tone
              </Badge>
              {brand.mood && (
                <Badge className="bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-100 dark:border-amber-500/20 shadow-none hover:bg-amber-100 dark:hover:bg-amber-500/25 rounded-full px-3">
                  {brand.mood}
                </Badge>
              )}
            </div>
          )}
        </div>

        <div className="flex gap-3">
          <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
            <Button
              onClick={deleteProject}
              className="rounded-xl bg-white dark:bg-slate-900/80 border border-red-200 dark:border-red-500/30 text-red-500 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 font-semibold shadow-sm transition-all h-11"
            >
              <Trash2 className="w-4 h-4 mr-2" />
              Delete
            </Button>
          </motion.div>
          <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
            <Link href={`/funnels?project=${project.id}`}>
              <Button className="rounded-xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 font-semibold shadow-sm transition-all h-11">
                <FileText className="w-4 h-4 mr-2" />
                Create Page
              </Button>
            </Link>
          </motion.div>
          <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
            <Link href={`/campaigns?project=${project.id}`}>
              <Button className="rounded-xl bg-gradient-to-r from-pink-500 to-pink-600 hover:from-pink-600 hover:to-pink-700 text-white shadow-lg shadow-pink-500/25 font-semibold transition-all border-0 h-11">
                Launch Campaign <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </Link>
          </motion.div>
        </div>
      </motion.div>

      {/* Project Stats */}
      <motion.div variants={itemVariants} className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        {[
          { label: "Landing Pages", value: projectStats.pages, icon: FileText, color: "pink" },
          { label: "Ad Creatives", value: projectStats.creatives, icon: Sparkles, color: "violet" },
          { label: "Leads", value: projectStats.leads, icon: Users, color: "emerald" },
          { label: "Campaigns", value: projectStats.campaigns, icon: Megaphone, color: "orange" },
        ].map((stat) => (
          <div
            key={stat.label}
            className="bg-white dark:bg-slate-900/80 backdrop-blur-xl rounded-2xl p-5 border border-slate-100 dark:border-slate-800/80 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)]"
          >
            <div className="flex items-center gap-3 mb-3">
              <div className={`w-9 h-9 rounded-xl bg-${stat.color}-100 dark:bg-${stat.color}-500/15 flex items-center justify-center`}>
                <stat.icon className={`w-4 h-4 text-${stat.color}-500`} />
              </div>
              <span className="text-xs font-bold uppercase tracking-widest text-slate-400">{stat.label}</span>
            </div>
            <p className="text-3xl font-bold text-slate-800 dark:text-slate-100">{stat.value}</p>
          </div>
        ))}
      </motion.div>

      {/* Quick Action Bento */}
      <motion.div variants={itemVariants} className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-8">
        <QuickActionCard
          href={`/funnels?project=${project.id}`}
          icon={FileText}
          title="Landing Pages"
          description="Generate AI layouts"
          color="pink"
        />
        <QuickActionCard
          href={`/creatives?project=${project.id}`}
          icon={Sparkles}
          title="Ad Creatives"
          description="Generate visual assets"
          color="violet"
        />
        <QuickActionCard
          href={`/campaigns?project=${project.id}`}
          icon={Megaphone}
          title="Campaigns"
          description="Publish and track"
          color="orange"
        />
      </motion.div>

      {/* Brand Identity */}
      {brand && (
        <motion.div variants={itemVariants} className="bg-white dark:bg-slate-900/80 backdrop-blur-xl rounded-2xl border border-slate-100 dark:border-slate-800/80 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] mb-8 overflow-hidden">
          <div className="px-8 py-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-pink-50 dark:bg-pink-500/10 rounded-xl">
                <Target className="w-5 h-5 text-pink-500" />
              </div>
              <div>
                <h2 className="text-xl font-semibold text-slate-800 dark:text-slate-100 font-[family-name:var(--font-playfair)] italic tracking-tight">
                  Brand Identity
                </h2>
                <p className="text-slate-500 dark:text-slate-400 text-sm font-medium">AI-extracted core insights</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={startEditBrand}
                className="text-slate-500 dark:text-slate-400 hover:text-pink-600 dark:hover:text-pink-400 hover:bg-pink-50 dark:hover:bg-pink-500/10 rounded-lg text-xs h-8"
              >
                <Pencil className="w-3.5 h-3.5 mr-1.5" /> Edit Brand
              </Button>
              <Link href={`/chat?project=${project.id}`}>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-slate-500 dark:text-slate-400 hover:text-violet-600 dark:hover:text-violet-400 hover:bg-violet-50 dark:hover:bg-violet-500/10 rounded-lg text-xs h-8"
                >
                  <MessageSquare className="w-3.5 h-3.5 mr-1.5" /> Chat with AI
                </Button>
              </Link>
            </div>
          </div>

          <div className="p-8 grid md:grid-cols-2 gap-10">
            {/* Left Column */}
            <div className="space-y-6">
              <div className="bg-slate-50/80 dark:bg-slate-800/30 rounded-xl p-5 border border-slate-100/80 dark:border-slate-800/50">
                <div className="flex items-center gap-2 mb-2.5">
                  <Users className="w-3.5 h-3.5 text-pink-500" />
                  <h4 className="text-[11px] font-bold uppercase tracking-widest text-slate-400">Target Audience</h4>
                </div>
                <p className="text-slate-800 dark:text-slate-100 font-medium leading-relaxed">{brand.target_audience}</p>
              </div>

              <div className="bg-slate-50/80 dark:bg-slate-800/30 rounded-xl p-5 border border-slate-100/80 dark:border-slate-800/50">
                <div className="flex items-center gap-2 mb-2.5">
                  <Sparkles className="w-3.5 h-3.5 text-violet-500" />
                  <h4 className="text-[11px] font-bold uppercase tracking-widest text-slate-400">Vibe & Mood</h4>
                </div>
                <p className="text-slate-800 dark:text-slate-100 font-medium leading-relaxed">{brand.mood}</p>
              </div>

              <div className="bg-slate-50/80 dark:bg-slate-800/30 rounded-xl p-5 border border-slate-100/80 dark:border-slate-800/50">
                <div className="flex items-center gap-2 mb-2.5">
                  <FileText className="w-3.5 h-3.5 text-emerald-500" />
                  <h4 className="text-[11px] font-bold uppercase tracking-widest text-slate-400">Description</h4>
                </div>
                <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed">{brand.product_description}</p>
              </div>
            </div>

            {/* Right Column */}
            <div className="space-y-6">
              {brand.usps && brand.usps.length > 0 && (
                <div>
                  <div className="flex items-center gap-2 mb-4">
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                    <h4 className="text-[11px] font-bold uppercase tracking-widest text-slate-400">Unique Selling Points</h4>
                  </div>
                  <ul className="space-y-2.5">
                    {brand.usps.map((usp, i) => (
                      <motion.li
                        key={i}
                        initial={{ opacity: 0, x: 10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: i * 0.05 }}
                        className="flex items-start gap-3 bg-slate-50/80 dark:bg-slate-800/30 p-3.5 rounded-xl border border-slate-100/80 dark:border-slate-800/50 group hover:border-emerald-200 dark:hover:border-emerald-500/30 transition-colors"
                      >
                        <div className="mt-0.5 min-w-5 w-5 h-5 rounded-full bg-emerald-100 dark:bg-emerald-500/20 flex items-center justify-center flex-shrink-0">
                          <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                        </div>
                        <span className="text-slate-700 dark:text-slate-200 text-sm font-medium leading-relaxed">{usp}</span>
                      </motion.li>
                    ))}
                  </ul>
                </div>
              )}

              {brand.colors && brand.colors.length > 0 && (
                <div>
                  <div className="flex items-center gap-2 mb-4">
                    <Palette className="w-3.5 h-3.5 text-pink-500" />
                    <h4 className="text-[11px] font-bold uppercase tracking-widest text-slate-400">Color Palette</h4>
                  </div>
                  <div className="flex gap-3 flex-wrap">
                    {brand.colors.map((color) => (
                      <button
                        key={color}
                        onClick={() => copyColor(color)}
                        className="flex flex-col items-center gap-2 group cursor-pointer"
                        title={`Click to copy ${color}`}
                      >
                        <div className="relative">
                          <div
                            className="w-14 h-14 rounded-2xl shadow-sm border border-slate-200/70 dark:border-slate-700/50 group-hover:scale-110 transition-transform"
                            style={{ backgroundColor: color }}
                          />
                          <div className="absolute inset-0 rounded-2xl bg-black/0 group-hover:bg-black/10 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100">
                            <Copy className="w-3.5 h-3.5 text-white drop-shadow-sm" />
                          </div>
                        </div>
                        <span className="text-[10px] font-mono font-medium text-slate-400 group-hover:text-pink-500 dark:group-hover:text-pink-400 uppercase transition-colors">
                          {color}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </motion.div>
      )}

      {/* Brand Assets */}
      <motion.div
        variants={itemVariants}
        className="bg-white dark:bg-slate-900/80 backdrop-blur-xl rounded-2xl border border-slate-100 dark:border-slate-800/80 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] p-8"
      >
        <div className="mb-6 flex items-end justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-slate-100 dark:bg-slate-800 rounded-xl">
              <ImageIcon className="w-5 h-5 text-slate-600 dark:text-slate-300" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-slate-800 dark:text-slate-100 font-[family-name:var(--font-playfair)] italic">Brand Assets</h2>
              <p className="text-sm font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                {project.uploaded_images?.length || 0} image{(project.uploaded_images?.length || 0) !== 1 ? "s" : ""} uploaded
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {project.uploaded_images?.map((url, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: i * 0.04 }}
              className="group relative aspect-square rounded-2xl overflow-hidden border border-slate-200/70 dark:border-slate-700/60 bg-slate-50 dark:bg-slate-900/50 hover:shadow-lg transition-shadow cursor-pointer"
              onClick={() => setLightboxIndex(i)}
            >
              <Image src={url} alt={`Asset ${i + 1}`} fill className="object-cover group-hover:scale-105 transition-transform duration-500" />
              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center">
                <div className="w-10 h-10 rounded-full bg-white/90 dark:bg-slate-900/90 flex items-center justify-center opacity-0 group-hover:opacity-100 scale-75 group-hover:scale-100 transition-all shadow-sm">
                  <ZoomIn className="w-4 h-4 text-slate-700 dark:text-slate-200" />
                </div>
              </div>
              <button
                onClick={(e) => { e.stopPropagation(); deleteImage(i); }}
                className="absolute top-2 right-2 w-7 h-7 rounded-full bg-red-500/90 hover:bg-red-600 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all shadow-sm z-10"
                title="Remove image"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          ))}

          {/* Add more - wired to dropzone */}
          <div
            {...getRootProps()}
            className={`relative aspect-square rounded-2xl border-2 border-dashed ${
              isDragActive
                ? "border-pink-400 bg-pink-50/80 dark:border-pink-500/50 dark:bg-pink-500/[0.06]"
                : "border-slate-200 dark:border-slate-700 hover:border-pink-200 dark:hover:border-pink-500/30 hover:bg-pink-50/50 dark:hover:bg-pink-500/[0.03]"
            } flex flex-col items-center justify-center text-slate-400 hover:text-pink-500 transition-colors cursor-pointer group`}
          >
            <input {...getInputProps()} />
            {uploading ? (
              <>
                <Loader2 className="w-6 h-6 animate-spin mb-2 text-pink-500" />
                <span className="text-xs font-semibold text-pink-500">Uploading...</span>
              </>
            ) : (
              <>
                <div className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 group-hover:bg-pink-100 dark:group-hover:bg-pink-500/15 flex items-center justify-center mb-2 transition-colors">
                  <Upload className="w-4 h-4" />
                </div>
                <span className="text-xs font-semibold">{isDragActive ? "Drop here" : "Add more"}</span>
              </>
            )}
          </div>
        </div>
      </motion.div>

      {/* Brand Edit Dialog */}
      <Dialog open={editingBrand} onOpenChange={setEditingBrand}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-[family-name:var(--font-playfair)] italic">Edit Brand Data</DialogTitle>
          </DialogHeader>
          {editBrand && (
            <div className="space-y-4 mt-2">
              <div>
                <Label>Business Name</Label>
                <Input
                  value={editBrand.business_name || ""}
                  onChange={(e) => setEditBrand({ ...editBrand, business_name: e.target.value })}
                />
              </div>
              <div>
                <Label>Industry</Label>
                <Input
                  value={editBrand.industry || ""}
                  onChange={(e) => setEditBrand({ ...editBrand, industry: e.target.value })}
                />
              </div>
              <div>
                <Label>Product Description</Label>
                <Textarea
                  value={editBrand.product_description || ""}
                  onChange={(e) => setEditBrand({ ...editBrand, product_description: e.target.value })}
                  rows={3}
                />
              </div>
              <div>
                <Label>Target Audience</Label>
                <Input
                  value={editBrand.target_audience || ""}
                  onChange={(e) => setEditBrand({ ...editBrand, target_audience: e.target.value })}
                />
              </div>
              <div>
                <Label>Tone</Label>
                <Input
                  value={editBrand.tone || ""}
                  onChange={(e) => setEditBrand({ ...editBrand, tone: e.target.value })}
                />
              </div>
              <div>
                <Label>Mood / Style</Label>
                <Input
                  value={editBrand.mood || ""}
                  onChange={(e) => setEditBrand({ ...editBrand, mood: e.target.value })}
                />
              </div>
              <div>
                <Label>USPs (one per line)</Label>
                <Textarea
                  value={(editBrand.usps || []).join("\n")}
                  onChange={(e) => setEditBrand({ ...editBrand, usps: e.target.value.split("\n").filter(Boolean) })}
                  rows={4}
                />
              </div>
              <div>
                <Label>Colors (comma-separated hex codes)</Label>
                <Input
                  value={(editBrand.colors || []).join(", ")}
                  onChange={(e) => setEditBrand({ ...editBrand, colors: e.target.value.split(",").map((c) => c.trim()).filter(Boolean) })}
                />
                {editBrand.colors && editBrand.colors.length > 0 && (
                  <div className="flex gap-2 mt-2">
                    {editBrand.colors.map((color, i) => (
                      <div
                        key={i}
                        className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700"
                        style={{ backgroundColor: color }}
                        title={color}
                      />
                    ))}
                  </div>
                )}
              </div>
              <Button onClick={saveBrandEdit} className="w-full rounded-xl bg-gradient-to-r from-pink-500 to-pink-600 text-white h-11 font-semibold">
                Save Changes
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Image Lightbox */}
      <AnimatePresence>
        {lightboxIndex !== null && project.uploaded_images && (
          <ImageLightbox
            images={project.uploaded_images}
            activeIndex={lightboxIndex}
            onClose={() => setLightboxIndex(null)}
            onNavigate={setLightboxIndex}
          />
        )}
      </AnimatePresence>
    </motion.div>
  );
}
