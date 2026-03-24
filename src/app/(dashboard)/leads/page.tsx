"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { format } from "date-fns";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Search, Trash2, Users } from "lucide-react";
import toast from "react-hot-toast";
import type { Lead } from "@/types";

type LeadStage = "new" | "qualified" | "follow_up" | "won" | "lost";
type StageFilter = "all" | LeadStage;

const STAGE_ORDER: LeadStage[] = ["new", "qualified", "follow_up", "won", "lost"];

const STAGE_CONFIG: Record<LeadStage, { label: string; color: string; bg: string; border: string }> = {
  new: {
    label: "New",
    color: "text-sky-700 dark:text-sky-300",
    bg: "bg-sky-50 dark:bg-sky-500/10",
    border: "border-sky-200 dark:border-sky-500/25",
  },
  qualified: {
    label: "Qualified",
    color: "text-indigo-700 dark:text-indigo-300",
    bg: "bg-indigo-50 dark:bg-indigo-500/10",
    border: "border-indigo-200 dark:border-indigo-500/25",
  },
  follow_up: {
    label: "Follow-up",
    color: "text-amber-700 dark:text-amber-300",
    bg: "bg-amber-50 dark:bg-amber-500/10",
    border: "border-amber-200 dark:border-amber-500/25",
  },
  won: {
    label: "Won",
    color: "text-emerald-700 dark:text-emerald-300",
    bg: "bg-emerald-50 dark:bg-emerald-500/10",
    border: "border-emerald-200 dark:border-emerald-500/25",
  },
  lost: {
    label: "Lost",
    color: "text-rose-700 dark:text-rose-300",
    bg: "bg-rose-50 dark:bg-rose-500/10",
    border: "border-rose-200 dark:border-rose-500/25",
  },
};

const OWNER_COLORS: Record<string, string> = {
  Aisha: "from-sky-700 to-sky-600",
  Rohan: "from-indigo-700 to-indigo-600",
  Meera: "from-emerald-700 to-emerald-600",
  Kabir: "from-amber-700 to-amber-600",
};

function safeDate(value: string | null) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function isClosedStage(stage: LeadStage) {
  return stage === "won" || stage === "lost";
}

function stageLabel(stage: LeadStage) {
  return STAGE_CONFIG[stage].label;
}

export default function LeadsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-64 items-center justify-center gap-3">
          <Users className="h-8 w-8 animate-pulse text-sky-600" />
          <span className="text-sm text-muted-foreground">Loading CRM...</span>
        </div>
      }
    >
      <CrmContent />
    </Suspense>
  );
}

