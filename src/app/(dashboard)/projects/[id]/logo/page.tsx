"use client";

import { useEffect, useState, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { createClient } from "@/lib/supabase/client";
import { motion, Variants } from "framer-motion";
import { LayoutGrid, ChevronRight, ArrowLeft, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LogoMaker } from "@/components/logo-maker/logo-maker";
import toast from "react-hot-toast";
import type { Project } from "@/types";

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

function SkeletonPulse({ className }: { className?: string }) {
  return <div className={`animate-pulse rounded-xl bg-slate-200/70 dark:bg-slate-800/70 ${className || ""}`} />;
}

export default function LogoMakerPage() {
  const { id } = useParams();
  const router = useRouter();
  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const supabase = useMemo(() => createClient(), []);

  useEffect(() => {
    async function load() {
      const { data, error } = await supabase
        .from("projects")
        .select("*")
        .eq("id", id)
        .single();

      if (error || !data) {
        toast.error("Project not found");
        router.push("/projects");
        return;
      }
      setProject(data);
      setLoading(false);
    }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  function handleLogoSaved(logoUrl: string) {
    if (project) {
      setProject({
        ...project,
        brand_data: { ...project.brand_data!, logo_url: logoUrl },
      });
    }
  }

  if (loading || !project) {
    return (
      <div className="relative min-h-[90vh] pb-32">
        <SkeletonPulse className="w-48 h-4 mb-8" />
        <SkeletonPulse className="w-80 h-12 mb-6" />
        <SkeletonPulse className="h-96 rounded-3xl" />
      </div>
    );
  }

  return (
    <motion.div
      className="relative min-h-[90vh] pb-32"
      variants={containerVariants}
      initial="hidden"
      animate="show"
    >
      {/* Ambient light */}
      <div className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-violet-100/40 via-transparent to-transparent opacity-60 dark:from-violet-500/[0.07] dark:via-transparent dark:to-transparent dark:opacity-100" />

      {/* Breadcrumb */}
      <motion.div variants={itemVariants} className="flex items-center gap-2 text-sm text-slate-400 font-medium mb-8">
        <Link href="/dashboard" className="hover:text-slate-700 dark:hover:text-slate-200 transition-colors">Home</Link>
        <span className="text-slate-300 dark:text-slate-600">/</span>
        <Link href="/projects" className="hover:text-slate-700 dark:hover:text-slate-200 transition-colors flex items-center gap-1">
          <LayoutGrid className="w-3.5 h-3.5" /> Projects
        </Link>
        <span className="text-slate-300 dark:text-slate-600">/</span>
        <Link href={`/projects/${project.id}`} className="hover:text-slate-700 dark:hover:text-slate-200 transition-colors">
          {project.name}
        </Link>
        <span className="text-slate-300 dark:text-slate-600">/</span>
        <span className="text-slate-700 dark:text-slate-200">Logo Maker</span>
      </motion.div>

      {/* Header */}
      <motion.div variants={itemVariants} className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
        <div>
          <Link
            href={`/projects/${project.id}`}
            className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-pink-500 transition-colors mb-3"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to project
          </Link>
          <h1 className="text-3xl md:text-4xl font-semibold text-slate-900 dark:text-slate-50 font-[family-name:var(--font-playfair)] tracking-tight">
            Logo <span className="italic">Maker</span>
          </h1>
          <p className="text-slate-500 mt-1">
            Create and customize a logo for <span className="font-medium text-slate-700 dark:text-slate-300">{project.name}</span>
          </p>
        </div>

        {(project.logo_url || project.brand_data?.logo_url) && (
          <div className="flex items-center gap-3 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 rounded-2xl px-4 py-3">
            <div className="w-10 h-10 rounded-xl overflow-hidden border border-emerald-200 dark:border-emerald-500/30 bg-white">
              <Image src={(project.logo_url || project.brand_data?.logo_url)!} alt="Current logo" width={40} height={40} className="object-contain w-full h-full" />
            </div>
            <div>
              <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                <Check className="w-3 h-3" /> Current Logo
              </p>
              <p className="text-[11px] text-emerald-600/70 dark:text-emerald-400/60">Active across all sources</p>
            </div>
          </div>
        )}
      </motion.div>

      {/* Logo Maker */}
      <motion.div variants={itemVariants}>
        <LogoMaker project={project} onLogoSaved={handleLogoSaved} />
      </motion.div>
    </motion.div>
  );
}
