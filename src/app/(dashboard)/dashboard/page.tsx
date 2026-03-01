"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import {
  FolderOpen,
  FileText,
  Sparkles,
  Megaphone,
  Users,
  Plus,
  ArrowRight,
  ChevronRight,
  Activity,
  TrendingUp,
  Clock,
  FolderKanban,
  Zap,
  MessageSquare,
  ExternalLink,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";

interface DashboardStats {
  projects: number;
  landingPages: number;
  creatives: number;
  leads: number;
  campaigns: number;
}

interface RecentProject {
  id: string;
  name: string;
  created_at: string;
  brand_data: { industry?: string; mood?: string } | null;
  uploaded_images: string[];
}

interface RecentLead {
  id: string;
  name: string;
  email: string;
  created_at: string;
}

interface RecentPage {
  id: string;
  title: string;
  slug: string;
  status: string;
  created_at: string;
}

export default function DashboardPage() {
  const supabase = createClient();
  const [stats, setStats] = useState<DashboardStats>({ projects: 0, landingPages: 0, creatives: 0, leads: 0, campaigns: 0 });
  const [recentProjects, setRecentProjects] = useState<RecentProject[]>([]);
  const [recentLeads, setRecentLeads] = useState<RecentLead[]>([]);
  const [recentPages, setRecentPages] = useState<RecentPage[]>([]);
  const [loading, setLoading] = useState(true);
  const [greeting, setGreeting] = useState("Welcome back");
  const [userName, setUserName] = useState("");

  useEffect(() => {
    const hour = new Date().getHours();
    if (hour < 12) setGreeting("Good morning");
    else if (hour < 18) setGreeting("Good afternoon");
    else setGreeting("Good evening");

    async function loadDashboard() {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          const { data: profile } = await supabase
            .from("profiles")
            .select("full_name")
            .eq("id", user.id)
            .single();
          setUserName(profile?.full_name || user.email?.split("@")[0] || "");
        }

        const [projectsRes, pagesRes, creativesRes, leadsRes, campaignsRes] = await Promise.all([
          supabase.from("projects").select("id, name, created_at, brand_data, uploaded_images").order("created_at", { ascending: false }).limit(5),
          supabase.from("landing_pages").select("id, title, slug, status, created_at").order("created_at", { ascending: false }).limit(5),
          supabase.from("ad_creatives").select("id", { count: "exact", head: true }),
          supabase.from("leads").select("id, name, email, created_at").order("created_at", { ascending: false }).limit(5),
          supabase.from("campaigns").select("id", { count: "exact", head: true }),
        ]);

        setStats({
          projects: projectsRes.data?.length || 0,
          landingPages: pagesRes.data?.length || 0,
          creatives: creativesRes.count || 0,
          leads: leadsRes.data?.length || 0,
          campaigns: campaignsRes.count || 0,
        });

        setRecentProjects(projectsRes.data || []);
        setRecentPages(pagesRes.data || []);
        setRecentLeads(leadsRes.data || []);
      } catch (err) {
        console.error("Dashboard load error:", err);
      } finally {
        setLoading(false);
      }
    }

    loadDashboard();
  }, [supabase]);

  const statCards = [
    { title: "Projects", value: stats.projects, icon: FolderKanban, color: "text-blue-500", bg: "bg-blue-50", ring: "ring-blue-500/10", href: "/projects" },
    { title: "Landing Pages", value: stats.landingPages, icon: FileText, color: "text-emerald-500", bg: "bg-emerald-50", ring: "ring-emerald-500/10", href: "/funnels" },
    { title: "Creatives", value: stats.creatives, icon: Sparkles, color: "text-violet-500", bg: "bg-violet-50", ring: "ring-violet-500/10", href: "/creatives" },
    { title: "Leads", value: stats.leads, icon: Users, color: "text-amber-500", bg: "bg-amber-50", ring: "ring-amber-500/10", href: "/leads" },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-full border-2 border-sky-500 border-t-transparent animate-spin" />
          <p className="text-sm text-slate-400 font-medium">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-[90vh] pb-16">
      {/* Hero Header */}
      <div className="mb-10">
        <div className="flex items-center gap-2 text-sm text-slate-400 font-medium mb-6">
          <span className="flex items-center gap-1.5"><FolderOpen className="w-3.5 h-3.5" /> Home</span>
          <span className="text-slate-300">/</span>
          <span className="text-slate-600">Overview</span>
        </div>

        <div className="flex items-end justify-between">
          <div>
            <h1 className="text-4xl font-semibold text-slate-900 font-[family-name:var(--font-playfair)] tracking-tight mb-1">
              {greeting}{userName ? ", " : "."}<span className="italic">{userName}</span>
            </h1>
            <p className="text-slate-400 text-lg">
              Here&apos;s an overview of your marketing workspace.
            </p>
          </div>
          <Link href="/projects/new">
            <Button className="bg-sky-500 hover:bg-sky-600 text-white rounded-xl px-5 h-11 shadow-md shadow-sky-500/20 hover:shadow-lg hover:shadow-sky-500/30 transition-all">
              <Plus className="w-4 h-4 mr-2" />
              New Project
            </Button>
          </Link>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
        {statCards.map((stat, i) => (
          <Link key={i} href={stat.href}>
            <div className="bg-white rounded-2xl p-5 border border-slate-100/80 shadow-[0_1px_3px_rgba(0,0,0,0.04)] hover:shadow-[0_8px_30px_-8px_rgba(0,0,0,0.08)] hover:-translate-y-0.5 transition-all duration-300 group cursor-pointer">
              <div className="flex items-center justify-between mb-4">
                <div className={`w-10 h-10 rounded-xl ${stat.bg} ${stat.color} ring-1 ${stat.ring} flex items-center justify-center`}>
                  <stat.icon className="w-5 h-5" />
                </div>
                <ChevronRight className="w-4 h-4 text-slate-200 group-hover:text-slate-400 group-hover:translate-x-0.5 transition-all" />
              </div>
              <p className="text-3xl font-bold text-slate-800 tabular-nums">{stat.value}</p>
              <p className="text-sm font-medium text-slate-400 mt-0.5">{stat.title}</p>
            </div>
          </Link>
        ))}
      </div>

      {/* Quick Actions Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-8">
        {/* Start New Project - Primary CTA */}
        <Link href="/projects/new" className="block md:col-span-2">
          <div className="bg-white rounded-2xl p-7 border border-slate-100/80 shadow-[0_1px_3px_rgba(0,0,0,0.04)] h-full flex flex-col justify-between group hover:shadow-[0_20px_60px_-15px_rgba(14,165,233,0.12)] transition-all duration-300 overflow-hidden relative">
            <div className="absolute -right-24 -top-24 w-72 h-72 bg-gradient-to-br from-sky-400/5 to-blue-600/5 rounded-full blur-3xl group-hover:from-sky-400/10 group-hover:to-blue-600/10 transition-all duration-500" />

            <div className="flex items-start justify-between relative z-10">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-sky-400 to-blue-600 flex items-center justify-center shadow-md shadow-sky-500/20">
                <Plus className="w-5 h-5 text-white" />
              </div>
              <span className="px-3 py-1 bg-sky-50 text-sky-600 text-[10px] font-bold rounded-lg border border-sky-100 uppercase tracking-widest">
                Recommended
              </span>
            </div>

            <div className="mt-10 relative z-10">
              <h3 className="text-xl font-semibold text-slate-800 font-[family-name:var(--font-playfair)] italic mb-1.5 group-hover:text-sky-600 transition-colors">
                Start a New Project
              </h3>
              <p className="text-slate-400 text-sm max-w-md">
                Upload your product images and let AI analyze your brand, generate landing pages, ad creatives, and campaigns.
              </p>
            </div>
          </div>
        </Link>

        {/* Quick Links */}
        <div className="flex flex-col gap-5">
          <Link href="/chat" className="block flex-1">
            <div className="bg-white rounded-2xl p-5 border border-slate-100/80 shadow-[0_1px_3px_rgba(0,0,0,0.04)] h-full flex flex-col justify-center group hover:border-violet-100 hover:shadow-[0_8px_30px_-8px_rgba(139,92,246,0.08)] transition-all duration-300">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-9 h-9 rounded-xl bg-violet-50 ring-1 ring-violet-500/10 flex items-center justify-center group-hover:bg-violet-100 transition-colors">
                  <MessageSquare className="w-4 h-4 text-violet-500" />
                </div>
                <h3 className="font-semibold text-slate-800 text-[15px]">AI Chat</h3>
              </div>
              <p className="text-xs text-slate-400 font-medium">Ask your brand strategist anything</p>
            </div>
          </Link>

          <Link href="/analytics" className="block flex-1">
            <div className="bg-white rounded-2xl p-5 border border-slate-100/80 shadow-[0_1px_3px_rgba(0,0,0,0.04)] h-full flex flex-col justify-center group hover:border-emerald-100 hover:shadow-[0_8px_30px_-8px_rgba(16,185,129,0.08)] transition-all duration-300">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 ring-1 ring-emerald-500/10 flex items-center justify-center group-hover:bg-emerald-100 transition-colors">
                  <TrendingUp className="w-4 h-4 text-emerald-500" />
                </div>
                <h3 className="font-semibold text-slate-800 text-[15px]">Analytics</h3>
              </div>
              <p className="text-xs text-slate-400 font-medium">Track performance & conversions</p>
            </div>
          </Link>
        </div>
      </div>

      {/* Bottom Grid: Recent Activity + Recent Projects */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        {/* Recent Activity */}
        <div className="lg:col-span-3 bg-white rounded-2xl border border-slate-100/80 shadow-[0_1px_3px_rgba(0,0,0,0.04)] overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-50">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-slate-400" />
              <h2 className="text-base font-semibold text-slate-800">Recent Activity</h2>
            </div>
            <Link href="/analytics">
              <Button variant="ghost" size="sm" className="text-slate-400 hover:text-slate-600 rounded-lg text-xs h-8">
                View all <ArrowRight className="ml-1 w-3 h-3" />
              </Button>
            </Link>
          </div>

          {recentLeads.length > 0 || recentPages.length > 0 ? (
            <div className="divide-y divide-slate-50">
              {recentPages.map((page) => (
                <div key={page.id} className="flex items-center gap-4 px-6 py-3.5 hover:bg-slate-50/50 transition-colors">
                  <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center flex-shrink-0">
                    <FileText className="w-4 h-4 text-emerald-500" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-700 truncate">
                      Landing page <span className="font-semibold">&ldquo;{page.title}&rdquo;</span> created
                    </p>
                    <p className="text-xs text-slate-400 flex items-center gap-1 mt-0.5">
                      <Clock className="w-3 h-3" />
                      {formatDistanceToNow(new Date(page.created_at), { addSuffix: true })}
                    </p>
                  </div>
                  <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-md ${page.status === "published" ? "bg-emerald-50 text-emerald-600" : "bg-slate-100 text-slate-500"}`}>
                    {page.status}
                  </span>
                </div>
              ))}
              {recentLeads.map((lead) => (
                <div key={lead.id} className="flex items-center gap-4 px-6 py-3.5 hover:bg-slate-50/50 transition-colors">
                  <div className="w-8 h-8 rounded-lg bg-amber-50 flex items-center justify-center flex-shrink-0">
                    <Users className="w-4 h-4 text-amber-500" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-700 truncate">
                      New lead <span className="font-semibold">{lead.name}</span> captured
                    </p>
                    <p className="text-xs text-slate-400 flex items-center gap-1 mt-0.5">
                      <Clock className="w-3 h-3" />
                      {formatDistanceToNow(new Date(lead.created_at), { addSuffix: true })}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="w-14 h-14 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-center mb-3">
                <Activity className="w-6 h-6 text-slate-200" />
              </div>
              <p className="text-slate-400 font-medium">No activity yet</p>
              <p className="text-slate-300 text-sm mt-0.5">Start a project to see actions appear here.</p>
            </div>
          )}
        </div>

        {/* Recent Projects */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-100/80 shadow-[0_1px_3px_rgba(0,0,0,0.04)] overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-50">
            <div className="flex items-center gap-2">
              <FolderKanban className="w-4 h-4 text-slate-400" />
              <h2 className="text-base font-semibold text-slate-800">Projects</h2>
            </div>
            <Link href="/projects">
              <Button variant="ghost" size="sm" className="text-slate-400 hover:text-slate-600 rounded-lg text-xs h-8">
                All <ArrowRight className="ml-1 w-3 h-3" />
              </Button>
            </Link>
          </div>

          {recentProjects.length > 0 ? (
            <div className="divide-y divide-slate-50">
              {recentProjects.slice(0, 4).map((project) => (
                <Link key={project.id} href={`/projects/${project.id}`}>
                  <div className="flex items-center gap-3 px-6 py-3.5 hover:bg-slate-50/50 transition-colors cursor-pointer">
                    <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-sky-50 to-blue-50 ring-1 ring-sky-500/10 flex items-center justify-center flex-shrink-0">
                      <FolderKanban className="w-4 h-4 text-sky-500" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-slate-700 truncate">{project.name}</p>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {project.brand_data?.industry || "No industry"} &middot; {project.uploaded_images?.length || 0} assets
                      </p>
                    </div>
                    <ExternalLink className="w-3.5 h-3.5 text-slate-200" />
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-14 text-center px-6">
              <div className="w-14 h-14 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-center mb-3">
                <FolderKanban className="w-6 h-6 text-slate-200" />
              </div>
              <p className="text-slate-400 font-medium">No projects yet</p>
              <p className="text-slate-300 text-sm mt-0.5 mb-4">Create your first project to get started.</p>
              <Link href="/projects/new">
                <Button variant="outline" size="sm" className="rounded-xl border-sky-200 text-sky-600 hover:bg-sky-50 text-xs">
                  <Plus className="w-3 h-3 mr-1.5" /> Create Project
                </Button>
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