function CrmContent() {
  const searchParams = useSearchParams();
  const preselectedProject = searchParams.get("project");
  const supabase = useMemo(() => createClient(), []);

  const [projects, setProjects] = useState<{ id: string; name: string }[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedProject, setSelectedProject] = useState("");
  const [search, setSearch] = useState("");
  const [stageFilter, setStageFilter] = useState<StageFilter>("all");
  const [currentTime] = useState(() => Date.now());

  const fetchData = useCallback(async () => {
    setLoading(true);

    const [projectsRes, leadsRes] = await Promise.all([
      supabase.from("projects").select("id, name"),
      supabase.from("leads").select("*").order("created_at", { ascending: false }),
    ]);

    if (projectsRes.data) setProjects(projectsRes.data);
    if (leadsRes.data) setLeads(leadsRes.data as Lead[]);

    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      void fetchData();
    });

    return () => window.cancelAnimationFrame(frame);
  }, [fetchData]);

  useEffect(() => {
    if (projects.length === 0) return;

    let nextProject = "";
    if (preselectedProject && projects.some((project) => project.id === preselectedProject)) {
      nextProject = preselectedProject;
    } else if (!selectedProject || !projects.some((project) => project.id === selectedProject)) {
      nextProject = projects[0].id;
    }

    if (!nextProject || nextProject === selectedProject) return;

    const frame = window.requestAnimationFrame(() => {
      setSelectedProject(nextProject);
    });

    return () => window.cancelAnimationFrame(frame);
  }, [projects, preselectedProject, selectedProject]);

  const filteredLeads = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return leads
      .filter((lead) => {
        if (selectedProject && lead.project_id !== selectedProject) return false;
        if (stageFilter !== "all" && lead.stage !== stageFilter) return false;
        if (!normalizedSearch) return true;

        return [lead.name, lead.email, lead.phone || "", lead.owner || ""]
          .join(" ")
          .toLowerCase()
          .includes(normalizedSearch);
      })
      .sort((a, b) => {
        const aTime = safeDate(a.created_at)?.getTime() ?? 0;
        const bTime = safeDate(b.created_at)?.getTime() ?? 0;
        return bTime - aTime;
      });
  }, [leads, search, selectedProject, stageFilter]);

  async function handleDeleteLead(id: string) {
    if (!confirm("Remove this lead?")) return;

    setLeads((current) => current.filter((lead) => lead.id !== id));
    await supabase.from("leads").delete().eq("id", id);
    toast.success("Lead removed");
  }

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center gap-3">
        <Users className="h-8 w-8 animate-pulse text-sky-600" />
        <span className="text-sm text-muted-foreground">Loading CRM...</span>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-16">
      <div>
        <div className="mb-1.5 flex items-center gap-2 text-xs font-medium text-muted-foreground">
          <span>Home</span>
          <span>/</span>
          <span className="flex items-center gap-1 text-foreground">
            <Users className="h-4 w-4" /> CRM
          </span>
        </div>
        <h1 className="text-3xl font-semibold tracking-tight text-foreground">CRM</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          View leads, check status, and open any lead for details.
        </p>
      </div>

      <Card className="border-border/70 bg-card/95 shadow-sm">
        <CardContent className="grid gap-3 p-4 md:grid-cols-[220px_minmax(0,1fr)_180px]">
          <div className="space-y-1">
            <Label className="text-[11px] text-muted-foreground">Project</Label>
            <Select
              value={selectedProject}
              onValueChange={setSelectedProject}
              disabled={projects.length === 0}
            >
              <SelectTrigger className="h-9 border-border bg-background/80 text-foreground">
                <SelectValue placeholder={projects.length === 0 ? "No projects" : "Select project"} />
              </SelectTrigger>
              <SelectContent>
                {projects.map((project) => (
                  <SelectItem key={project.id} value={project.id}>
                    {project.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <Label className="text-[11px] text-muted-foreground">Search</Label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search by name, email, phone, or owner"
                className="h-9 border-border bg-background/80 pl-9 text-sm"
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-[11px] text-muted-foreground">Stage</Label>
            <Select value={stageFilter} onValueChange={(value) => setStageFilter(value as StageFilter)}>
              <SelectTrigger className="h-9 border-border bg-background/80 text-foreground">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All stages</SelectItem>
                {STAGE_ORDER.map((stage) => (
                  <SelectItem key={stage} value={stage}>
                    {stageLabel(stage)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <p>
          {filteredLeads.length} lead{filteredLeads.length === 1 ? "" : "s"}
        </p>
      </div>

      {filteredLeads.length === 0 ? (
        <Card className="border-dashed border-border/70 bg-card/90">
          <CardContent className="flex flex-col items-center justify-center py-20 text-center">
            <div className="grid h-16 w-16 place-items-center rounded-2xl bg-muted">
              <Users className="h-8 w-8 text-muted-foreground/50" />
            </div>
            <h3 className="mt-4 text-lg font-semibold text-foreground">No leads found</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Try a different project, search term, or stage filter.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card className="overflow-hidden border-border/70 bg-card/95 shadow-sm">
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/60 hover:bg-muted/60">
                  <TableHead className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Lead
                  </TableHead>
                  <TableHead className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Stage
                  </TableHead>
                  <TableHead className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Owner
                  </TableHead>
                  <TableHead className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Follow-up
                  </TableHead>
                  <TableHead className="w-[150px] text-right text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Actions
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredLeads.map((lead) => {
                  const stageConfig = STAGE_CONFIG[lead.stage as LeadStage] ?? {
                    label: lead.stage ?? "Unknown",
                    color: "text-slate-700 dark:text-slate-300",
                    bg: "bg-slate-50 dark:bg-slate-500/10",
                    border: "border-slate-200 dark:border-slate-500/25",
                  };
                  const followUpDate = safeDate(lead.follow_up_by);
                  const isOverdue =
                    followUpDate !== null &&
                    !isClosedStage(lead.stage) &&
                    followUpDate.getTime() < currentTime;

                  return (
                    <TableRow key={lead.id} className="hover:bg-muted/30">
                      <TableCell>
                        <Link
                          href={`/leads/${lead.id}?project=${encodeURIComponent(selectedProject || lead.project_id)}`}
                          className="flex items-center gap-3"
                        >
                          <div
                            className={`grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br ${
                              OWNER_COLORS[lead.owner || ""] || "from-slate-400 to-slate-500"
                            } text-xs font-bold text-white`}
                          >
                            {lead.name.charAt(0)}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-foreground hover:underline">
                              {lead.name}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">{lead.email}</p>
                          </div>
                        </Link>
                      </TableCell>
                      <TableCell>
                        <span
                          className={`inline-flex items-center rounded-lg border px-2 py-1 text-xs font-medium ${stageConfig.bg} ${stageConfig.color} ${stageConfig.border}`}
                        >
                          {stageConfig.label}
                        </span>
                      </TableCell>
                      <TableCell className="text-sm text-slate-700 dark:text-slate-300">
                        {lead.owner || "Unassigned"}
                      </TableCell>
                      <TableCell>
                        <p
                          className={`text-xs font-medium ${
                            isOverdue ? "text-rose-600 dark:text-rose-400" : "text-muted-foreground"
                          }`}
                        >
                          {followUpDate ? format(followUpDate, "MMM d, h:mm a") : "Not set"}
                        </p>
                        {isOverdue && (
                          <p className="text-[10px] font-semibold text-rose-500 dark:text-rose-400">
                            OVERDUE
                          </p>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-end gap-2">
                          <Button asChild variant="outline" size="sm" className="h-8 px-3 text-xs">
                            <Link
                              href={`/leads/${lead.id}?project=${encodeURIComponent(selectedProject || lead.project_id)}`}
                            >
                              Open
                            </Link>
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-rose-600 hover:bg-rose-500/10 dark:text-rose-400"
                            onClick={() => handleDeleteLead(lead.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
