"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { useState, useEffect } from "react";
import {
  LayoutDashboard,
  FileText,
  Sparkles,
  Megaphone,
  Users,
  LogOut,
  MessageSquare,
  ChevronLeft,
  ChevronRight,
  Settings,
  BarChart3,
  FolderKanban,
} from "lucide-react";
import Image from "next/image";
import toast from "react-hot-toast";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
  badgeColor?: string;
}

const agentItems: NavItem[] = [
  { href: "/dashboard", label: "Home", icon: LayoutDashboard },
  { href: "/chat", label: "AI Chat", icon: MessageSquare, badge: "AI", badgeColor: "violet" },
];

const createItems: NavItem[] = [
  { href: "/projects", label: "Projects", icon: FolderKanban },
  { href: "/creatives", label: "Creatives", icon: Sparkles },
  { href: "/funnels", label: "Landing Pages", icon: FileText },
  { href: "/campaigns", label: "Campaigns", icon: Megaphone },
];

const manageItems: NavItem[] = [
  { href: "/leads", label: "CRM", icon: Users },
  { href: "/analytics", label: "Analytics", icon: BarChart3 },
];

export function Sidebar() {
  const pathname = usePathname();
  const supabase = createClient();
  const [collapsed, setCollapsed] = useState(false);
  const [userName, setUserName] = useState("User");
  const [userEmail, setUserEmail] = useState("");
  const [userPlan, setUserPlan] = useState<"free" | "pro">("free");
  const [credits, setCredits] = useState(0);

  useEffect(() => {
    async function loadProfile() {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setUserEmail(user.email || "");
        const { data: profile } = await supabase
          .from("profiles")
          .select("full_name, plan, credits_remaining")
          .eq("id", user.id)
          .single();
        if (profile) {
          setUserName(profile.full_name || user.email?.split("@")[0] || "User");
          setUserPlan(profile.plan || "free");
          setCredits(profile.credits_remaining || 0);
        } else {
          setUserName(user.email?.split("@")[0] || "User");
        }
      }
    }
    loadProfile();
  }, [supabase]);

  async function handleLogout() {
    await supabase.auth.signOut();
    toast.success("Logged out");
    window.location.href = process.env.NEXT_PUBLIC_LANDING_URL || "http://localhost:5173";
  }

  return (
    <TooltipProvider delayDuration={0}>
      <aside
        className={cn(
          "bg-white dark:bg-slate-900 flex flex-col h-screen sticky top-0 z-20 border-r border-slate-100 dark:border-slate-800/80 transition-all duration-300 ease-in-out",
          collapsed ? "w-[72px]" : "w-64"
        )}
      >
        {/* Header: Logo + Collapse */}
        <div className={cn("flex items-center h-16 border-b border-slate-50", collapsed ? "justify-center px-2" : "px-5 justify-between")}>
          {!collapsed ? (
            <Link href="/dashboard" className="flex items-center gap-2.5 group">
              <Image
                src="/assets/eq_logo.jpeg"
                alt="Equator"
                width={36}
                height={36}
                className="w-9 h-9 rounded-xl object-cover shadow-lg ring-2 ring-pink-500/20 group-hover:ring-pink-500/40 group-hover:shadow-pink-500/20 transition-all"
              />
              <span className="font-bold text-slate-800 dark:text-slate-100 text-[15px] tracking-tight">Equator</span>
            </Link>
          ) : (
            <Link href="/dashboard" className="flex items-center justify-center group">
              <Image
                src="/assets/eq_logo.jpeg"
                alt="Equator"
                width={36}
                height={36}
                className="w-9 h-9 rounded-xl object-cover shadow-lg ring-2 ring-pink-500/20 group-hover:ring-pink-500/40 group-hover:shadow-pink-500/20 transition-all"
              />
            </Link>
          )}
          <button
            onClick={() => setCollapsed(!collapsed)}
            className={cn(
              "w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:bg-slate-800 transition-all",
              collapsed && "absolute -right-3.5 top-5 w-7 h-7 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-sm z-30"
            )}
          >
            {collapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
          </button>
        </div>

        {/* Navigation */}
        <nav className={cn("flex-1 overflow-y-auto overflow-x-hidden py-4", collapsed ? "px-2" : "px-3")}>
          <NavSection label="AGENT" collapsed={collapsed}>
            {agentItems.map((item) => (
              <NavLink key={item.href} item={item} pathname={pathname} collapsed={collapsed} />
            ))}
          </NavSection>

          <NavSection label="CREATE" collapsed={collapsed}>
            {createItems.map((item) => (
              <NavLink key={item.href} item={item} pathname={pathname} collapsed={collapsed} />
            ))}
          </NavSection>

          <NavSection label="MANAGE" collapsed={collapsed}>
            {manageItems.map((item) => (
              <NavLink key={item.href} item={item} pathname={pathname} collapsed={collapsed} />
            ))}
          </NavSection>
        </nav>

        {/* Credits Indicator */}
        {!collapsed && (
          <div className="mx-3 mb-2">
            <div className="px-4 py-3 rounded-xl bg-gradient-to-r from-slate-50 to-pink-50/50 border border-slate-100 dark:border-slate-800/80">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Credits</span>
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">{credits}</span>
              </div>
              <div className="w-full h-1.5 bg-slate-200/70 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-pink-400 to-pink-500 rounded-full transition-all duration-500"
                  style={{ width: `${Math.min((credits / 100) * 100, 100)}%` }}
                />
              </div>
            </div>
          </div>
        )}

        {/* Settings Link */}
        <div className={cn("border-t border-slate-100 dark:border-slate-800/80", collapsed ? "px-2 py-2" : "px-3 py-2")}>
          <NavLink
            item={{ href: "/settings", label: "Settings", icon: Settings }}
            pathname={pathname}
            collapsed={collapsed}
          />
        </div>

        {/* User Profile */}
        <div className={cn("border-t border-slate-100 dark:border-slate-800/80", collapsed ? "p-2" : "p-3")}>
          {collapsed ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center justify-center p-2 rounded-xl hover:bg-red-50 transition-colors group"
                >
                  <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-pink-400 to-pink-500 flex items-center justify-center text-white text-xs font-bold shadow-sm">
                    {userName.charAt(0).toUpperCase()}
                  </div>
                </button>
              </TooltipTrigger>
              <TooltipContent side="right" className="flex flex-col gap-1">
                <p className="font-semibold">{userName}</p>
                <p className="text-xs text-slate-400">{userEmail}</p>
                <p className="text-xs text-red-500 mt-1">Click to logout</p>
              </TooltipContent>
            </Tooltip>
          ) : (
            <div className="flex items-center gap-3 px-2 py-2 rounded-xl hover:bg-slate-50 dark:bg-slate-900/50 transition-colors group">
              <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-pink-400 to-pink-500 flex items-center justify-center text-white text-sm font-bold shadow-sm flex-shrink-0">
                {userName.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">{userName}</p>
                <div className="flex items-center gap-1.5">
                  <span className={cn(
                    "text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-md",
                    userPlan === "pro"
                      ? "bg-gradient-to-r from-amber-100 to-yellow-100 text-amber-700"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-500"
                  )}>
                    {userPlan}
                  </span>
                </div>
              </div>
              <button
                onClick={handleLogout}
                className="text-slate-300 hover:text-red-500 transition-colors p-1.5 rounded-lg hover:bg-red-50"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </aside>
    </TooltipProvider>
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
        <p className="px-3 text-[10px] font-bold tracking-[0.15em] text-slate-400 mb-1.5 mt-2 uppercase">
          {label}
        </p>
      ) : (
        <div className="flex justify-center my-2">
          <div className="w-5 h-px bg-slate-200 rounded-full" />
        </div>
      )}
      <div className="space-y-0.5">{children}</div>
    </div>
  );
}

