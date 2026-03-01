"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Command,
  FileText,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  Plus,
  Search,
  Settings,
  Sparkles,
  Users,
  X,
  Zap,
  type LucideIcon,
} from "lucide-react";
import toast from "react-hot-toast";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

type CountKey = "projects" | "creatives" | "funnels" | "campaigns" | "leads";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  keywords?: string[];
  badge?: string;
  countKey?: CountKey;
}

interface NavSectionConfig {
  label: string;
  items: NavItem[];
}

interface FeatureCounts {
  projects: number;
  creatives: number;
  funnels: number;
  campaigns: number;
  leads: number;
}

interface QuickAction {
  href: string;
  label: string;
  icon: LucideIcon;
  variant?: "primary" | "secondary";
}

const SIDEBAR_COLLAPSE_STORAGE_KEY = "equator.sidebar.collapsed";
const numberFormatter = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});

const baseSections: NavSectionConfig[] = [
  {
    label: "Agent",
    items: [
      { href: "/dashboard", label: "Home", icon: LayoutDashboard, keywords: ["overview", "summary"] },
      { href: "/chat", label: "AI Chat", icon: MessageSquare, badge: "AI", keywords: ["assistant", "copilot"] },
    ],
  },
  {
    label: "Create",
    items: [
      { href: "/projects", label: "Projects", icon: FolderKanban, countKey: "projects", keywords: ["brands"] },
      { href: "/creatives", label: "Creatives", icon: Sparkles, countKey: "creatives", keywords: ["ads", "design"] },
      { href: "/funnels", label: "Landing Pages", icon: FileText, countKey: "funnels", keywords: ["pages", "website"] },
      { href: "/campaigns", label: "Campaigns", icon: Megaphone, countKey: "campaigns", keywords: ["marketing"] },
    ],
  },
  {
    label: "Manage",
    items: [
      { href: "/leads", label: "CRM", icon: Users, countKey: "leads", keywords: ["contacts", "leads"] },
      { href: "/analytics", label: "Analytics", icon: BarChart3, keywords: ["reports", "metrics"] },
      { href: "/settings", label: "Settings", icon: Settings, keywords: ["account", "preferences"] },
    ],
  },
];

const defaultCounts: FeatureCounts = {
  projects: 0,
  creatives: 0,
  funnels: 0,
  campaigns: 0,
  leads: 0,
};

function formatCount(value: number) {
  if (value < 1000) return String(value);
  return numberFormatter.format(value);
}

