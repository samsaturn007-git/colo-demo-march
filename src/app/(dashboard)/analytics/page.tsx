"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Users,
  FileText,
  Sparkles,
  Megaphone,
  TrendingUp,
  BarChart3,
} from "lucide-react";

export default function AnalyticsPage() {
  const [stats, setStats] = useState({
    totalLeads: 0,
    totalPages: 0,
    totalCreatives: 0,
    totalCampaigns: 0,
    leadsByProject: [] as { name: string; count: number }[],
    recentLeads: [] as { date: string; count: number }[],
  });
  const [loading, setLoading] = useState(true);
  const supabase = createClient();

  useEffect(() => {
    loadStats();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadStats() {
    const [leadsRes, pagesRes, creativesRes, campaignsRes, projectsRes] =
      await Promise.all([
        supabase.from("leads").select("id, project_id, created_at"),
        supabase.from("landing_pages").select("id"),
        supabase.from("ad_creatives").select("id"),
        supabase.from("campaigns").select("id"),
        supabase.from("projects").select("id, name"),
      ]);

    const leads = leadsRes.data || [];
    const projects = projectsRes.data || [];

    // Leads by project
    const projectCounts = new Map<string, number>();
    leads.forEach((lead) => {
      projectCounts.set(lead.project_id, (projectCounts.get(lead.project_id) || 0) + 1);
    });
    const leadsByProject = projects
      .map((p) => ({ name: p.name, count: projectCounts.get(p.id) || 0 }))
      .filter((p) => p.count > 0)
      .sort((a, b) => b.count - a.count);

    // Leads by date (last 7 days)
    const now = new Date();
    const recentLeads: { date: string; count: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split("T")[0];
      const count = leads.filter(
        (l) => l.created_at.startsWith(dateStr)
      ).length;
      recentLeads.push({
        date: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
        count,
      });
    }

    setStats({
      totalLeads: leads.length,
      totalPages: pagesRes.data?.length || 0,
      totalCreatives: creativesRes.data?.length || 0,
      totalCampaigns: campaignsRes.data?.length || 0,
      leadsByProject,
      recentLeads,
    });
    setLoading(false);
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full" />
      </div>
    );
  }

  const maxLead = Math.max(...stats.recentLeads.map((d) => d.count), 1);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Analytics</h1>
        <p className="text-muted-foreground mt-1">
          Overview of your marketing performance
        </p>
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
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Landing Pages</CardTitle>
            <FileText className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalPages}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Ad Creatives</CardTitle>
            <Sparkles className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalCreatives}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Campaigns</CardTitle>
            <Megaphone className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalCampaigns}</div>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* Leads over time */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5" />
              Leads (Last 7 Days)
            </CardTitle>
          </CardHeader>
          <CardContent>
            {stats.totalLeads === 0 ? (
              <p className="text-center text-muted-foreground py-8">
                No lead data yet
              </p>
            ) : (
              <div className="space-y-2">
                {stats.recentLeads.map((day) => (
                  <div key={day.date} className="flex items-center gap-3">
                    <span className="text-sm text-muted-foreground w-16">
                      {day.date}
                    </span>
                    <div className="flex-1 h-6 bg-muted rounded-full overflow-hidden">
                      <div
                        className="h-full bg-indigo-500 rounded-full transition-all"
                        style={{ width: `${(day.count / maxLead) * 100}%` }}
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

        {/* Leads by project */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="w-5 h-5" />
              Leads by Project
            </CardTitle>
          </CardHeader>
          <CardContent>
            {stats.leadsByProject.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">
                No lead data yet
              </p>
            ) : (
              <div className="space-y-3">
                {stats.leadsByProject.map((project) => (
                  <div key={project.name} className="flex items-center justify-between">
                    <span className="text-sm font-medium">{project.name}</span>
                    <div className="flex items-center gap-2">
                      <div className="w-32 h-4 bg-muted rounded-full overflow-hidden">
                        <div
                          className="h-full bg-purple-500 rounded-full"
                          style={{
                            width: `${(project.count / (stats.leadsByProject[0]?.count || 1)) * 100}%`,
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
      </div>
    </div>
  );
}