function NavLink({
  item,
  pathname,
  collapsed,
}: {
  item: NavItem;
  pathname: string;
  collapsed: boolean;
}) {
  const isActive = pathname === item.href || pathname.startsWith(item.href + "/");

  const linkContent = (
    <Link
      href={item.href}
      className={cn(
        "flex items-center gap-3 rounded-xl text-[13px] font-medium transition-all duration-200 relative group",
        collapsed ? "justify-center p-2.5" : "px-3 py-2.5",
        isActive
          ? "bg-pink-500 text-white shadow-md shadow-pink-500/20"
          : "text-slate-500 hover:text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:bg-slate-800/80"
      )}
    >
      <item.icon className={cn("w-[18px] h-[18px] flex-shrink-0", isActive && "text-white")} />
      {!collapsed && (
        <>
          <span className="truncate">{item.label}</span>
          {item.badge && (
            <span className={cn(
              "ml-auto text-[9px] font-bold px-1.5 py-0.5 rounded-md",
              isActive
                ? "bg-white dark:bg-slate-900/20 text-white"
                : item.badgeColor === "violet"
                  ? "bg-violet-100 text-violet-600"
                  : "bg-pink-100 text-pink-600"
            )}>
              {item.badge}
            </span>
          )}
        </>
      )}
    </Link>
  );

  if (collapsed) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>{linkContent}</TooltipTrigger>
        <TooltipContent side="right" sideOffset={8}>
          <div className="flex items-center gap-2">
            {item.label}
            {item.badge && (
              <span className="text-[9px] font-bold bg-violet-100 text-violet-600 px-1.5 py-0.5 rounded-md">
                {item.badge}
              </span>
            )}
          </div>
        </TooltipContent>
      </Tooltip>
    );
  }

  return linkContent;
}
