"use client";

import Link from "next/link";
import { useEffect, useState, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence, Variants, useInView } from "framer-motion";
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
  Megaphone,
  Search,
  Zap,
  BarChart3,
  Layers,
  Calendar,
  CheckCircle2,
  Circle,
} from "lucide-react";
import { formatDistanceToNow, format } from "date-fns";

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

interface ActivityItem {
  id: string;
  type: "page" | "lead";
  title: string;
  subtitle: string;
  status?: string;
  created_at: string;
}

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.08,
      delayChildren: 0.05,
    },
  },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 20 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: "spring", stiffness: 300, damping: 24 },
  },
};

// ─── Animated Counter ────────────────────────────────────────
function AnimatedCounter({ value, duration = 1.2 }: { value: number; duration?: number }) {
  const [count, setCount] = useState(0);
  const ref = useRef<HTMLSpanElement>(null);
  const isInView = useInView(ref, { once: true });

  useEffect(() => {
    if (!isInView || value === 0) {
      setCount(value);
      return;
    }

    let startTime: number;
    let animationFrame: number;

    const animate = (timestamp: number) => {
      if (!startTime) startTime = timestamp;
      const progress = Math.min((timestamp - startTime) / (duration * 1000), 1);
      const eased = 1 - Math.pow(1 - progress, 3); // ease-out cubic
      setCount(Math.floor(eased * value));

      if (progress < 1) {
        animationFrame = requestAnimationFrame(animate);
      } else {
        setCount(value);
      }
    };

    animationFrame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animationFrame);
  }, [value, duration, isInView]);

  return <span ref={ref}>{count}</span>;
}

// ─── Skeleton Components ─────────────────────────────────────
function SkeletonPulse({ className }: { className?: string }) {
  return (
    <div className={`animate-pulse rounded-xl bg-slate-200/70 dark:bg-slate-800/70 ${className || ""}`} />
  );
}

