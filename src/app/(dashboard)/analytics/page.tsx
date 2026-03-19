"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  BarChart3,
  FileText,
  Loader2,
  Megaphone,
  RefreshCcw,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Users,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type RangeDays = 7 | 30 | 90;

type LeadRow = {
  id: string;
  project_id: string;
  created_at: string;
  utm_source: string | null;
};

type ProjectRow = {
  id: string;
  name: string;
};

type PageRow = {
  id: string;
  status: "draft" | "published";
};

type CreativeRow = {
  id: string;
  status: "draft" | "approved";
};

type CampaignRow = {
  id: string;
  status: "draft" | "active" | "paused";
};

type CountByLabel = {
  label: string;
  count: number;
  share: number;
};

type TrendPoint = {
  label: string;
  count: number;
};

type AnalyticsSnapshot = {
  totals: {
    allLeads: number;
    totalPages: number;
    totalCreatives: number;
    totalCampaigns: number;
    activeCampaigns: number;
    publishedPages: number;
    approvedCreatives: number;
  };
  currentPeriodLeads: number;
  previousPeriodLeads: number;
  leadGrowthPct: number;
  trend: TrendPoint[];
  leadsByProject: CountByLabel[];
  leadsBySource: CountByLabel[];
};

type WindowBucket = {
  key: string;
  label: string;
};

const RANGE_OPTIONS: Array<{ value: RangeDays; label: string }> = [
  { value: 7, label: "7D" },
  { value: 30, label: "30D" },
  { value: 90, label: "90D" },
];

const compactFormatter = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});

const numberFormatter = new Intl.NumberFormat("en-US");
const dayLabelFormatter = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });

function startOfLocalDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function toLocalDayKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function prettifySource(source: string | null) {
  const raw = (source || "").trim();
  if (!raw) return "Direct / Unknown";
  return raw
    .split(/[\s_-]+/)
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
}

function formatGrowth(value: number) {
  const abs = Math.abs(value);
  const decimals = abs >= 10 ? 0 : 1;
  return `${value >= 0 ? "+" : "-"}${abs.toFixed(decimals)}%`;
}

function buildWindow(rangeDays: RangeDays) {
  const today = startOfLocalDay(new Date());
  const currentStart = new Date(today);
  currentStart.setDate(today.getDate() - (rangeDays - 1));

  const previousStart = new Date(currentStart);
  previousStart.setDate(currentStart.getDate() - rangeDays);

  const buckets: WindowBucket[] = [];
  for (let offset = rangeDays - 1; offset >= 0; offset -= 1) {
    const date = new Date(today);
    date.setDate(today.getDate() - offset);
    buckets.push({
      key: toLocalDayKey(date),
      label: dayLabelFormatter.format(date),
    });
  }

  return {
    currentStartMs: currentStart.getTime(),
    previousStartMs: previousStart.getTime(),
    previousStartIso: previousStart.toISOString(),
    buckets,
  };
}

function percentageShare(count: number, total: number) {
  if (total <= 0) return 0;
  return count / total;
}

