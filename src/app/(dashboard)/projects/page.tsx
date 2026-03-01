"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Plus, FolderOpen, ArrowRight, Trash2, LayoutGrid } from "lucide-react";
import toast from "react-hot-toast";
import type { Project } from "@/types";

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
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

    const { error } = await supabase.from("projects").delete().eq("id", id);
    if (error) {
      toast.error(error.message);
    } else {
      setProjects(projects.filter((p) => p.id !== id));
      toast.success("Project deleted successfully");
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[80vh]">
        <div className="animate-spin w-10 h-10 border-4 border-pink-500 border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="relative min-h-[90vh] pb-32">
      {/* Top Header */}
      <div className="flex items-center justify-between mb-8 shrink-0">
        <div className="flex items-center gap-2 text-sm text-slate-500 font-medium">
          <Link href="/dashboard" className="hover:text-slate-900 dark:text-slate-50 transition-colors">Home</Link>
          <span>/</span>
          <span className="text-slate-900 dark:text-slate-50 flex items-center gap-1">
            <LayoutGrid className="w-4 h-4" /> Projects
          </span>
        </div>
      </div>

      {/* Hero Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12 relative">
        <div className="absolute -left-20 -top-20 w-64 h-64 bg-pink-200/20 rounded-full blur-3xl pointer-events-none -z-10" />

        <div>
          <h1 className="text-5xl font-semibold text-slate-900 dark:text-slate-50 font-[family-name:var(--font-playfair)] tracking-tight mb-3">
            Your <span className="italic">Projects</span>
          </h1>
          <p className="text-slate-500 flex items-center gap-2">
            Manage your brand profiles and marketing funnels
          </p>
        </div>

        <Link href="/projects/new">
          <Button className="rounded-full bg-pink-500 hover:bg-pink-600 text-white shadow-md shadow-pink-500/20 font-semibold transition-all">
            <Plus className="w-5 h-5 mr-2" />
            Create Project
          </Button>
        </Link>
      </div>

      {projects.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-32 text-center relative">
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-pink-100/30 rounded-full blur-[80px] pointer-events-none -z-10" />
          <div className="w-20 h-20 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center mb-6">
            <FolderOpen className="w-10 h-10 text-slate-400" />
          </div>
          <h3 className="text-2xl font-semibold text-slate-800 dark:text-slate-100 font-[family-name:var(--font-playfair)] italic mb-3">No projects found</h3>
          <p className="text-slate-500 max-w-sm mb-8">
            Get started by creating your first project and analyzing your brand&apos;s unique assets.
          </p>
          <Link href="/projects/new">
            <Button className="rounded-full bg-pink-500 hover:bg-pink-600 text-white shadow-md shadow-pink-500/20 font-semibold px-8 h-12 transition-all">
              <Plus className="w-5 h-5 mr-2" />
              Create Project
            </Button>
          </Link>
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {projects.map((project) => (
            <div key={project.id} className="card-soft p-6 group hover:-translate-y-1 hover:shadow-lg transition-all relative overflow-hidden flex flex-col h-full min-h-[220px]">
              <div className="absolute -right-10 -bottom-10 w-32 h-32 bg-pink-50 rounded-full -z-10 group-hover:scale-150 transition-transform duration-700" />

              <div className="flex items-start justify-between mb-4">
                <div>
                  <h3 className="text-xl font-bold text-slate-800 dark:text-slate-100 line-clamp-1 group-hover:text-pink-600 transition-colors">{project.name}</h3>
                  <p className="text-sm text-slate-500 font-medium mt-1 uppercase tracking-wide">
                    {project.brand_data?.industry || "Uncategorized"}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="opacity-0 group-hover:opacity-100 transition-opacity text-rose-400 hover:text-rose-600 hover:bg-rose-50 -mt-2 -mr-2"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    deleteProject(project.id);
                  }}
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>

              <div className="flex-1">
                <div className="flex flex-wrap gap-2 mb-4">
                  {project.brand_data?.tone && (
                    <Badge className="bg-purple-50 hover:bg-purple-100 text-purple-600 border-none shadow-none text-xs px-2.5 py-0.5 rounded-full font-medium">
                      {project.brand_data.tone}
                    </Badge>
                  )}
                  {project.brand_data?.mood && (
                    <Badge className="bg-pink-50 hover:bg-pink-100 text-pink-600 border-none shadow-none text-xs px-2.5 py-0.5 rounded-full font-medium">
                      {project.brand_data.mood}
                    </Badge>
                  )}
                </div>

                {project.brand_data?.colors && (
                  <div className="flex gap-1.5 mb-6">
                    {project.brand_data.colors.slice(0, 5).map((color) => (
                      <div
                        key={color}
                        className="w-6 h-6 rounded-full border border-slate-200 dark:border-slate-700/50 shadow-sm"
                        style={{ backgroundColor: color }}
                      />
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800/80 mt-auto">
                <span className="text-[11px] font-bold tracking-widest uppercase text-slate-400">
                  {project.uploaded_images?.length || 0} Assets
                </span>
                <Link href={`/projects/${project.id}`}>
                  <Button variant="ghost" className="text-pink-500 hover:text-pink-600 hover:bg-pink-50 rounded-full text-sm font-semibold h-9 px-4">
                    View Details <ArrowRight className="w-4 h-4 ml-1.5 group-hover:translate-x-1 transition-transform" />
                  </Button>
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
