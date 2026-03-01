"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  FileText,
  Sparkles,
  Megaphone,
  Check,
  ArrowRight,
  FolderOpen,
  ChevronRight,
  LayoutGrid
} from "lucide-react";
import toast from "react-hot-toast";
import type { Project } from "@/types";

export default function ProjectDetailPage() {
  const { id } = useParams();
  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();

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
      }
      setLoading(false);
    }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[80vh]">
        <div className="animate-spin w-10 h-10 border-4 border-pink-500 border-t-transparent rounded-full" />
      </div>
    );
  }

  if (!project) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] text-center">
        <FolderOpen className="w-16 h-16 text-slate-200 mb-4" />
        <h2 className="text-2xl font-semibold text-slate-800 dark:text-slate-100 font-[family-name:var(--font-playfair)] italic">Project not found</h2>
        <p className="text-slate-500 mt-2">The project you are looking for does not exist.</p>
        <Link href="/dashboard" className="mt-6 text-pink-500 font-medium hover:text-pink-600 transition-colors flex items-center gap-1">
          Return to Dashboard <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  const brand = project.brand_data;

  return (
    <div className="relative min-h-[90vh] pb-32">
      {/* Top Header */}
      <div className="flex items-center justify-between mb-8 shrink-0">
        <div className="flex items-center gap-2 text-sm text-slate-500 font-medium">
          <Link href="/dashboard" className="hover:text-slate-900 dark:text-slate-50 transition-colors">Home</Link>
          <span>/</span>
          <span className="text-slate-900 dark:text-slate-50 flex items-center gap-1">
            <LayoutGrid className="w-4 h-4" /> {project.name}
          </span>
        </div>
      </div>

      {/* Hero Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12 relative">
        <div className="absolute -left-20 -top-20 w-64 h-64 bg-pink-200/20 rounded-full blur-3xl pointer-events-none -z-10" />

        <div>
          <h1 className="text-5xl font-semibold text-slate-900 dark:text-slate-50 font-[family-name:var(--font-playfair)] tracking-tight mb-3">
            {project.name.split(' ').map((word, i) => i === 0 ? <span key={i} className="italic">{word} </span> : word + ' ')}
          </h1>
          {brand ? (
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="bg-pink-50 text-pink-600 border border-pink-100 shadow-none hover:bg-pink-100 rounded-full px-3">{brand.industry}</Badge>
              <Badge className="bg-purple-50 text-purple-600 border border-purple-100 shadow-none hover:bg-purple-100 rounded-full px-3">{brand.tone} tone</Badge>
            </div>
          ) : (
            <p className="text-slate-500">Project details loading...</p>
          )}
        </div>

        <div className="flex gap-3">
          <Link href={`/funnels?project=${project.id}`}>
            <Button className="rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:bg-slate-900/50 font-semibold shadow-sm transition-all">
              Create Page
            </Button>
          </Link>
          <Link href={`/campaigns?project=${project.id}`}>
            <Button className="rounded-full bg-pink-500 hover:bg-pink-600 text-white shadow-md shadow-pink-500/20 font-semibold transition-all">
              Launch Campaign <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          </Link>
        </div>
      </div>

      {/* Quick Action Bento */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <Link href={`/funnels?project=${project.id}`} className="block">
          <div className="card-soft p-6 flex flex-col justify-between group hover:-translate-y-1 hover:shadow-lg transition-all h-full min-h-[160px] relative overflow-hidden">
            <div className="absolute -right-4 -bottom-4 w-24 h-24 bg-pink-50 rounded-full -z-10 group-hover:scale-150 transition-transform duration-500" />
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 rounded-2xl bg-pink-100 flex items-center justify-center">
                <FileText className="w-6 h-6 text-pink-600" />
              </div>
              <ChevronRight className="w-5 h-5 text-slate-300 group-hover:text-pink-500 group-hover:translate-x-1 transition-all" />
            </div>
            <div>
              <h3 className="font-bold text-slate-800 dark:text-slate-100 text-lg">Landing Pages</h3>
              <p className="text-sm text-slate-500 font-medium">Generate AI layouts</p>
            </div>
          </div>
        </Link>
        <Link href={`/creatives?project=${project.id}`} className="block">
          <div className="card-soft p-6 flex flex-col justify-between group hover:-translate-y-1 hover:shadow-lg transition-all h-full min-h-[160px] relative overflow-hidden">
            <div className="absolute -right-4 -bottom-4 w-24 h-24 bg-purple-50 rounded-full -z-10 group-hover:scale-150 transition-transform duration-500" />
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 rounded-2xl bg-purple-100 flex items-center justify-center">
                <Sparkles className="w-6 h-6 text-purple-600" />
              </div>
              <ChevronRight className="w-5 h-5 text-slate-300 group-hover:text-purple-500 group-hover:translate-x-1 transition-all" />
            </div>
            <div>
              <h3 className="font-bold text-slate-800 dark:text-slate-100 text-lg">Ad Creatives</h3>
              <p className="text-sm text-slate-500 font-medium">Generate visual assets</p>
            </div>
          </div>
        </Link>
        <Link href={`/campaigns?project=${project.id}`} className="block">
          <div className="card-soft p-6 flex flex-col justify-between group hover:-translate-y-1 hover:shadow-lg transition-all h-full min-h-[160px] relative overflow-hidden">
            <div className="absolute -right-4 -bottom-4 w-24 h-24 bg-orange-50 rounded-full -z-10 group-hover:scale-150 transition-transform duration-500" />
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 rounded-2xl bg-orange-100 flex items-center justify-center">
                <Megaphone className="w-6 h-6 text-orange-600" />
              </div>
              <ChevronRight className="w-5 h-5 text-slate-300 group-hover:text-orange-500 group-hover:translate-x-1 transition-all" />
            </div>
            <div>
              <h3 className="font-bold text-slate-800 dark:text-slate-100 text-lg">Campaigns</h3>
              <p className="text-sm text-slate-500 font-medium">Publish and track</p>
            </div>
          </div>
        </Link>
      </div>

      {brand && (
        <div className="bento-card mb-8 overflow-hidden">
          <div className="p-8 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-900/50/50">
            <div>
              <h2 className="text-2xl font-semibold text-slate-800 dark:text-slate-100 font-[family-name:var(--font-playfair)] italic tracking-tight">Brand Identity</h2>
              <p className="text-slate-500 font-medium mt-1 text-sm">AI-extracted core insights</p>
            </div>
          </div>

          <div className="p-8 grid md:grid-cols-2 gap-12">
            <div className="space-y-6">
              <div>
                <h4 className="text-[11px] font-bold uppercase tracking-widest text-slate-400 mb-2">Target Audience</h4>
                <p className="text-slate-800 dark:text-slate-100 font-medium leading-relaxed">{brand.target_audience}</p>
              </div>
              <div>
                <h4 className="text-[11px] font-bold uppercase tracking-widest text-slate-400 mb-2">Vibe & Mood</h4>
                <p className="text-slate-800 dark:text-slate-100 font-medium leading-relaxed">{brand.mood}</p>
              </div>
              <div>
                <h4 className="text-[11px] font-bold uppercase tracking-widest text-slate-400 mb-2">Description</h4>
                <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed">{brand.product_description}</p>
              </div>
            </div>

            <div className="space-y-8">
              {brand.usps && brand.usps.length > 0 && (
                <div>
                  <h4 className="text-[11px] font-bold uppercase tracking-widest text-slate-400 mb-4">Unique Selling Points</h4>
                  <ul className="space-y-3">
                    {brand.usps.map((usp, i) => (
                      <li key={i} className="flex items-start gap-3">
                        <div className="mt-0.5 min-w-5 w-5 h-5 rounded-full bg-green-100 flex items-center justify-center">
                          <Check className="w-3 h-3 text-green-600" />
                        </div>
                        <span className="text-slate-700 dark:text-slate-200 text-sm font-medium leading-relaxed">{usp}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {brand.colors && brand.colors.length > 0 && (
                <div>
                  <h4 className="text-[11px] font-bold uppercase tracking-widest text-slate-400 mb-4">Color Palette</h4>
                  <div className="flex gap-4">
                    {brand.colors.map(color => (
                      <div key={color} className="flex flex-col items-center gap-2 group cursor-pointer">
                        <div
                          className="w-14 h-14 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700/50 group-hover:scale-110 transition-transform"
                          style={{ backgroundColor: color }}
                        />
                        <span className="text-[10px] font-mono font-medium text-slate-400 group-hover:text-slate-600 dark:text-slate-300 uppercase transition-colors">{color}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {project.uploaded_images && project.uploaded_images.length > 0 && (
        <div className="card-soft p-8">
          <div className="mb-6 flex items-end justify-between">
            <div>
              <h2 className="text-xl font-semibold text-slate-800 dark:text-slate-100 font-[family-name:var(--font-playfair)] italic">Brand Assets</h2>
              <p className="text-sm font-medium text-slate-500 mt-1">Uploaded images anchoring the brand.</p>
            </div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {project.uploaded_images.map((url, i) => (
              <div key={i} className="group relative aspect-square rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700/60 bg-slate-50 dark:bg-slate-900/50 hover:shadow-md transition-shadow">
                <Image src={url} alt={`Asset ${i}`} fill className="object-cover group-hover:scale-105 transition-transform duration-500" />
                <div className="absolute inset-0 bg-black/5 opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
            ))}
            <div className="relative aspect-square rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-700 flex flex-col items-center justify-center text-slate-400 hover:text-pink-500 hover:border-pink-200 hover:bg-pink-50/50 transition-colors cursor-pointer group">
              <div className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 group-hover:bg-pink-100 flex items-center justify-center mb-2 transition-colors">
                <Sparkles className="w-4 h-4" />
              </div>
              <span className="text-xs font-semibold">Add more</span>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