export default function AnalyticsPage() {
  const [rangeDays, setRangeDays] = useState<RangeDays>(30);
  const [stats, setStats] = useState<AnalyticsSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const supabase = useMemo(() => createClient(), []);

  const loadStats = useCallback(async () => {
    setError(null);
    setLoading(true);

    try {
      const window = buildWindow(rangeDays);

      // Load all counts and data from Supabase in parallel
      const [
        projectsRes,
        pagesRes,
        creativesRes,
        campaignsRes,
        leadsCountRes,
        leadsRes,
      ] = await Promise.all([
        supabase.from("projects").select("id, name"),
        supabase.from("landing_pages").select("id, status"),
        supabase.from("ad_creatives").select("id, status"),
        supabase.from("campaigns").select("id, status"),
        supabase.from("leads").select("id", { count: "exact", head: true }),
        supabase
          .from("leads")
          .select("id, project_id, created_at, utm_source")
          .gte("created_at", window.previousStartIso),
      ]);

      // Check for errors
      if (projectsRes.error) throw projectsRes.error;
      if (pagesRes.error) throw pagesRes.error;
      if (creativesRes.error) throw creativesRes.error;
      if (campaignsRes.error) throw campaignsRes.error;
      if (leadsCountRes.error) throw leadsCountRes.error;
      if (leadsRes.error) throw leadsRes.error;

      const allLeads = leadsCountRes.count ?? 0;
      const pages = (pagesRes.data ?? []) as PageRow[];
      const creatives = (creativesRes.data ?? []) as CreativeRow[];
      const campaigns = (campaignsRes.data ?? []) as CampaignRow[];
      const projects = (projectsRes.data ?? []) as ProjectRow[];
      const leads = (leadsRes.data ?? []) as LeadRow[];

      const trendMap = new Map<string, number>(
        window.buckets.map((bucket) => [bucket.key, 0]),
      );
      const projectCounts = new Map<string, number>();
      const sourceCounts = new Map<string, number>();

      let currentPeriodLeads = 0;
      let previousPeriodLeads = 0;

      for (const lead of leads) {
        const createdDate = new Date(lead.created_at);
        const createdMs = createdDate.getTime();
        if (Number.isNaN(createdMs)) continue;

        if (createdMs >= window.currentStartMs) {
          currentPeriodLeads += 1;

          const dayKey = toLocalDayKey(createdDate);
          if (trendMap.has(dayKey)) {
            trendMap.set(dayKey, (trendMap.get(dayKey) || 0) + 1);
          }

          projectCounts.set(lead.project_id, (projectCounts.get(lead.project_id) || 0) + 1);

          const source = prettifySource(lead.utm_source);
          sourceCounts.set(source, (sourceCounts.get(source) || 0) + 1);
        } else if (createdMs >= window.previousStartMs) {
          previousPeriodLeads += 1;
        }
      }

      const leadsByProject: CountByLabel[] = projects
        .map((project) => {
          const count = projectCounts.get(project.id) || 0;
          return {
            label: project.name,
            count,
            share: percentageShare(count, currentPeriodLeads),
          };
        })
        .filter((project) => project.count > 0)
        .sort((a, b) => b.count - a.count)
        .slice(0, 6);

      const leadsBySource: CountByLabel[] = Array.from(sourceCounts.entries())
        .map(([label, count]) => ({
          label,
          count,
          share: percentageShare(count, currentPeriodLeads),
        }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 6);

      const trend: TrendPoint[] = window.buckets.map((bucket) => ({
        label: bucket.label,
        count: trendMap.get(bucket.key) || 0,
      }));

      const leadGrowthPct =
        previousPeriodLeads === 0
          ? currentPeriodLeads > 0
            ? 100
            : 0
          : ((currentPeriodLeads - previousPeriodLeads) / previousPeriodLeads) * 100;

      setStats({
        totals: {
          allLeads,
          totalPages: pages.length,
          totalCreatives: creatives.length,
          totalCampaigns: campaigns.length,
          activeCampaigns: campaigns.filter((campaign) => campaign.status === "active").length,
          publishedPages: pages.filter((page) => page.status === "published").length,
          approvedCreatives: creatives.filter((creative) => creative.status === "approved").length,
        },
        currentPeriodLeads,
        previousPeriodLeads,
        leadGrowthPct,
        trend,
        leadsByProject,
        leadsBySource,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unable to load analytics";
      setError(message);
    } finally {
      setLoading(false);
    }
  }, [rangeDays, supabase]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const leadVelocity = useMemo(() => {
    if (!stats) return 0;
    return stats.currentPeriodLeads / rangeDays;
  }, [rangeDays, stats]);

  const leadsPerActiveCampaign = useMemo(() => {
    if (!stats) return 0;
    if (stats.totals.activeCampaigns === 0) return 0;
    return stats.currentPeriodLeads / stats.totals.activeCampaigns;
  }, [stats]);

  const leadsPerPublishedPage = useMemo(() => {
    if (!stats) return 0;
    if (stats.totals.publishedPages === 0) return 0;
    return stats.currentPeriodLeads / stats.totals.publishedPages;
  }, [stats]);

  const peakTrend = useMemo(() => {
    if (!stats) return 1;
    return Math.max(...stats.trend.map((item) => item.count), 1);
  }, [stats]);

  const maxProjectCount = useMemo(() => {
    if (!stats) return 1;
    return Math.max(...stats.leadsByProject.map((item) => item.count), 1);
  }, [stats]);

  const maxSourceCount = useMemo(() => {
    if (!stats) return 1;
    return Math.max(...stats.leadsBySource.map((item) => item.count), 1);
  }, [stats]);

  if (loading && !stats) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="space-y-4">
        <h1 className="text-3xl font-bold">Analytics</h1>
        <Card>
          <CardContent className="py-8 text-sm text-muted-foreground">
            Analytics data is currently unavailable.
          </CardContent>
        </Card>
      </div>
    );
  }

  const topProject = stats.leadsByProject[0];
  const topSource = stats.leadsBySource[0];
  const positiveGrowth = stats.leadGrowthPct >= 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-3xl font-bold">Analytics</h1>
          <p className="text-muted-foreground mt-1">
            Performance overview across leads, campaigns, pages, and creatives.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {RANGE_OPTIONS.map((option) => (
            <Button
              key={option.value}
              variant={rangeDays === option.value ? "default" : "outline"}
              size="sm"
              onClick={() => setRangeDays(option.value)}
              disabled={loading}
            >
              {option.label}
            </Button>
          ))}
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              loadStats();
            }}
            disabled={loading}
          >
            <RefreshCcw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </div>

      {error && (
        <Card className="border-red-200 bg-red-50/40">
          <CardContent className="flex items-center justify-between gap-4 py-4">
            <p className="text-sm text-red-700">{error}</p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                loadStats();
              }}
            >
              Retry
            </Button>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Total Leads</CardTitle>
            <Users className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{numberFormatter.format(stats.totals.allLeads)}</div>
            <p className="text-xs text-muted-foreground mt-1">All-time captured leads</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Leads ({rangeDays}D)</CardTitle>
            <TrendingUp className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="text-2xl font-bold">{numberFormatter.format(stats.currentPeriodLeads)}</div>
            <div className="flex items-center gap-2">
              <Badge
                variant={positiveGrowth ? "secondary" : "outline"}
                className={positiveGrowth ? "bg-emerald-100 text-emerald-700 border-emerald-200" : "bg-rose-50 text-rose-700 border-rose-200"}
              >
                {positiveGrowth ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                {formatGrowth(stats.leadGrowthPct)}
              </Badge>
              <span className="text-xs text-muted-foreground">
                vs previous {rangeDays} days ({numberFormatter.format(stats.previousPeriodLeads)})
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Campaign Coverage</CardTitle>
            <Megaphone className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{compactFormatter.format(leadsPerActiveCampaign || 0)}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Leads per active campaign ({stats.totals.activeCampaigns} active / {stats.totals.totalCampaigns} total)
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Page Productivity</CardTitle>
            <FileText className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{compactFormatter.format(leadsPerPublishedPage || 0)}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Leads per published page ({stats.totals.publishedPages} published / {stats.totals.totalPages} total)
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Creative Readiness</CardTitle>
            <Sparkles className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totals.approvedCreatives}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Approved creatives out of {stats.totals.totalCreatives}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Lead Velocity</CardTitle>
            <BarChart3 className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{leadVelocity.toFixed(1)}</div>
            <p className="text-xs text-muted-foreground mt-1">Average leads per day in the selected range</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5" />
              Lead Trend ({rangeDays}D)
            </CardTitle>
            <CardDescription>Daily lead capture for the selected window.</CardDescription>
          </CardHeader>
          <CardContent>
            {stats.currentPeriodLeads === 0 ? (
              <p className="text-center text-muted-foreground py-8">
                No lead data yet
              </p>
            ) : (
              <div className="space-y-2">
                {stats.trend.map((day) => (
                  <div key={day.label} className="flex items-center gap-3">
                    <span className="text-sm text-muted-foreground w-16">
                      {day.label}
                    </span>
                    <div className="flex-1 h-6 bg-muted rounded-full overflow-hidden">
                      <div
                        className="h-full bg-indigo-500/80 rounded-full transition-all"
                        style={{ width: `${(day.count / peakTrend) * 100}%` }}
                      />
                    </div>
                    <span className="text-sm font-medium w-8 text-right">
                      {day.count}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="w-5 h-5" />
              Leads by Project ({rangeDays}D)
            </CardTitle>
            <CardDescription>Top projects by lead contribution in this window.</CardDescription>
          </CardHeader>
          <CardContent>
            {stats.leadsByProject.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">
                No lead data yet
              </p>
            ) : (
              <div className="space-y-3">
                {stats.leadsByProject.map((project) => (
                  <div key={project.label} className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium truncate pr-3">{project.label}</span>
                      <span className="text-sm text-muted-foreground">
                        {(project.share * 100).toFixed(0)}%
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-4 bg-muted rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-500 rounded-full"
                          style={{
                            width: `${(project.count / maxProjectCount) * 100}%`,
                          }}
                        />
                      </div>
                      <span className="text-sm font-bold w-8 text-right">
                        {project.count}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Source Breakdown ({rangeDays}D)</CardTitle>
            <CardDescription>Where the latest leads are coming from.</CardDescription>
          </CardHeader>
          <CardContent>
            {stats.leadsBySource.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">
                No source data yet
              </p>
            ) : (
              <div className="space-y-3">
                {stats.leadsBySource.map((source) => (
                  <div key={source.label} className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium truncate">{source.label}</span>
                      <span className="text-sm text-muted-foreground">{numberFormatter.format(source.count)}</span>
                    </div>
                    <div className="h-2 rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full rounded-full bg-sky-500"
                        style={{
                          width: `${(source.count / maxSourceCount) * 100}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Insights</CardTitle>
          <CardDescription>Quick takeaways from the selected range.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-3">
          <div className="rounded-lg border p-4">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Top Project</p>
            <p className="mt-1 text-sm font-semibold">{topProject ? topProject.label : "No project data"}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {topProject
                ? `${numberFormatter.format(topProject.count)} leads (${(topProject.share * 100).toFixed(0)}% share)`
                : "Start capturing leads to rank projects."}
            </p>
          </div>
          <div className="rounded-lg border p-4">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Top Source</p>
            <p className="mt-1 text-sm font-semibold">{topSource ? topSource.label : "No source data"}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {topSource
                ? `${numberFormatter.format(topSource.count)} leads in last ${rangeDays} days`
                : "UTM source data will appear here once tracked."}
            </p>
          </div>
          <div className="rounded-lg border p-4">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Efficiency</p>
            <p className="mt-1 text-sm font-semibold">{compactFormatter.format(leadsPerPublishedPage || 0)} leads/page</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {stats.totals.publishedPages > 0
                ? `${stats.totals.publishedPages} published page(s) currently live`
                : "Publish at least one page to track page efficiency."}
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
