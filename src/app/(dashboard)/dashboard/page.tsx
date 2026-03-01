"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence, Variants } from "framer-motion";
import {
  FolderOpen,
  FileText,
  Sparkles,
  Users,
  Plus,
  ArrowRight,
  ChevronRight,
  Activity,
  TrendingUp,
  Clock,
  FolderKanban,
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

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
      delayChildren: 0.1,
    }
  }
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 300, damping: 24 } }
};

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
    { title: "Projects", value: stats.projects, icon: FolderKanban, color: "text-pink-500", bg: "bg-pink-500/10", glow: "group-hover:shadow-[0_0_30px_-5px_var(--color-pink-500)]", ring: "ring-pink-500/20", href: "/projects" },
    { title: "Landing Pages", value: stats.landingPages, icon: FileText, color: "text-emerald-500", bg: "bg-emerald-500/10", glow: "group-hover:shadow-[0_0_30px_-5px_var(--color-emerald-500)]", ring: "ring-emerald-500/20", href: "/funnels" },
    { title: "Creatives", value: stats.creatives, icon: Sparkles, color: "text-violet-500", bg: "bg-violet-500/10", glow: "group-hover:shadow-[0_0_30px_-5px_var(--color-violet-500)]", ring: "ring-violet-500/20", href: "/creatives" },
    { title: "Leads", value: stats.leads, icon: Users, color: "text-amber-500", bg: "bg-amber-500/10", glow: "group-hover:shadow-[0_0_30px_-5px_var(--color-amber-500)]", ring: "ring-amber-500/20", href: "/leads" },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, repeat: Infinity, repeatType: "reverse" }}
          className="flex flex-col items-center gap-4"
        >
          <div className="relative w-12 h-12">
            <div className="absolute inset-0 rounded-full border-2 border-slate-200 dark:border-slate-700" />
            <div className="absolute inset-0 rounded-full border-2 border-pink-500 border-t-transparent animate-spin" />
          </div>
          <p className="text-sm text-slate-400 font-medium tracking-wide">Loading workspace...</p>
        </motion.div>
      </div>
    );
  }

  return (
    <motion.div
      className="relative min-h-[90vh] pb-16"
      variants={containerVariants}
      initial="hidden"
      animate="show"
    >
      {/* Background ambient light */}
      <div className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-pink-100/40 via-transparent to-transparent opacity-60" />

      {/* Hero Header */}
      <motion.div variants={itemVariants} className="mb-10">
        <div className="flex items-center gap-2 text-sm text-slate-400 font-medium mb-6">
          <span className="flex items-center gap-1.5"><FolderOpen className="w-3.5 h-3.5" /> Home</span>
          <span className="text-slate-300">/</span>
          <span className="text-slate-600 dark:text-slate-300">Overview</span>
        </div>

        <div className="flex items-end justify-between">
          <div>
            <h1 className="text-4xl font-semibold text-slate-900 dark:text-slate-50 font-[family-name:var(--font-playfair)] tracking-tight mb-2">
              {greeting}{userName ? ", " : "."}
              <motion.span
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.3 }}
                className="italic bg-clip-text text-transparent bg-gradient-to-r from-pink-500 to-violet-500 ml-1"
              >
                {userName}
              </motion.span>
            </h1>
            <p className="text-slate-500 text-lg">
              Here&apos;s an overview of your marketing workspace.
            </p>
          </div>
          <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
            <Link href="/projects/new">
              <Button className="bg-gradient-to-r from-pink-500 to-pink-600 hover:from-pink-600 hover:to-pink-700 text-white rounded-xl px-5 h-11 shadow-lg shadow-pink-500/25 transition-all border-0">
                <Plus className="w-4 h-4 mr-2" />
                New Project
              </Button>
            </Link>
          </motion.div>
        </div>
      </motion.div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
        {statCards.map((stat, i) => (
          <Link key={i} href={stat.href}>
            <motion.div
              variants={itemVariants}
              whileHover={{ y: -5 }}
              className={`bg-white dark:bg-slate-900/80 backdrop-blur-xl rounded-2xl p-5 border border-slate-100 dark:border-slate-800/80 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] transition-all duration-300 group cursor-pointer overflow-hidden relative ${stat.glow}`}
              style={{ "--color-pink-500": "rgba(236, 72, 153, 0.2)", "--color-emerald-500": "rgba(16, 185, 129, 0.2)", "--color-violet-500": "rgba(139, 92, 246, 0.2)", "--color-amber-500": "rgba(245, 158, 11, 0.2)" } as React.CSSProperties}
            >
              <div className="absolute -right-6 -top-6 w-24 h-24 bg-gradient-to-br from-white to-transparent opacity-50 rounded-full blur-2xl group-hover:scale-150 transition-transform duration-700" />

              <div className="flex items-center justify-between mb-4 relative z-10">
                <div className={`w-11 h-11 rounded-xl ${stat.bg} ${stat.color} ring-1 ${stat.ring} flex items-center justify-center transform group-hover:rotate-12 transition-transform duration-300`}>
                  <stat.icon className="w-5 h-5" />
                </div>
                <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-slate-600 dark:text-slate-300 group-hover:translate-x-1 transition-all" />
              </div>
              <motion.p
                initial={{ opacity: 0, scale: 0.5 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.5, delay: 0.2 + (i * 0.1) }}
                className="text-4xl font-bold text-slate-800 dark:text-slate-100 tabular-nums relative z-10"
              >
                {stat.value}
              </motion.p>
              <p className="text-sm font-medium text-slate-500 mt-1 relative z-10">{stat.title}</p>
            </motion.div>
          </Link>
        ))}
      </div>

      {/* Quick Actions Row */}
      <motion.div variants={itemVariants} className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-8">
        {/* Start New Project - Primary CTA */}
        <Link href="/projects/new" className="block md:col-span-2">
          <motion.div
            whileHover={{ scale: 1.01 }}
            className="bg-slate-900 rounded-2xl p-8 border border-slate-800 shadow-xl h-full flex flex-col justify-between group overflow-hidden relative"
          >
            {/* Animated Background blobs */}
            <div className="absolute -right-20 -top-20 w-80 h-80 bg-pink-500/30 rounded-full blur-3xl group-hover:bg-pink-500/40 transition-colors duration-700" />
            <div className="absolute -left-20 -bottom-20 w-80 h-80 bg-violet-500/30 rounded-full blur-3xl group-hover:bg-violet-500/40 transition-colors duration-700" />

            <div className="flex items-start justify-between relative z-10">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-pink-500 to-violet-500 flex items-center justify-center shadow-lg shadow-pink-500/30 group-hover:rotate-90 transition-transform duration-500">
                <Plus className="w-6 h-6 text-white" />
              </div>
              <span className="px-3 py-1 bg-white dark:bg-slate-900/10 text-white/90 backdrop-blur-md text-[10px] font-bold rounded-full border border-white/10 uppercase tracking-widest shadow-sm">
                Recommended
              </span>
            </div>

            <div className="mt-12 relative z-10">
              <h3 className="text-2xl font-semibold text-white font-[family-name:var(--font-playfair)] italic mb-2 group-hover:text-pink-300 transition-colors">
                Start a New Project
              </h3>
              <p className="text-slate-300 text-sm max-w-md leading-relaxed">
                Upload your product images and let our AI architect analyze your brand, generate stunning landing pages, ad creatives, and high-converting campaigns.
              </p>
            </div>
          </motion.div>
        </Link>

        {/* Quick Links */}
        <div className="flex flex-col gap-5">
          <Link href="/chat" className="block flex-1">
            <motion.div
              whileHover={{ x: 5 }}
              className="bg-white dark:bg-slate-900/90 backdrop-blur-xl rounded-2xl p-6 border border-slate-100 dark:border-slate-800/80 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] h-full flex flex-col justify-center group hover:border-violet-200 hover:shadow-[0_8px_30px_-8px_rgba(139,92,246,0.15)] transition-all duration-300 relative overflow-hidden"
            >
              <div className="absolute inset-0 bg-gradient-to-r from-violet-50/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
              <div className="flex items-center gap-4 mb-3 relative z-10">
                <div className="w-10 h-10 rounded-xl bg-violet-100 ring-1 ring-violet-500/10 flex items-center justify-center group-hover:bg-violet-500 group-hover:text-white transition-colors duration-300 text-violet-600">
                  <MessageSquare className="w-4 h-4" />
                </div>
                <h3 className="font-semibold text-slate-800 dark:text-slate-100 text-[16px]">AI Brand Chat</h3>
              </div>
              <p className="text-sm text-slate-500 font-medium relative z-10">Ask your strategist anything</p>
            </motion.div>
          </Link>

          <Link href="/analytics" className="block flex-1">
            <motion.div
              whileHover={{ x: 5 }}
              className="bg-white dark:bg-slate-900/90 backdrop-blur-xl rounded-2xl p-6 border border-slate-100 dark:border-slate-800/80 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] h-full flex flex-col justify-center group hover:border-emerald-200 hover:shadow-[0_8px_30px_-8px_rgba(16,185,129,0.15)] transition-all duration-300 relative overflow-hidden"
            >
              <div className="absolute inset-0 bg-gradient-to-r from-emerald-50/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
              <div className="flex items-center gap-4 mb-3 relative z-10">
                <div className="w-10 h-10 rounded-xl bg-emerald-100 ring-1 ring-emerald-500/10 flex items-center justify-center group-hover:bg-emerald-500 group-hover:text-white transition-colors duration-300 text-emerald-600">
                  <TrendingUp className="w-4 h-4" />
                </div>
                <h3 className="font-semibold text-slate-800 dark:text-slate-100 text-[16px]">Analytics</h3>
              </div>
              <p className="text-sm text-slate-500 font-medium relative z-10">Track performance metrics</p>
            </motion.div>
          </Link>
        </div>
      </motion.div>

      {/* Bottom Grid: Recent Activity + Recent Projects */}
      <motion.div variants={itemVariants} className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        {/* Recent Activity */}
        <div className="lg:col-span-3 bg-white dark:bg-slate-900/90 backdrop-blur-xl rounded-2xl border border-slate-100 dark:border-slate-800/80 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] overflow-hidden flex flex-col">
          <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <div className="p-1.5 bg-slate-100 dark:bg-slate-800 rounded-lg">
                <Activity className="w-4 h-4 text-slate-600 dark:text-slate-300" />
              </div>
              <h2 className="text-base font-semibold text-slate-800 dark:text-slate-100">Recent Activity</h2>
            </div>
            <Link href="/analytics">
              <Button variant="ghost" size="sm" className="text-slate-500 hover:text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:bg-slate-800 rounded-lg text-xs h-8">
                View all <ArrowRight className="ml-1.5 w-3.5 h-3.5" />
              </Button>
            </Link>
          </div>

          {recentLeads.length > 0 || recentPages.length > 0 ? (
            <div className="divide-y divide-slate-100/50 dark:divide-slate-800/50 flex-1 overflow-y-auto max-h-[400px]">
              <AnimatePresence>
                {recentPages.map((page, idx) => (
                  <motion.div
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: idx * 0.05 }}
                    key={page.id}
                    className="flex items-center gap-4 px-6 py-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors group cursor-default"
                  >
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 flex items-center justify-center flex-shrink-0 group-hover:scale-110 transition-transform">
                      <FileText className="w-4 h-4 text-emerald-500" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-700 dark:text-slate-200 truncate">
                        Landing page <span className="font-semibold text-slate-900 dark:text-slate-50">&ldquo;{page.title}&rdquo;</span> created
                      </p>
                      <p className="text-xs text-slate-400 flex items-center gap-1.5 mt-1">
                        <Clock className="w-3 h-3" />
                        {formatDistanceToNow(new Date(page.created_at), { addSuffix: true })}
                      </p>
                    </div>
                    <span className={`text-[10px] font-bold uppercase px-2.5 py-1 rounded-md tracking-wider ${page.status === "published" ? "bg-emerald-100/50 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/30" : "bg-slate-100 dark:bg-slate-800 text-slate-500 border border-slate-200 dark:border-slate-700"}`}>
                      {page.status}
                    </span>
                  </motion.div>
                ))}
                {recentLeads.map((lead, idx) => (
                  <motion.div
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: (recentPages.length + idx) * 0.05 }}
                    key={lead.id}
                    className="flex items-center gap-4 px-6 py-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors group cursor-default"
                  >
                    <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-500/10 flex items-center justify-center flex-shrink-0 group-hover:scale-110 transition-transform">
                      <Users className="w-4 h-4 text-amber-500" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-700 dark:text-slate-200 truncate">
                        New lead <span className="font-semibold text-slate-900 dark:text-slate-50">{lead.name}</span> captured
                      </p>
                      <p className="text-xs text-slate-400 flex items-center gap-1.5 mt-1">
                        <Clock className="w-3 h-3" />
                        {formatDistanceToNow(new Date(lead.created_at), { addSuffix: true })}
                      </p>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-20 text-center flex-1">
              <div className="w-16 h-16 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-800 flex items-center justify-center mb-4 relative">
                <div className="absolute inset-0 bg-slate-200/50 dark:bg-slate-700/50 rounded-2xl animate-pulse" />
                <Activity className="w-7 h-7 text-slate-300 dark:text-slate-600 relative z-10" />
              </div>
              <p className="text-slate-500 dark:text-slate-400 font-semibold">No activity yet</p>
              <p className="text-slate-400 dark:text-slate-500 text-sm mt-1 max-w-[200px]">Start a project to see actions appear here.</p>
            </div>
          )}
        </div>

        {/* Recent Projects */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900/90 backdrop-blur-xl rounded-2xl border border-slate-100 dark:border-slate-800/80 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] overflow-hidden flex flex-col">
          <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <div className="p-1.5 bg-pink-50 dark:bg-pink-500/10 rounded-lg">
                <FolderKanban className="w-4 h-4 text-pink-500" />
              </div>
              <h2 className="text-base font-semibold text-slate-800 dark:text-slate-100">Projects</h2>
            </div>
            <Link href="/projects">
              <Button variant="ghost" size="sm" className="text-slate-500 dark:text-slate-400 hover:text-pink-600 dark:hover:text-pink-400 hover:bg-pink-50 dark:hover:bg-slate-800 rounded-lg text-xs h-8 group transition-colors">
                All <ArrowRight className="ml-1.5 w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
              </Button>
            </Link>
          </div>

          {recentProjects.length > 0 ? (
            <div className="divide-y divide-slate-100/50 dark:divide-slate-800/50 flex-1 overflow-y-auto max-h-[400px]">
              <AnimatePresence>
                {recentProjects.slice(0, 4).map((project, idx) => (
                  <Link key={project.id} href={`/projects/${project.id}`}>
                    <motion.div
                      initial={{ opacity: 0, x: 10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: idx * 0.05 }}
                      className="flex items-center gap-4 px-6 py-4 hover:bg-pink-50/40 dark:hover:bg-slate-800/60 transition-colors cursor-pointer group"
                    >
                      <div className="w-11 h-11 rounded-xl bg-gradient-to-tr from-pink-50 to-pink-100 dark:from-pink-500/10 dark:to-pink-500/5 ring-1 ring-pink-500/20 flex items-center justify-center flex-shrink-0 group-hover:scale-105 transition-transform shadow-sm">
                        <FolderKanban className="w-5 h-5 text-pink-600 dark:text-pink-400" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate group-hover:text-pink-600 dark:group-hover:text-pink-400 transition-colors">{project.name}</p>
                        <p className="text-xs text-slate-500 mt-1 font-medium">
                          {project.brand_data?.industry || "No industry"} &middot; {project.uploaded_images?.length || 0} assets
                        </p>
                      </div>
                      <div className="w-7 h-7 rounded-full bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 flex items-center justify-center opacity-0 group-hover:opacity-100 -translate-x-2 group-hover:translate-x-0 transition-all shadow-sm">
                        <ExternalLink className="w-3.5 h-3.5 text-pink-500 dark:text-pink-400" />
                      </div>
                    </motion.div>
                  </Link>
                ))}
              </AnimatePresence>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-16 text-center px-6 flex-1">
              <div className="w-16 h-16 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-800 flex items-center justify-center mb-4">
                <FolderKanban className="w-7 h-7 text-slate-300" />
              </div>
              <p className="text-slate-500 font-semibold">No projects yet</p>
              <p className="text-slate-400 text-sm mt-1 mb-5 max-w-[200px]">Create your first project to get started.</p>
              <Link href="/projects/new">
                <Button variant="outline" size="sm" className="rounded-xl border-pink-200 text-pink-600 hover:bg-pink-50 hover:border-pink-300 text-xs shadow-sm transition-all">
                  <Plus className="w-3.5 h-3.5 mr-1.5" /> Create Project
                </Button>
              </Link>
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}

