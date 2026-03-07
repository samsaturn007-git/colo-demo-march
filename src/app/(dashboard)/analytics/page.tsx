"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Users,
  FileText,
  Sparkles,
  Megaphone,
  TrendingUp,
  BarChart3,
  Download,
  ArrowUpRight,
  ArrowDownRight,
} from "lucide-react";
import { format, subDays, startOfDay, isWithinInterval } from "date-fns";
import toast from "react-hot-toast";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
} from "recharts";

const COLORS = ["#ec4899", "#8b5cf6", "#06b6d4", "#f59e0b", "#10b981", "#ef4444"];

type DateRange = "7d" | "14d" | "30d" | "90d";

export default function AnalyticsPage() {
  const [stats, setStats] = useState({
    totalLeads: 0,
    totalPages: 0,
    totalCreatives: 0,
    totalCampaigns: 0,
    activeCampaigns: 0,
    publishedPages: 0,
    conversionRate: 0,
    leadsByProject: [] as { name: string; count: number }[],
    recentLeads: [] as { date: string; count: number }[],
    leadsBySource: [] as { name: string; value: number }[],
    leadsByPlatform: [] as { name: string; value: number }[],
    prevPeriodLeads: 0,
  });
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState<DateRange>("7d");
  const [filterProject, setFilterProject] = useState("all");
  const [projects, setProjects] = useState<{ id: string; name: string }[]>([]);
  const supabase = createClient();

  useEffect(() => {
    loadStats();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dateRange, filterProject]);

  async function loadStats() {
    setLoading(true);
    const days = dateRange === "7d" ? 7 : dateRange === "14d" ? 14 : dateRange === "30d" ? 30 : 90;
    const startDate = subDays(new Date(), days);
    const prevStartDate = subDays(startDate, days);

    const [leadsRes, pagesRes, creativesRes, campaignsRes, projectsRes] =
      await Promise.all([
        supabase.from("leads").select("id, project_id, created_at, utm_source, utm_medium"),
        supabase.from("landing_pages").select("id, status"),
        supabase.from("ad_creatives").select("id, platform"),
        supabase.from("campaigns").select("id, status, platform"),
        supabase.from("projects").select("id, name"),
      ]);

    const allLeads = leadsRes.data || [];
    const projectsList = projectsRes.data || [];
    setProjects(projectsList);

    // Filter leads by project if specified
    const filteredLeads = filterProject === "all"
      ? allLeads
      : allLeads.filter((l) => l.project_id === filterProject);

    // Period leads
    const periodLeads = filteredLeads.filter((l) =>
      isWithinInterval(new Date(l.created_at), { start: startOfDay(startDate), end: new Date() })
    );

    // Previous period leads for comparison
    const prevPeriodLeads = filteredLeads.filter((l) =>
      isWithinInterval(new Date(l.created_at), { start: startOfDay(prevStartDate), end: startOfDay(startDate) })
    );

    // Leads by project
    const projectCounts = new Map<string, number>();
    periodLeads.forEach((lead) => {
      projectCounts.set(lead.project_id, (projectCounts.get(lead.project_id) || 0) + 1);
    });
    const leadsByProject = projectsList
      .map((p) => ({ name: p.name, count: projectCounts.get(p.id) || 0 }))
      .filter((p) => p.count > 0)
      .sort((a, b) => b.count - a.count);

    // Leads by date
    const recentLeads: { date: string; count: number }[] = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = subDays(new Date(), i);
      const dateStr = format(d, "yyyy-MM-dd");
      const count = periodLeads.filter(
        (l) => l.created_at.startsWith(dateStr)
      ).length;
      recentLeads.push({
        date: format(d, days > 14 ? "MMM d" : "EEE"),
        count,
      });
    }

    // Leads by source
    const sourceCounts = new Map<string, number>();
    periodLeads.forEach((lead) => {
      const source = lead.utm_source || "Direct";
      sourceCounts.set(source, (sourceCounts.get(source) || 0) + 1);
    });
    const leadsBySource = Array.from(sourceCounts.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);

    // Leads by platform (from campaigns' creatives platforms)
    const platformCounts = new Map<string, number>();
    periodLeads.forEach((lead) => {
      const medium = lead.utm_medium || "organic";
      platformCounts.set(medium, (platformCounts.get(medium) || 0) + 1);
    });
    const leadsByPlatform = Array.from(platformCounts.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);

    const pages = pagesRes.data || [];
    const campaigns = campaignsRes.data || [];
    const publishedPages = pages.filter((p) => p.status === "published").length;
    const activeCampaigns = campaigns.filter((c) => c.status === "active").length;
    const conversionRate = publishedPages > 0 ? (periodLeads.length / publishedPages) : 0;

    setStats({
      totalLeads: periodLeads.length,
      totalPages: pages.length,
      totalCreatives: creativesRes.data?.length || 0,
      totalCampaigns: campaigns.length,
      activeCampaigns,
      publishedPages,
      conversionRate,
      leadsByProject,
      recentLeads,
      leadsBySource,
      leadsByPlatform,
      prevPeriodLeads: prevPeriodLeads.length,
    });
    setLoading(false);
  }

  function exportAnalytics() {
    const headers = ["Metric", "Value"];
    const rows = [
      ["Total Leads", String(stats.totalLeads)],
      ["Landing Pages", String(stats.totalPages)],
      ["Published Pages", String(stats.publishedPages)],
      ["Active Campaigns", String(stats.activeCampaigns)],
      ["Creatives", String(stats.totalCreatives)],
      ["Leads per Page", stats.conversionRate.toFixed(1)],
      ["", ""],
      ["Project", "Leads"],
      ...stats.leadsByProject.map((p) => [p.name, String(p.count)]),
      ["", ""],
      ["Source", "Leads"],
      ...stats.leadsBySource.map((s) => [s.name, String(s.value)]),
    ];

    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `analytics-${format(new Date(), "yyyy-MM-dd")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Analytics exported!");
  }

  const leadsTrend = stats.prevPeriodLeads > 0
    ? ((stats.totalLeads - stats.prevPeriodLeads) / stats.prevPeriodLeads) * 100
    : stats.totalLeads > 0 ? 100 : 0;

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Analytics</h1>
          <p className="text-muted-foreground mt-1">
            Overview of your marketing performance
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Select value={filterProject} onValueChange={setFilterProject}>
            <SelectTrigger className="w-[160px]">
              <SelectValue placeholder="All Projects" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Projects</SelectItem>
              {projects.map((p) => (
                <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={dateRange} onValueChange={(v) => setDateRange(v as DateRange)}>
            <SelectTrigger className="w-[130px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7d">Last 7 days</SelectItem>
              <SelectItem value="14d">Last 14 days</SelectItem>
              <SelectItem value="30d">Last 30 days</SelectItem>
              <SelectItem value="90d">Last 90 days</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline" onClick={exportAnalytics}>
            <Download className="w-4 h-4 mr-2" />
            Export
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Total Leads</CardTitle>
            <Users className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalLeads}</div>
            <div className="flex items-center gap-1 mt-1">
              {leadsTrend >= 0 ? (
                <ArrowUpRight className="w-3 h-3 text-emerald-500" />
              ) : (
                <ArrowDownRight className="w-3 h-3 text-red-500" />
              )}
              <span className={`text-xs font-medium ${leadsTrend >= 0 ? "text-emerald-500" : "text-red-500"}`}>
                {Math.abs(leadsTrend).toFixed(1)}% vs prev period
              </span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Published Pages</CardTitle>
            <FileText className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.publishedPages}</div>
            <p className="text-xs text-muted-foreground mt-1">{stats.totalPages} total pages</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Leads per Page</CardTitle>
            <Sparkles className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.conversionRate.toFixed(1)}</div>
            <p className="text-xs text-muted-foreground mt-1">avg conversion metric</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Active Campaigns</CardTitle>
            <Megaphone className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.activeCampaigns}</div>
            <p className="text-xs text-muted-foreground mt-1">{stats.totalCampaigns} total campaigns</p>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* Leads over time - Area Chart */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5" />
              Leads Over Time
            </CardTitle>
          </CardHeader>
          <CardContent>
            {stats.totalLeads === 0 ? (
              <p className="text-center text-muted-foreground py-8">No lead data yet</p>
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <AreaChart data={stats.recentLeads}>
                  <defs>
                    <linearGradient id="leadGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#ec4899" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#ec4899" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-slate-200 dark:stroke-slate-700" />
                  <XAxis dataKey="date" tick={{ fontSize: 12 }} className="text-slate-500" />
                  <YAxis tick={{ fontSize: 12 }} className="text-slate-500" allowDecimals={false} />
                  <Tooltip
                    contentStyle={{ borderRadius: "8px", border: "1px solid #e2e8f0", fontSize: "13px" }}
                  />
                  <Area type="monotone" dataKey="count" stroke="#ec4899" fill="url(#leadGradient)" strokeWidth={2} name="Leads" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Leads by project - Bar Chart */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="w-5 h-5" />
              Leads by Project
            </CardTitle>
          </CardHeader>
          <CardContent>
            {stats.leadsByProject.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">No lead data yet</p>
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={stats.leadsByProject} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" className="stroke-slate-200 dark:stroke-slate-700" />
                  <XAxis type="number" tick={{ fontSize: 12 }} allowDecimals={false} />
                  <YAxis dataKey="name" type="category" tick={{ fontSize: 12 }} width={100} />
                  <Tooltip contentStyle={{ borderRadius: "8px", border: "1px solid #e2e8f0", fontSize: "13px" }} />
                  <Bar dataKey="count" fill="#8b5cf6" radius={[0, 4, 4, 0]} name="Leads" />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Bottom row */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* Leads by Source - Pie Chart */}
        <Card>
          <CardHeader>
            <CardTitle>Leads by Source</CardTitle>
          </CardHeader>
          <CardContent>
            {stats.leadsBySource.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">No source data yet</p>
            ) : (
              <div className="flex items-center gap-6">
                <ResponsiveContainer width="50%" height={200}>
                  <PieChart>
                    <Pie
                      data={stats.leadsBySource}
                      cx="50%"
                      cy="50%"
                      outerRadius={80}
                      dataKey="value"
                      label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                    >
                      {stats.leadsBySource.map((_, index) => (
                        <Cell key={index} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ borderRadius: "8px", border: "1px solid #e2e8f0", fontSize: "13px" }} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="space-y-2">
                  {stats.leadsBySource.map((source, i) => (
                    <div key={source.name} className="flex items-center gap-2 text-sm">
                      <div className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                      <span className="font-medium">{source.name}</span>
                      <span className="text-muted-foreground">{source.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Leads by Medium */}
        <Card>
          <CardHeader>
            <CardTitle>Leads by Medium</CardTitle>
          </CardHeader>
          <CardContent>
            {stats.leadsByPlatform.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">No medium data yet</p>
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={stats.leadsByPlatform}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-slate-200 dark:stroke-slate-700" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} allowDecimals={false} />
                  <Tooltip contentStyle={{ borderRadius: "8px", border: "1px solid #e2e8f0", fontSize: "13px" }} />
                  <Bar dataKey="value" fill="#06b6d4" radius={[4, 4, 0, 0]} name="Leads" />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