function DashboardSkeleton() {
  return (
    <div className="relative min-h-[90vh] pb-16">
      {/* Hero skeleton */}
      <div className="mb-10">
        <SkeletonPulse className="w-32 h-4 mb-6" />
        <SkeletonPulse className="w-80 h-10 mb-3" />
        <SkeletonPulse className="w-64 h-5" />
      </div>

      {/* Quick nav skeleton */}
      <div className="flex items-center gap-3 mb-8">
        <SkeletonPulse className="flex-1 h-12 rounded-2xl" />
      </div>

      {/* Stat cards skeleton */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 mb-6">
        {[...Array(5)].map((_, i) => (
          <SkeletonPulse key={i} className="h-32 rounded-2xl" />
        ))}
      </div>

      {/* Summary strip skeleton */}
      <SkeletonPulse className="h-14 rounded-2xl mb-8" />

      {/* Quick actions skeleton */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-8">
        <SkeletonPulse className="md:col-span-2 h-52 rounded-2xl" />
        <div className="flex flex-col gap-5">
          <SkeletonPulse className="flex-1 h-24 rounded-2xl" />
          <SkeletonPulse className="flex-1 h-24 rounded-2xl" />
        </div>
      </div>

      {/* Bottom grid skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        <SkeletonPulse className="lg:col-span-3 h-80 rounded-2xl" />
        <SkeletonPulse className="lg:col-span-2 h-80 rounded-2xl" />
      </div>
    </div>
  );
}

// ─── Quick Nav Items ─────────────────────────────────────────
const quickNavItems = [
  { label: "Projects", href: "/projects", icon: FolderKanban, color: "pink" },
  { label: "Creatives", href: "/creatives", icon: Sparkles, color: "violet" },
  { label: "Pages", href: "/funnels", icon: FileText, color: "emerald" },
  { label: "Campaigns", href: "/campaigns", icon: Megaphone, color: "blue" },
  { label: "AI Chat", href: "/chat", icon: MessageSquare, color: "violet" },
  { label: "CRM", href: "/leads", icon: Users, color: "amber" },
  { label: "Analytics", href: "/analytics", icon: BarChart3, color: "emerald" },
];

export default function DashboardPage() {
  const supabase = createClient();
  const router = useRouter();
  const [stats, setStats] = useState<DashboardStats>({
    projects: 0,
    landingPages: 0,
    creatives: 0,
    leads: 0,
    campaigns: 0,
  });
  const [recentProjects, setRecentProjects] = useState<RecentProject[]>([]);
  const [recentLeads, setRecentLeads] = useState<RecentLead[]>([]);
  const [recentPages, setRecentPages] = useState<RecentPage[]>([]);
  const [loading, setLoading] = useState(true);
  const [greeting, setGreeting] = useState("Welcome back");
  const [userName, setUserName] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);

  useEffect(() => {
    const hour = new Date().getHours();
    if (hour < 12) setGreeting("Good morning");
    else if (hour < 18) setGreeting("Good afternoon");
    else setGreeting("Good evening");

    async function loadDashboard() {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (user) {
          const { data: profile } = await supabase
            .from("profiles")
            .select("full_name")
            .eq("id", user.id)
            .single();
          setUserName(
            profile?.full_name || user.email?.split("@")[0] || ""
          );
        }

        const [projectsRes, pagesRes, creativesRes, leadsRes, campaignsRes] =
          await Promise.all([
            supabase
              .from("projects")
              .select("id, name, created_at, brand_data, uploaded_images")
              .order("created_at", { ascending: false })
              .limit(5),
            supabase
              .from("landing_pages")
              .select("id, title, slug, status, created_at")
              .order("created_at", { ascending: false })
              .limit(5),
            supabase
              .from("ad_creatives")
              .select("id", { count: "exact", head: true }),
            supabase
              .from("leads")
              .select("id, name, email, created_at")
              .order("created_at", { ascending: false })
              .limit(5),
            supabase
              .from("campaigns")
              .select("id", { count: "exact", head: true }),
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

  // Build sorted activity feed
  const activityItems: ActivityItem[] = [
    ...recentPages.map((page) => ({
      id: page.id,
      type: "page" as const,
      title: `Landing page "${page.title}" created`,
      subtitle: page.slug,
      status: page.status,
      created_at: page.created_at,
    })),
    ...recentLeads.map((lead) => ({
      id: lead.id,
      type: "lead" as const,
      title: `New lead ${lead.name} captured`,
      subtitle: lead.email,
      created_at: lead.created_at,
    })),
  ].sort(
    (a, b) =>
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );

  // Filtered nav items for search
  const filteredNavItems = searchQuery
    ? quickNavItems.filter((item) =>
        item.label.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : quickNavItems;

  const handleSearchNav = useCallback(
    (href: string) => {
      setSearchQuery("");
      setSearchFocused(false);
      router.push(href);
    },
    [router]
  );

  const statCards = [
    {
      title: "Projects",
      value: stats.projects,
      icon: FolderKanban,
      color: "text-pink-500",
      bg: "bg-pink-500/10",
      glow: "group-hover:shadow-[0_0_30px_-5px_rgba(236,72,153,0.25)]",
      ring: "ring-pink-500/20",
      href: "/projects",
      border: "hover:border-pink-200 dark:hover:border-pink-500/30",
    },
    {
      title: "Landing Pages",
      value: stats.landingPages,
      icon: FileText,
      color: "text-emerald-500",
      bg: "bg-emerald-500/10",
      glow: "group-hover:shadow-[0_0_30px_-5px_rgba(16,185,129,0.25)]",
      ring: "ring-emerald-500/20",
      href: "/funnels",
      border: "hover:border-emerald-200 dark:hover:border-emerald-500/30",
    },
    {
      title: "Creatives",
      value: stats.creatives,
      icon: Sparkles,
      color: "text-violet-500",
      bg: "bg-violet-500/10",
      glow: "group-hover:shadow-[0_0_30px_-5px_rgba(139,92,246,0.25)]",
      ring: "ring-violet-500/20",
      href: "/creatives",
      border: "hover:border-violet-200 dark:hover:border-violet-500/30",
    },
    {
      title: "Leads",
      value: stats.leads,
      icon: Users,
      color: "text-amber-500",
      bg: "bg-amber-500/10",
      glow: "group-hover:shadow-[0_0_30px_-5px_rgba(245,158,11,0.25)]",
      ring: "ring-amber-500/20",
      href: "/leads",
      border: "hover:border-amber-200 dark:hover:border-amber-500/30",
    },
    {
      title: "Campaigns",
      value: stats.campaigns,
      icon: Megaphone,
      color: "text-blue-500",
      bg: "bg-blue-500/10",
      glow: "group-hover:shadow-[0_0_30px_-5px_rgba(59,130,246,0.25)]",
      ring: "ring-blue-500/20",
      href: "/campaigns",
      border: "hover:border-blue-200 dark:hover:border-blue-500/30",
    },
  ];

  // Activity level for summary strip
  const totalActivity = activityItems.length;
  const activityLevel =
    totalActivity >= 8
      ? "You're on fire! Great momentum."
      : totalActivity >= 4
        ? "Solid progress this week."
        : totalActivity >= 1
          ? "Getting started — keep it up!"
          : "No activity yet. Start a project to get going!";

  if (loading) {
    return <DashboardSkeleton />;
  }

  return (
    <motion.div
      className="relative min-h-[90vh] pb-16"
      variants={containerVariants}
      initial="hidden"
      animate="show"
    >
      {/* Background ambient light — light & dark */}
      <div className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-pink-100/40 via-transparent to-transparent opacity-60 dark:from-pink-500/[0.07] dark:via-transparent dark:to-transparent dark:opacity-100" />
      <div className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(ellipse_at_bottom_left,_var(--tw-gradient-stops))] from-violet-100/30 via-transparent to-transparent opacity-50 dark:from-violet-500/[0.05] dark:via-transparent dark:to-transparent dark:opacity-100" />

      {/* Hero Header */}
      <motion.div variants={itemVariants} className="mb-8">
        <div className="flex items-center gap-2 text-sm text-slate-400 font-medium mb-6">
          <span className="flex items-center gap-1.5">
            <FolderOpen className="w-3.5 h-3.5" /> Home
          </span>
          <span className="text-slate-300 dark:text-slate-600">/</span>
          <span className="text-slate-600 dark:text-slate-300">Overview</span>
        </div>

        <div className="flex items-end justify-between">
          <div>
            <h1 className="text-4xl font-semibold text-slate-900 dark:text-slate-50 font-[family-name:var(--font-playfair)] tracking-tight mb-2">
              {greeting}
              {userName ? ", " : "."}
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

      {/* Quick Navigation / Search Bar */}
      <motion.div variants={itemVariants} className="mb-8">
        <div
          className={`relative bg-white dark:bg-slate-900/80 backdrop-blur-xl rounded-2xl border transition-all duration-300 ${
            searchFocused
              ? "border-pink-300 dark:border-pink-500/40 shadow-[0_0_0_3px_rgba(236,72,153,0.1)] dark:shadow-[0_0_0_3px_rgba(236,72,153,0.08)]"
              : "border-slate-100 dark:border-slate-800/80 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)]"
          }`}
        >
          <div className="flex items-center gap-3 px-5 py-3">
            <Search className="w-4.5 h-4.5 text-slate-400 flex-shrink-0" />
            <input
              type="text"
              placeholder="Quick navigate... Projects, Creatives, AI Chat..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => setSearchFocused(false), 150)}
              className="flex-1 bg-transparent text-sm text-slate-700 dark:text-slate-200 placeholder:text-slate-400 outline-none"
            />
            <div className="hidden md:flex items-center gap-1.5">
              {(searchQuery ? filteredNavItems : quickNavItems.slice(0, 5)).map(
                (item) => (
                  <button
                    key={item.href}
                    onClick={() => handleSearchNav(item.href)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/80 hover:bg-pink-50 hover:text-pink-600 dark:hover:bg-pink-500/10 dark:hover:text-pink-400 transition-colors"
                  >
                    <item.icon className="w-3 h-3" />
                    {item.label}
                  </button>
                )
              )}
            </div>
          </div>

          {/* Expanded search results on mobile */}
          {searchQuery && (
            <div className="md:hidden border-t border-slate-100 dark:border-slate-800 px-3 py-2">
              {filteredNavItems.map((item) => (
                <button
                  key={item.href}
                  onClick={() => handleSearchNav(item.href)}
                  className="flex items-center gap-3 w-full px-3 py-2.5 rounded-xl text-sm text-slate-600 dark:text-slate-300 hover:bg-pink-50 dark:hover:bg-pink-500/10 hover:text-pink-600 dark:hover:text-pink-400 transition-colors"
                >
                  <item.icon className="w-4 h-4" />
                  {item.label}
                </button>
              ))}
              {filteredNavItems.length === 0 && (
                <p className="text-sm text-slate-400 text-center py-3">
                  No matches found
                </p>
              )}
            </div>
          )}
        </div>
      </motion.div>

      {/* Stat Cards — 5 columns */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 mb-4">
        {statCards.map((stat, i) => (
          <Link key={i} href={stat.href}>
            <motion.div
              variants={itemVariants}
              whileHover={{ y: -4 }}
              className={`bg-white dark:bg-slate-900/80 backdrop-blur-xl rounded-2xl p-5 border border-slate-100 dark:border-slate-800/80 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] transition-all duration-300 group cursor-pointer overflow-hidden relative ${stat.glow} ${stat.border}`}
            >
              <div className="absolute -right-6 -top-6 w-24 h-24 bg-gradient-to-br from-white to-transparent dark:from-white/5 dark:to-transparent opacity-50 rounded-full blur-2xl group-hover:scale-150 transition-transform duration-700" />

              <div className="flex items-center justify-between mb-4 relative z-10">
                <div
                  className={`w-10 h-10 rounded-xl ${stat.bg} ${stat.color} ring-1 ${stat.ring} flex items-center justify-center transform group-hover:rotate-12 transition-transform duration-300`}
                >
                  <stat.icon className="w-4.5 h-4.5" />
                </div>
                <ChevronRight className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-slate-500 dark:group-hover:text-slate-300 group-hover:translate-x-1 transition-all" />
              </div>
              <p className="text-3xl font-bold text-slate-800 dark:text-slate-100 tabular-nums relative z-10">
                <AnimatedCounter value={stat.value} />
              </p>
              <p className="text-sm font-medium text-slate-500 mt-1 relative z-10">
                {stat.title}
              </p>
            </motion.div>
          </Link>
        ))}
      </div>

      {/* Weekly Summary Strip */}
      <motion.div variants={itemVariants} className="mb-8">
        <div className="bg-white/60 dark:bg-slate-900/40 backdrop-blur-md rounded-2xl border border-slate-100/80 dark:border-slate-800/50 px-6 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-3 text-sm">
            <div className="flex items-center gap-2 text-slate-400">
              <Calendar className="w-3.5 h-3.5" />
              <span className="font-medium">
                {format(new Date(), "EEEE, MMMM d")}
              </span>
            </div>
            <span className="text-slate-300 dark:text-slate-600">|</span>
            <div className="flex items-center gap-2">
              <Zap className="w-3.5 h-3.5 text-amber-500" />
              <span className="text-slate-500 dark:text-slate-400 font-medium">
                {activityLevel}
              </span>
            </div>
          </div>
          <div className="hidden md:flex items-center gap-2 text-xs text-slate-400">
            <Layers className="w-3.5 h-3.5" />
            <span>
              {stats.projects + stats.landingPages + stats.creatives + stats.leads + stats.campaigns}{" "}
              total assets
            </span>
          </div>
        </div>
      </motion.div>

      {/* Quick Actions Row */}
      <motion.div
        variants={itemVariants}
        className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-8"
      >
        {/* Start New Project - Primary CTA */}
        <Link href="/projects/new" className="block md:col-span-2">
          <motion.div
            whileHover={{ scale: 1.01 }}
            className="bg-slate-900 dark:bg-slate-800/90 rounded-2xl p-8 border border-slate-800 dark:border-slate-700/50 shadow-xl h-full flex flex-col justify-between group overflow-hidden relative"
          >
            {/* Animated Background blobs */}
            <div className="absolute -right-20 -top-20 w-80 h-80 bg-pink-500/30 rounded-full blur-3xl group-hover:bg-pink-500/40 transition-colors duration-700" />
            <div className="absolute -left-20 -bottom-20 w-80 h-80 bg-violet-500/30 rounded-full blur-3xl group-hover:bg-violet-500/40 transition-colors duration-700" />

            <div className="flex items-start justify-between relative z-10">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-pink-500 to-violet-500 flex items-center justify-center shadow-lg shadow-pink-500/30 group-hover:rotate-90 transition-transform duration-500">
                <Plus className="w-6 h-6 text-white" />
              </div>
              <span className="px-3 py-1 bg-white/10 text-white/90 backdrop-blur-md text-[10px] font-bold rounded-full border border-white/10 uppercase tracking-widest shadow-sm">
                Recommended
              </span>
            </div>

            <div className="mt-12 relative z-10">
              <h3 className="text-2xl font-semibold text-white font-[family-name:var(--font-playfair)] italic mb-2 group-hover:text-pink-300 transition-colors">
                Start a New Project
              </h3>
              <p className="text-slate-300 text-sm max-w-md leading-relaxed">
                Upload your product images and let our AI architect analyze your
                brand, generate stunning landing pages, ad creatives, and
                high-converting campaigns.
              </p>
            </div>
          </motion.div>
        </Link>

        {/* Quick Links */}
        <div className="flex flex-col gap-5">
          <Link href="/chat" className="block flex-1">
            <motion.div
              whileHover={{ x: 5 }}
              className="bg-white dark:bg-slate-900/90 backdrop-blur-xl rounded-2xl p-6 border border-slate-100 dark:border-slate-800/80 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] h-full flex flex-col justify-center group hover:border-violet-200 dark:hover:border-violet-500/30 hover:shadow-[0_8px_30px_-8px_rgba(139,92,246,0.15)] transition-all duration-300 relative overflow-hidden"
            >
              <div className="absolute inset-0 bg-gradient-to-r from-violet-50/50 to-transparent dark:from-violet-500/[0.05] dark:to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
              <div className="flex items-center gap-4 mb-3 relative z-10">
                <div className="w-10 h-10 rounded-xl bg-violet-100 dark:bg-violet-500/15 ring-1 ring-violet-500/10 flex items-center justify-center group-hover:bg-violet-500 group-hover:text-white transition-colors duration-300 text-violet-600 dark:text-violet-400">
                  <MessageSquare className="w-4 h-4" />
                </div>
                <h3 className="font-semibold text-slate-800 dark:text-slate-100 text-[16px]">
                  AI Brand Chat
                </h3>
              </div>
              <p className="text-sm text-slate-500 dark:text-slate-400 font-medium relative z-10">
                Ask your strategist anything
              </p>
            </motion.div>
          </Link>

          <Link href="/analytics" className="block flex-1">
            <motion.div
              whileHover={{ x: 5 }}
              className="bg-white dark:bg-slate-900/90 backdrop-blur-xl rounded-2xl p-6 border border-slate-100 dark:border-slate-800/80 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] h-full flex flex-col justify-center group hover:border-emerald-200 dark:hover:border-emerald-500/30 hover:shadow-[0_8px_30px_-8px_rgba(16,185,129,0.15)] transition-all duration-300 relative overflow-hidden"
            >
              <div className="absolute inset-0 bg-gradient-to-r from-emerald-50/50 to-transparent dark:from-emerald-500/[0.05] dark:to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
              <div className="flex items-center gap-4 mb-3 relative z-10">
                <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-500/15 ring-1 ring-emerald-500/10 flex items-center justify-center group-hover:bg-emerald-500 group-hover:text-white transition-colors duration-300 text-emerald-600 dark:text-emerald-400">
                  <TrendingUp className="w-4 h-4" />
                </div>
                <h3 className="font-semibold text-slate-800 dark:text-slate-100 text-[16px]">
                  Analytics
                </h3>
              </div>
              <p className="text-sm text-slate-500 dark:text-slate-400 font-medium relative z-10">
                Track performance metrics
              </p>
            </motion.div>
          </Link>
        </div>
      </motion.div>

      {/* Onboarding Checklist - only show when not everything is done */}
      {(stats.projects === 0 || stats.landingPages === 0 || stats.creatives === 0 || stats.leads === 0 || stats.campaigns === 0) && (
        <motion.div variants={itemVariants} className="mb-8">
          <div className="bg-white dark:bg-slate-900/90 backdrop-blur-xl rounded-2xl border border-slate-100 dark:border-slate-800/80 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-1.5 bg-pink-50 dark:bg-pink-500/10 rounded-lg">
                <Zap className="w-4 h-4 text-pink-500" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-800 dark:text-slate-100">Getting Started</h2>
                <p className="text-xs text-slate-500">Complete these steps to unlock the full potential of Equator</p>
              </div>
              <span className="ml-auto text-xs font-medium text-slate-400">
                {[stats.projects > 0, stats.creatives > 0, stats.landingPages > 0, stats.campaigns > 0, stats.leads > 0].filter(Boolean).length}/5
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
              {[
                { done: stats.projects > 0, label: "Create a project", desc: "Upload product images", href: "/projects/new" },
                { done: stats.creatives > 0, label: "Generate creatives", desc: "AI ad copy & visuals", href: "/creatives" },
                { done: stats.landingPages > 0, label: "Build a landing page", desc: "AI-powered pages", href: "/funnels" },
                { done: stats.campaigns > 0, label: "Launch a campaign", desc: "Plan your ads", href: "/campaigns" },
                { done: stats.leads > 0, label: "Capture a lead", desc: "Publish & share a page", href: "/leads" },
              ].map((step) => (
                <Link key={step.label} href={step.href}>
                  <div className={`flex items-center gap-3 p-3 rounded-xl border transition-all cursor-pointer ${
                    step.done
                      ? "border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/50 dark:bg-emerald-500/5"
                      : "border-slate-100 dark:border-slate-800 hover:border-pink-200 dark:hover:border-pink-500/30 hover:bg-pink-50/50 dark:hover:bg-pink-500/5"
                  }`}>
                    {step.done ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-500 flex-shrink-0" />
                    ) : (
                      <Circle className="w-5 h-5 text-slate-300 dark:text-slate-600 flex-shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p className={`text-xs font-semibold ${step.done ? "text-emerald-700 dark:text-emerald-400 line-through" : "text-slate-700 dark:text-slate-200"}`}>
                        {step.label}
                      </p>
                      <p className="text-[10px] text-slate-500 truncate">{step.desc}</p>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </motion.div>
      )}

      {/* Bottom Grid: Recent Activity + Recent Projects */}
      <motion.div
        variants={itemVariants}
        className="grid grid-cols-1 lg:grid-cols-5 gap-5"
      >
        {/* Recent Activity */}
        <div className="lg:col-span-3 bg-white dark:bg-slate-900/90 backdrop-blur-xl rounded-2xl border border-slate-100 dark:border-slate-800/80 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] overflow-hidden flex flex-col">
          <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <div className="p-1.5 bg-slate-100 dark:bg-slate-800 rounded-lg">
                <Activity className="w-4 h-4 text-slate-600 dark:text-slate-300" />
              </div>
              <h2 className="text-base font-semibold text-slate-800 dark:text-slate-100">
                Recent Activity
              </h2>
            </div>
            <Link href="/analytics">
              <Button
                variant="ghost"
                size="sm"
                className="text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-xs h-8"
              >
                View all <ArrowRight className="ml-1.5 w-3.5 h-3.5" />
              </Button>
            </Link>
          </div>

          {activityItems.length > 0 ? (
            <div className="divide-y divide-slate-100/50 dark:divide-slate-800/50 flex-1 overflow-y-auto max-h-[400px]">
              <AnimatePresence>
                {activityItems.map((item, idx) => (
                  <motion.div
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: idx * 0.05 }}
                    key={`${item.type}-${item.id}`}
                    className="flex items-center gap-4 px-6 py-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors group cursor-default relative"
                  >
                    {/* Colored left accent bar */}
                    <div
                      className={`absolute left-0 top-2 bottom-2 w-0.5 rounded-full opacity-0 group-hover:opacity-100 transition-opacity ${
                        item.type === "page"
                          ? "bg-emerald-400"
                          : "bg-amber-400"
                      }`}
                    />

                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 group-hover:scale-110 transition-transform ${
                        item.type === "page"
                          ? "bg-emerald-50 dark:bg-emerald-500/10"
                          : "bg-amber-50 dark:bg-amber-500/10"
                      }`}
                    >
                      {item.type === "page" ? (
                        <FileText className="w-4 h-4 text-emerald-500" />
                      ) : (
                        <Users className="w-4 h-4 text-amber-500" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-700 dark:text-slate-200 truncate">
                        {item.title}
                      </p>
                      <p className="text-xs text-slate-400 flex items-center gap-1.5 mt-1">
                        <Clock className="w-3 h-3" />
                        {formatDistanceToNow(new Date(item.created_at), {
                          addSuffix: true,
                        })}
                      </p>
                    </div>
                    {item.status && (
                      <span
                        className={`text-[10px] font-bold uppercase px-2.5 py-1 rounded-md tracking-wider ${
                          item.status === "published"
                            ? "bg-emerald-100/50 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/30"
                            : "bg-slate-100 dark:bg-slate-800 text-slate-500 border border-slate-200 dark:border-slate-700"
                        }`}
                      >
                        {item.status}
                      </span>
                    )}
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-20 text-center flex-1 relative overflow-hidden">
              {/* Subtle gradient background for empty state */}
              <div className="absolute inset-0 bg-gradient-to-b from-transparent via-slate-50/50 to-slate-100/30 dark:via-slate-800/20 dark:to-slate-800/10" />

              <div className="relative z-10">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-slate-100 to-slate-50 dark:from-slate-800 dark:to-slate-800/50 border border-slate-200/50 dark:border-slate-700/50 flex items-center justify-center mb-4 mx-auto shadow-sm">
                  <Activity className="w-7 h-7 text-slate-300 dark:text-slate-600" />
                </div>
                <p className="text-slate-600 dark:text-slate-300 font-semibold">
                  No activity yet
                </p>
                <p className="text-slate-400 dark:text-slate-500 text-sm mt-1.5 max-w-[240px] mx-auto leading-relaxed">
                  Start a project and your landing pages, leads, and campaigns
                  will appear here.
                </p>
                <Link href="/projects/new" className="inline-block mt-5">
                  <Button
                    variant="outline"
                    size="sm"
                    className="rounded-xl border-pink-200 dark:border-pink-500/30 text-pink-600 dark:text-pink-400 hover:bg-pink-50 dark:hover:bg-pink-500/10 hover:border-pink-300 text-xs shadow-sm transition-all"
                  >
                    <Plus className="w-3.5 h-3.5 mr-1.5" /> Start a Project
                  </Button>
                </Link>
              </div>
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
              <h2 className="text-base font-semibold text-slate-800 dark:text-slate-100">
                Projects
              </h2>
            </div>
            <Link href="/projects">
              <Button
                variant="ghost"
                size="sm"
                className="text-slate-500 dark:text-slate-400 hover:text-pink-600 dark:hover:text-pink-400 hover:bg-pink-50 dark:hover:bg-slate-800 rounded-lg text-xs h-8 group transition-colors"
              >
                All{" "}
                <ArrowRight className="ml-1.5 w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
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
                        <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate group-hover:text-pink-600 dark:group-hover:text-pink-400 transition-colors">
                          {project.name}
                        </p>
                        <p className="text-xs text-slate-500 mt-1 font-medium">
                          {project.brand_data?.industry || "No industry"}{" "}
                          &middot; {project.uploaded_images?.length || 0} assets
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
            <div className="flex flex-col items-center justify-center py-16 text-center px-6 flex-1 relative overflow-hidden">
              {/* Subtle gradient background for empty state */}
              <div className="absolute inset-0 bg-gradient-to-b from-transparent via-pink-50/30 to-pink-100/20 dark:via-pink-500/[0.03] dark:to-pink-500/[0.02]" />

              <div className="relative z-10">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-pink-50 to-pink-100/50 dark:from-pink-500/10 dark:to-pink-500/5 border border-pink-200/30 dark:border-pink-500/20 flex items-center justify-center mb-4 mx-auto shadow-sm">
                  <FolderKanban className="w-7 h-7 text-pink-300 dark:text-pink-500/50" />
                </div>
                <p className="text-slate-600 dark:text-slate-300 font-semibold">
                  No projects yet
                </p>
                <p className="text-slate-400 dark:text-slate-500 text-sm mt-1.5 mb-5 max-w-[220px] mx-auto leading-relaxed">
                  Create your first project and let AI do the heavy lifting.
                </p>
                <Link href="/projects/new">
                  <Button
                    variant="outline"
                    size="sm"
                    className="rounded-xl border-pink-200 dark:border-pink-500/30 text-pink-600 dark:text-pink-400 hover:bg-pink-50 dark:hover:bg-pink-500/10 hover:border-pink-300 text-xs shadow-sm transition-all"
                  >
                    <Plus className="w-3.5 h-3.5 mr-1.5" /> Create Project
                  </Button>
                </Link>
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}