export function Sidebar() {
  const pathname = usePathname();
  const supabase = useMemo(() => createClient(), []);

  const [collapsed, setCollapsed] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.localStorage.getItem(SIDEBAR_COLLAPSE_STORAGE_KEY) === "1";
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [query, setQuery] = useState("");

  const [userName, setUserName] = useState("User");
  const [userEmail, setUserEmail] = useState("");
  const [userPlan, setUserPlan] = useState<"free" | "pro">("free");
  const [credits, setCredits] = useState(0);
  const [counts, setCounts] = useState<FeatureCounts>(defaultCounts);
  const [recentProject, setRecentProject] = useState<{ id: string; name: string } | null>(null);

  const loadSidebarData = useCallback(
    async () => {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) return;

        setUserEmail(user.email || "");

        const [
          profileRes,
          projectsCountRes,
          creativesCountRes,
          funnelsCountRes,
          campaignsCountRes,
          leadsCountRes,
          latestProjectRes,
        ] = await Promise.all([
          supabase
            .from("profiles")
            .select("full_name, plan, credits_remaining")
            .eq("id", user.id)
            .single(),
          supabase.from("projects").select("id", { count: "exact", head: true }),
          supabase.from("ad_creatives").select("id", { count: "exact", head: true }),
          supabase.from("landing_pages").select("id", { count: "exact", head: true }),
          supabase.from("campaigns").select("id", { count: "exact", head: true }),
          supabase.from("leads").select("id", { count: "exact", head: true }),
          supabase
            .from("projects")
            .select("id, name")
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle(),
        ]);

        if (profileRes.data) {
          setUserName(profileRes.data.full_name || user.email?.split("@")[0] || "User");
          setUserPlan(profileRes.data.plan || "free");
          setCredits(profileRes.data.credits_remaining || 0);
        } else {
          setUserName(user.email?.split("@")[0] || "User");
        }

        setCounts({
          projects: projectsCountRes.count || 0,
          creatives: creativesCountRes.count || 0,
          funnels: funnelsCountRes.count || 0,
          campaigns: campaignsCountRes.count || 0,
          leads: leadsCountRes.count || 0,
        });

        setRecentProject(
          latestProjectRes.data ? { id: latestProjectRes.data.id, name: latestProjectRes.data.name } : null
        );
      } catch (error) {
        console.error("Sidebar data load failed", error);
      }
    },
    [supabase]
  );

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      void loadSidebarData();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [loadSidebarData]);

  useEffect(() => {
    const channel = supabase
      .channel("sidebar-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "projects" }, () => void loadSidebarData())
      .on("postgres_changes", { event: "*", schema: "public", table: "ad_creatives" }, () => void loadSidebarData())
      .on("postgres_changes", { event: "*", schema: "public", table: "landing_pages" }, () => void loadSidebarData())
      .on("postgres_changes", { event: "*", schema: "public", table: "campaigns" }, () => void loadSidebarData())
      .on("postgres_changes", { event: "*", schema: "public", table: "leads" }, () => void loadSidebarData())
      .on("postgres_changes", { event: "*", schema: "public", table: "profiles" }, () => void loadSidebarData())
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [loadSidebarData, supabase]);

  useEffect(() => {
    window.localStorage.setItem(SIDEBAR_COLLAPSE_STORAGE_KEY, collapsed ? "1" : "0");
  }, [collapsed]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "b") return;

      const target = event.target as HTMLElement | null;
      const tagName = target?.tagName;
      if (target?.isContentEditable || tagName === "INPUT" || tagName === "TEXTAREA" || tagName === "SELECT") {
        return;
      }

      event.preventDefault();
      setCollapsed((prev) => !prev);
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const quickActions = useMemo<QuickAction[]>(() => {
    const actions: QuickAction[] = [
      { href: "/projects/new", label: "New Project", icon: Plus, variant: "primary" },
      { href: "/creatives", label: "Generate Creative", icon: Sparkles },
      { href: "/chat", label: "Ask AI Agent", icon: MessageSquare },
    ];

    if (recentProject) {
      actions.push({
        href: `/projects/${recentProject.id}`,
        label: `Continue ${recentProject.name}`,
        icon: FolderKanban,
        variant: "secondary",
      });
    }

    return actions;
  }, [recentProject]);

  const filteredSections = useMemo(() => {
    const search = query.trim().toLowerCase();
    if (!search) return baseSections;

    const matchingItems = baseSections.flatMap((section) =>
      section.items.filter((item) => {
        const matchesLabel = item.label.toLowerCase().includes(search);
        const matchesKeyword = item.keywords?.some((keyword) => keyword.toLowerCase().includes(search));
        return matchesLabel || matchesKeyword;
      })
    );

    return matchingItems.length > 0
      ? [
          {
            label: "Results",
            items: matchingItems,
          },
        ]
      : [];
  }, [query]);

  const maxCredits = userPlan === "pro" ? 1000 : 100;
  const creditProgress = Math.min((credits / maxCredits) * 100, 100);

  const onNavigate = useCallback(() => {
    setMobileOpen(false);
  }, []);

  async function handleLogout() {
    await supabase.auth.signOut();
    toast.success("Logged out");
    window.location.href = process.env.NEXT_PUBLIC_LANDING_URL || "http://localhost:5173";
  }

  const renderPanel = (mobile: boolean) => {
    const isCollapsed = mobile ? false : collapsed;

    return (
      <TooltipProvider delayDuration={60}>
        <div
          className={cn(
            "flex h-full flex-col",
            "bg-[linear-gradient(180deg,rgba(255,255,255,0.95)_0%,rgba(255,241,246,0.75)_55%,rgba(255,255,255,0.95)_100%)]",
            "dark:bg-[linear-gradient(180deg,rgba(14,16,24,1)_0%,rgba(28,18,33,0.95)_55%,rgba(14,16,24,1)_100%)]"
          )}
        >
          <div
            className={cn(
              "flex h-16 items-center border-b border-pink-100/70 dark:border-slate-800",
              isCollapsed ? "justify-center px-2" : "justify-between px-4"
            )}
          >
            <Link href="/dashboard" onClick={onNavigate} className="group flex items-center gap-2.5">
              <Image
                src="/assets/eq_logo.jpeg"
                alt="Equator"
                width={36}
                height={36}
                className="h-9 w-9 rounded-xl object-cover ring-2 ring-pink-400/25 shadow-lg shadow-pink-500/20 transition-all group-hover:ring-pink-400/50"
              />
              {!isCollapsed && (
                <div className="leading-tight">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Equator</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Growth Workspace</p>
                </div>
              )}
            </Link>

            {!mobile && (
              <button
                onClick={() => setCollapsed((prev) => !prev)}
                className={cn(
                  "grid place-items-center rounded-lg border border-transparent text-slate-500 transition-colors hover:bg-white/80 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/80",
                  isCollapsed
                    ? "absolute -right-3 top-5 h-7 w-7 rounded-full border-pink-100 bg-white shadow-md dark:border-slate-700 dark:bg-slate-900"
                    : "h-8 w-8"
                )}
                aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
                title={isCollapsed ? "Expand sidebar (⌘/Ctrl+B)" : "Collapse sidebar (⌘/Ctrl+B)"}
              >
                {isCollapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
              </button>
            )}
          </div>

          {!isCollapsed && (
            <div className="px-3 pt-3">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search features..."
                  className="h-10 w-full rounded-xl border border-pink-100/80 bg-white/90 pl-9 pr-8 text-sm text-slate-700 outline-none transition focus:border-pink-300 focus:ring-2 focus:ring-pink-100 dark:border-slate-700 dark:bg-slate-900/80 dark:text-slate-100 dark:focus:border-pink-400/50 dark:focus:ring-pink-500/20"
                />
                {query && (
                  <button
                    onClick={() => setQuery("")}
                    className="absolute top-1/2 right-2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-md text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
                    aria-label="Clear search"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}

          <div className={cn("pt-3", isCollapsed ? "px-2" : "px-3")}>
            <p
              className={cn(
                "mb-2 px-2 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500/90 dark:text-slate-400",
                isCollapsed && "sr-only"
              )}
            >
              Quick Actions
            </p>
            <div className={cn("space-y-1.5", isCollapsed && "space-y-1")}>
              {quickActions.map((action) => (
                <QuickActionLink
                  key={action.href}
                  action={action}
                  collapsed={isCollapsed}
                  onNavigate={onNavigate}
                />
              ))}
            </div>
          </div>

          <nav className={cn("mt-3 flex-1 overflow-y-auto overflow-x-hidden pb-3", isCollapsed ? "px-2" : "px-3")}>
            {filteredSections.length === 0 ? (
              <div className="mt-6 rounded-xl border border-dashed border-pink-100 bg-white/60 px-3 py-4 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-300">
                No matches for <span className="font-semibold">&quot;{query}&quot;</span>
              </div>
            ) : (
              filteredSections.map((section) => (
                <NavSection key={section.label} label={section.label} collapsed={isCollapsed}>
                  {section.items.map((item) => (
                    <NavLink
                      key={item.href}
                      item={item}
                      pathname={pathname}
                      collapsed={isCollapsed}
                      counts={counts}
                      onNavigate={onNavigate}
                    />
                  ))}
                </NavSection>
              ))
            )}
          </nav>

          <div className={cn("pt-2", isCollapsed ? "px-2 pb-2" : "px-3 pb-3")}>
            {isCollapsed ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="flex h-10 items-center justify-center gap-1 rounded-xl border border-pink-100/80 bg-white/80 text-slate-700 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-200">
                    <Zap className="h-3.5 w-3.5 text-pink-500" />
                    <span className="text-[11px] font-semibold">{formatCount(credits)}</span>
                  </div>
                </TooltipTrigger>
                <TooltipContent side="right" sideOffset={8}>
                  {credits} credits remaining
                </TooltipContent>
              </Tooltip>
            ) : (
              <div className="rounded-2xl border border-pink-100/80 bg-white/85 p-3 dark:border-slate-700 dark:bg-slate-900/75">
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
                    Credits
                  </p>
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-100">{credits}</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-pink-500 via-rose-500 to-orange-400 transition-all duration-500"
                    style={{ width: `${creditProgress}%` }}
                  />
                </div>
                <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                  Plan: <span className="font-semibold uppercase">{userPlan}</span> • /{maxCredits}
                </p>
              </div>
            )}
          </div>

          <div className={cn("border-t border-pink-100/70 dark:border-slate-800", isCollapsed ? "p-2" : "p-3")}>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  className={cn(
                    "w-full rounded-xl border border-transparent transition",
                    isCollapsed
                      ? "flex justify-center p-2 hover:bg-white/70 dark:hover:bg-slate-800/70"
                      : "flex items-center gap-3 px-2 py-2 hover:bg-white/70 dark:hover:bg-slate-900/70"
                  )}
                >
                  <div className="grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br from-pink-500 to-rose-500 text-sm font-bold text-white shadow-md shadow-pink-500/20">
                    {userName.charAt(0).toUpperCase()}
                  </div>
                  {!isCollapsed && (
                    <div className="min-w-0 text-left">
                      <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">{userName}</p>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">{userEmail || "No email"}</p>
                    </div>
                  )}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align={isCollapsed ? "center" : "end"} side={mobile ? "top" : "right"} className="w-56">
                <DropdownMenuLabel>
                  <p className="truncate text-sm font-semibold">{userName}</p>
                  <p className="truncate text-xs font-normal text-slate-500">{userEmail}</p>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onSelect={(event) => {
                    event.preventDefault();
                    void handleLogout();
                  }}
                  className="text-red-500 focus:text-red-600"
                >
                  <LogOut className="h-4 w-4" />
                  Logout
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </TooltipProvider>
    );
  };

  return (
    <>
      <div className="sticky top-0 z-30 border-b border-pink-100/70 bg-white/95 backdrop-blur md:hidden dark:border-slate-800 dark:bg-slate-950/95">
        <div className="flex h-14 items-center justify-between px-4">
          <Link href="/dashboard" className="flex items-center gap-2" onClick={onNavigate}>
            <Image
              src="/assets/eq_logo.jpeg"
              alt="Equator"
              width={28}
              height={28}
              className="h-7 w-7 rounded-lg object-cover"
            />
            <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">Equator</span>
          </Link>
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <button
                className="grid h-9 w-9 place-items-center rounded-lg border border-pink-100 bg-white text-slate-700 transition hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                aria-label="Open sidebar"
              >
                <Menu className="h-4 w-4" />
              </button>
            </SheetTrigger>
            <SheetContent side="left" className="w-[88vw] max-w-sm p-0">
              <SheetTitle className="sr-only">Navigation</SheetTitle>
              {renderPanel(true)}
            </SheetContent>
          </Sheet>
        </div>
      </div>

      <aside
        className={cn(
          "relative hidden h-screen shrink-0 border-r border-pink-100/70 md:flex dark:border-slate-800",
          collapsed ? "w-[94px]" : "w-[284px]"
        )}
      >
        {renderPanel(false)}
        {!collapsed && (
          <div className="pointer-events-none absolute right-3 bottom-4 hidden items-center gap-1 rounded-full border border-pink-100 bg-white/80 px-2 py-1 text-[10px] font-medium text-slate-500 md:flex dark:border-slate-700 dark:bg-slate-900/80 dark:text-slate-300">
            <Command className="h-3 w-3" /> <span>⌘/Ctrl+B</span>
          </div>
        )}
      </aside>
    </>
  );
}

/* ─── Sub-components ───────────────────────────────────────── */

function NavSection({
  label,
  collapsed,
  children,
}: {
  label: string;
  collapsed: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="mb-4">
      {!collapsed ? (
        <p className="mb-1.5 mt-2 px-2 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
          {label}
        </p>
      ) : (
        <div className="my-2 flex justify-center">
          <div className="h-px w-5 rounded-full bg-pink-100 dark:bg-slate-700" />
        </div>
      )}
      <div className="space-y-1">{children}</div>
    </div>
  );
}

function NavLink({
  item,
  pathname,
  collapsed,
  counts,
  onNavigate,
}: {
  item: NavItem;
  pathname: string;
  collapsed: boolean;
  counts: FeatureCounts;
  onNavigate: () => void;
}) {
  const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
  const countValue = item.countKey ? counts[item.countKey] : null;
  const showCount = typeof countValue === "number";

  const content = (
    <Link
      href={item.href}
      onClick={onNavigate}
      className={cn(
        "group relative flex items-center gap-3 rounded-xl border text-[13px] font-medium transition-all duration-200",
        collapsed ? "justify-center p-2.5" : "px-3 py-2.5",
        isActive
          ? "border-pink-300/40 bg-gradient-to-r from-pink-500 to-rose-500 text-white shadow-[0_10px_24px_-16px_rgba(236,72,153,0.95)]"
          : "border-transparent text-slate-600 hover:border-pink-100 hover:bg-white/85 hover:text-slate-900 dark:text-slate-300 dark:hover:border-slate-700 dark:hover:bg-slate-800/75 dark:hover:text-slate-100"
      )}
    >
      <item.icon className={cn("h-[18px] w-[18px] shrink-0", isActive ? "text-white" : "text-current")} />
      {!collapsed && (
        <>
          <span className="truncate">{item.label}</span>
          {item.badge && (
            <span
              className={cn(
                "ml-auto rounded-md px-1.5 py-0.5 text-[9px] font-bold",
                isActive ? "bg-white/20 text-white" : "bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-200"
              )}
            >
              {item.badge}
            </span>
          )}
          {!item.badge && showCount && (
            <span
              className={cn(
                "ml-auto rounded-md px-1.5 py-0.5 text-[10px] font-semibold tabular-nums",
                isActive
                  ? "bg-white/20 text-white"
                  : countValue === 0
                    ? "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                    : "bg-pink-100 text-pink-700 dark:bg-pink-500/20 dark:text-pink-200"
              )}
            >
              {formatCount(countValue)}
            </span>
          )}
        </>
      )}
    </Link>
  );

  if (!collapsed) return content;

  return (
    <Tooltip>
      <TooltipTrigger asChild>{content}</TooltipTrigger>
      <TooltipContent side="right" sideOffset={8}>
        <div className="flex items-center gap-2">
          <span>{item.label}</span>
          {item.badge ? (
            <span className="rounded-md bg-violet-100 px-1.5 py-0.5 text-[9px] font-bold text-violet-700">{item.badge}</span>
          ) : showCount ? (
            <span className="rounded-md bg-pink-100 px-1.5 py-0.5 text-[9px] font-bold text-pink-700">
              {formatCount(countValue)}
            </span>
          ) : null}
        </div>
      </TooltipContent>
    </Tooltip>
  );
}

function QuickActionLink({
  action,
  collapsed,
  onNavigate,
}: {
  action: QuickAction;
  collapsed: boolean;
  onNavigate: () => void;
}) {
  const content = (
    <Link
      href={action.href}
      onClick={onNavigate}
      className={cn(
        "group flex items-center gap-2.5 rounded-xl border text-[13px] font-medium transition-all",
        collapsed ? "justify-center p-2.5" : "px-3 py-2.5",
        action.variant === "primary"
          ? "border-pink-300/40 bg-gradient-to-r from-pink-500 to-rose-500 text-white shadow-[0_10px_24px_-16px_rgba(236,72,153,0.95)] hover:brightness-105"
          : "border-pink-100 bg-white/85 text-slate-700 hover:border-pink-200 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-200 dark:hover:border-slate-600"
      )}
    >
      <action.icon className="h-4 w-4 shrink-0" />
      {!collapsed && <span className="truncate">{action.label}</span>}
    </Link>
  );

  if (!collapsed) return content;

  return (
    <Tooltip>
      <TooltipTrigger asChild>{content}</TooltipTrigger>
      <TooltipContent side="right" sideOffset={8}>
        {action.label}
      </TooltipContent>
    </Tooltip>
  );
}
