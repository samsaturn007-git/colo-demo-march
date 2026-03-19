"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { format } from "date-fns";
import { motion, AnimatePresence } from "framer-motion";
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
import {
  AlertTriangle,
  ArrowRight,
  Download,
  IndianRupee,
  Search,
  Target,
  Trash2,
  Users,
} from "lucide-react";
import toast from "react-hot-toast";
import type { Lead } from "@/types";

/* ─── Types ───────────────────────────────────────────────── */

type LeadStage = "new" | "qualified" | "follow_up" | "won" | "lost";
type StageFilter = "all" | LeadStage;
type SortMode = "newest" | "score_desc" | "value_desc" | "follow_up_soon";

/* ─── Constants ───────────────────────────────────────────── */

const STAGE_ORDER: LeadStage[] = ["new", "qualified", "follow_up", "won", "lost"];
const OWNER_POOL = ["Aisha", "Rohan", "Meera", "Kabir"];

const STAGE_CONFIG: Record<LeadStage, { label: string; color: string; bg: string; border: string }> = {
  new: { label: "New", color: "text-sky-700", bg: "bg-sky-50", border: "border-sky-200" },
  qualified: { label: "Qualified", color: "text-indigo-700", bg: "bg-indigo-50", border: "border-indigo-200" },
  follow_up: { label: "Follow-up", color: "text-amber-700", bg: "bg-amber-50", border: "border-amber-200" },
  won: { label: "Won", color: "text-emerald-700", bg: "bg-emerald-50", border: "border-emerald-200" },
  lost: { label: "Lost", color: "text-rose-700", bg: "bg-rose-50", border: "border-rose-200" },
};

const OWNER_COLORS: Record<string, string> = {
  Aisha: "from-sky-700 to-sky-600",
  Rohan: "from-indigo-700 to-indigo-600",
  Meera: "from-emerald-700 to-emerald-600",
  Kabir: "from-amber-700 to-amber-600",
};

/* ─── Formatters & Utilities ──────────────────────────────── */

const currencyFormatter = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const compactFormatter = new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 });

function formatMoney(value: number) { return currencyFormatter.format(Math.max(0, value)); }
function safeDate(value: string | null) { if (!value) return new Date(); const d = new Date(value); return Number.isNaN(d.getTime()) ? new Date() : d; }
function stageLabel(stage: LeadStage) { return STAGE_CONFIG[stage].label; }

function nextStage(current: LeadStage): LeadStage {
  const idx = STAGE_ORDER.indexOf(current);
  if (idx === -1 || idx === STAGE_ORDER.length - 1) return current;
  return STAGE_ORDER[idx + 1];
}

function isClosedStage(stage: LeadStage) { return stage === "won" || stage === "lost"; }
function isOverdueLead(lead: Lead, nowMs: number) { return !isClosedStage(lead.stage) && safeDate(lead.follow_up_by).getTime() < nowMs; }
function dueInNextHours(lead: Lead, nowMs: number, hours: number) {
  if (isClosedStage(lead.stage)) return false;
  const delta = safeDate(lead.follow_up_by).getTime() - nowMs;
  return delta >= 0 && delta <= hours * 60 * 60 * 1000;
}

function exportLeadsCsv(leads: Lead[]) {
  if (leads.length === 0) { toast("No leads to export"); return; }
  const header = ["Lead Name", "Email", "Phone", "Project", "Stage", "Heat", "Score", "Owner", "Expected Value INR", "Source", "Medium", "Campaign", "Follow Up By", "Created At"];
  const rows = leads.map((l) => [l.name, l.email, l.phone || "", l.project_id, stageLabel(l.stage), l.heat, String(l.score), l.owner || "", String(l.expected_value), l.utm_source || "", l.utm_medium || "", l.utm_campaign || "", l.follow_up_by ? format(safeDate(l.follow_up_by), "yyyy-MM-dd HH:mm") : "", format(safeDate(l.created_at), "yyyy-MM-dd HH:mm")]);
  const csv = [header, ...rows].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = `crm-leads-${format(new Date(), "yyyy-MM-dd")}.csv`; a.click();
  URL.revokeObjectURL(url);
  toast.success("CRM export ready");
}

/* ─── Animation variants ──────────────────────────────────── */

const fadeUp = { hidden: { opacity: 0, y: 20 }, visible: { opacity: 1, y: 0 } };

/* ─── Main Export ─────────────────────────────────────────── */

export default function LeadsPage() {
  return (
    <Suspense fallback={<div className="flex h-64 items-center justify-center"><Users className="h-8 w-8 animate-pulse text-sky-600" /></div>}>
      <CrmContent />
    </Suspense>
  );
}

/* ─── CRM Content ─────────────────────────────────────────── */

function CrmContent() {
  const searchParams = useSearchParams();
  const preselectedProject = searchParams.get("project");
  const supabase = useMemo(() => createClient(), []);

  const [projects, setProjects] = useState<{ id: string; name: string }[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedProject, setSelectedProject] = useState<string>("");
  const [search, setSearch] = useState("");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [stageFilter, setStageFilter] = useState<StageFilter>("all");
  const [sortMode, setSortMode] = useState<SortMode>("newest");
  const [selectedLeadIds, setSelectedLeadIds] = useState<string[]>([]);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => { const t = window.setInterval(() => setNowMs(Date.now()), 60_000); return () => window.clearInterval(t); }, []);

  /* ─── Fetch data from Supabase ─────────────────────────── */

  const fetchData = useCallback(async () => {
    setLoading(true);
    const [projectsRes, leadsRes] = await Promise.all([
      supabase.from("projects").select("id, name"),
      supabase.from("leads").select("*"),
    ]);

    if (projectsRes.data) setProjects(projectsRes.data);
    if (leadsRes.data) setLeads(leadsRes.data as Lead[]);
    setLoading(false);
  }, [supabase]);

  useEffect(() => { fetchData(); }, [fetchData]);

  /* ─── Default project selection ────────────────────────── */

  useEffect(() => {
    if (projects.length === 0) return;
    if (preselectedProject && projects.some((p) => p.id === preselectedProject)) {
      setSelectedProject(preselectedProject);
      return;
    }
    if (selectedProject && projects.some((p) => p.id === selectedProject)) return;
    setSelectedProject(projects[0].id);
  }, [projects, preselectedProject, selectedProject]);

  const sourceOptions = useMemo(() => Array.from(new Set(leads.map((l) => l.utm_source).filter((s): s is string => Boolean(s?.trim())).map((s) => s.toLowerCase()))).sort(), [leads]);

  const filteredLeads = useMemo(() => {
    const normalized = search.trim().toLowerCase();
    const filtered = leads.filter((lead) => {
      if (lead.project_id !== selectedProject) return false;
      if (sourceFilter !== "all" && (lead.utm_source || "").toLowerCase() !== sourceFilter) return false;
      if (stageFilter !== "all" && lead.stage !== stageFilter) return false;
      if (!normalized) return true;
      return [lead.name, lead.email, lead.phone || "", lead.owner || "", lead.utm_campaign || "", lead.utm_source || ""].join(" ").toLowerCase().includes(normalized);
    });
    const sorted = [...filtered];
    if (sortMode === "score_desc") sorted.sort((a, b) => b.score - a.score);
    else if (sortMode === "value_desc") sorted.sort((a, b) => b.expected_value - a.expected_value);
    else if (sortMode === "follow_up_soon") sorted.sort((a, b) => safeDate(a.follow_up_by).getTime() - safeDate(b.follow_up_by).getTime());
    else sorted.sort((a, b) => safeDate(b.created_at).getTime() - safeDate(a.created_at).getTime());
    return sorted;
  }, [leads, selectedProject, sourceFilter, stageFilter, search, sortMode]);

  const summary = useMemo(() => {
    const agg = filteredLeads.reduce((a, l) => { a.total += 1; a.open += isClosedStage(l.stage) ? 0 : 1; a.qualified += l.stage === "qualified" || l.stage === "won" ? 1 : 0; a.pipelineValue += l.expected_value; a.wonValue += l.stage === "won" ? l.expected_value : 0; a.score += l.score; a.overdue += isOverdueLead(l, nowMs) ? 1 : 0; a.dueSoon += dueInNextHours(l, nowMs, 12) ? 1 : 0; return a; }, { total: 0, open: 0, qualified: 0, pipelineValue: 0, wonValue: 0, score: 0, overdue: 0, dueSoon: 0 });
    return { ...agg, avgScore: agg.total > 0 ? Math.round(agg.score / agg.total) : 0, contactRate: agg.total > 0 ? Math.round((agg.qualified / agg.total) * 100) : 0 };
  }, [filteredLeads, nowMs]);

  const visibleSelectedCount = useMemo(() => filteredLeads.filter((l) => selectedLeadIds.includes(l.id)).length, [filteredLeads, selectedLeadIds]);
  const allVisibleSelected = filteredLeads.length > 0 && visibleSelectedCount === filteredLeads.length;

  /* ─── Mutations ──────────────────────────────────────────── */

  async function updateLead(id: string, patch: Partial<Lead>) {
    setLeads((c) => c.map((l) => (l.id === id ? { ...l, ...patch } : l)));
    await supabase.from("leads").update(patch).eq("id", id);
  }

  async function handleDeleteLead(id: string) {
    if (!confirm("Remove this lead?")) return;
    setLeads((c) => c.filter((l) => l.id !== id));
    setSelectedLeadIds((c) => c.filter((lid) => lid !== id));
    await supabase.from("leads").delete().eq("id", id);
    toast.success("Lead removed");
  }

  async function cycleLeadStage(id: string) {
    const lead = leads.find((l) => l.id === id); if (!lead) return;
    const next = nextStage(lead.stage);
    await updateLead(id, { stage: next });
    toast.success(`Lead moved to ${stageLabel(next)}`);
  }

  async function assignOwnersRoundRobin() {
    let cursor = 0;
    const updates: { id: string; owner: string }[] = [];
    setLeads((c) => c.map((l) => {
      if (l.project_id !== selectedProject || isClosedStage(l.stage)) return l;
      const owner = OWNER_POOL[cursor % OWNER_POOL.length];
      cursor += 1;
      updates.push({ id: l.id, owner });
      return { ...l, owner };
    }));
    await Promise.all(updates.map((u) => supabase.from("leads").update({ owner: u.owner }).eq("id", u.id)));
    toast.success("Owners balanced across open leads");
  }

  function toggleLeadSelection(id: string) { setSelectedLeadIds((c) => c.includes(id) ? c.filter((lid) => lid !== id) : [...c, id]); }
  function toggleSelectAllVisible() { const ids = filteredLeads.map((l) => l.id); if (!ids.length) return; setSelectedLeadIds((c) => ids.every((id) => c.includes(id)) ? c.filter((id) => !ids.includes(id)) : Array.from(new Set([...c, ...ids]))); }

  async function applyBulkOwner(owner: string) {
    if (!selectedLeadIds.length) { toast("Select leads first"); return; }
    setLeads((c) => c.map((l) => selectedLeadIds.includes(l.id) ? { ...l, owner } : l));
    await Promise.all(selectedLeadIds.map((id) => supabase.from("leads").update({ owner }).eq("id", id)));
    toast.success(`Assigned ${selectedLeadIds.length} leads to ${owner}`);
  }

  async function applyBulkStage(stage: LeadStage) {
    if (!selectedLeadIds.length) { toast("Select leads first"); return; }
    setLeads((c) => c.map((l) => selectedLeadIds.includes(l.id) ? { ...l, stage } : l));
    await Promise.all(selectedLeadIds.map((id) => supabase.from("leads").update({ stage }).eq("id", id)));
    toast.success(`Moved ${selectedLeadIds.length} leads to ${stageLabel(stage)}`);
  }

  async function deleteSelectedLeads() {
    if (!selectedLeadIds.length) { toast("Select leads first"); return; }
    if (!confirm(`Delete ${selectedLeadIds.length} selected lead(s)?`)) return;
    setLeads((c) => c.filter((l) => !selectedLeadIds.includes(l.id)));
    await Promise.all(selectedLeadIds.map((id) => supabase.from("leads").delete().eq("id", id)));
    setSelectedLeadIds([]);
    toast.success("Selected leads deleted");
  }

  function resetFilters() {
    setSearch("");
    setSourceFilter("all");
    setStageFilter("all");
    setSortMode("newest");
  }

  /* ─── Render ─────────────────────────────────────────────── */

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Users className="h-8 w-8 animate-pulse text-sky-600" />
        <span className="ml-3 text-sm text-slate-500">Loading leads...</span>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-16">
      <div className="space-y-3">
        <div>
          <div className="mb-1.5 flex items-center gap-2 text-xs font-medium text-slate-500">
            <span>Home</span>
            <span>/</span>
            <span className="flex items-center gap-1 text-slate-900">
              <Users className="h-4 w-4" /> CRM
            </span>
          </div>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900">
            Lead Management
          </h1>
          <p className="mt-1 text-sm text-slate-500">Single workspace to triage, assign, and move leads to conversion.</p>
        </div>

        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
          <Card className="border-slate-200 bg-white shadow-sm">
            <CardContent className="p-3">
              <div className="flex flex-wrap items-end gap-2.5">
                <div className="min-w-[220px] flex-1 space-y-1">
                  <Label className="text-[11px] text-slate-500">Search</Label>
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name, email, owner..." className="h-8 pl-9 text-sm" />
                  </div>
                </div>
                <FilterSelect label="Source" value={sourceFilter} onChange={setSourceFilter} options={[{ value: "all", label: "All" }, ...sourceOptions.map((s) => ({ value: s, label: s }))]} />
                <FilterSelect label="Stage" value={stageFilter} onChange={(v) => setStageFilter(v as StageFilter)} options={[{ value: "all", label: "All" }, ...STAGE_ORDER.map((s) => ({ value: s, label: stageLabel(s) }))]} />
                <FilterSelect label="Sort" value={sortMode} onChange={(v) => setSortMode(v as SortMode)} options={[{ value: "newest", label: "Newest" }, { value: "score_desc", label: "Score" }, { value: "value_desc", label: "Value" }, { value: "follow_up_soon", label: "Follow-up" }]} />
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <div className="grid gap-3 lg:grid-cols-[320px_1fr] lg:items-start">
          <div className="w-full space-y-2.5 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-slate-400">Project Context</p>
            <Select value={selectedProject} onValueChange={setSelectedProject}>
              <SelectTrigger className="h-8 border-slate-200 bg-white text-sm font-medium">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {projects.map((project) => (
                  <SelectItem key={project.id} value={project.id}>
                    {project.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Target className="h-3.5 w-3.5 text-emerald-600" />
              {summary.total} leads · {summary.open} open · {summary.overdue} overdue
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" size="sm" className="h-7 border-slate-300 text-xs" onClick={assignOwnersRoundRobin}>
                Auto-Assign
              </Button>
              <Button size="sm" className="h-7 bg-slate-900 text-xs text-white hover:bg-slate-800" onClick={() => exportLeadsCsv(filteredLeads)}>
                <Download className="mr-1.5 h-3.5 w-3.5" /> Export CSV
              </Button>
            </div>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
            <HeroStat label="Total Leads" value={String(summary.total)} sub={`${summary.open} open`} icon={<Users className="h-4 w-4" />} accent="bg-sky-100 text-sky-700" />
            <HeroStat label="Avg Score" value={`${summary.avgScore}`} sub={`${summary.contactRate}% contact`} icon={<Target className="h-4 w-4" />} accent="bg-indigo-100 text-indigo-700" />
            <HeroStat label="Pipeline Value" value={compactFormatter.format(summary.pipelineValue)} sub={`Won ${compactFormatter.format(summary.wonValue)}`} icon={<IndianRupee className="h-4 w-4" />} accent="bg-emerald-100 text-emerald-700" />
            <HeroStat label="Follow-up Risk" value={String(summary.overdue)} sub={`${summary.dueSoon} due soon`} icon={<AlertTriangle className="h-4 w-4" />} accent="bg-amber-100 text-amber-700" />
          </div>
        </div>
      </div>

      {/* ── Bulk Actions Bar ──────────────────────────────── */}
      <AnimatePresence>
        {selectedLeadIds.length > 0 && (
          <motion.div initial={{ opacity: 0, y: -10, height: 0 }} animate={{ opacity: 1, y: 0, height: "auto" }} exit={{ opacity: 0, y: -10, height: 0 }}>
            <Card className="border-slate-300 bg-slate-900">
              <CardContent className="flex flex-wrap items-center justify-between gap-3 p-3">
                <div className="flex items-center gap-2 text-sm text-slate-200">
                  <span className="grid h-7 w-7 place-items-center rounded-full bg-sky-500 text-xs font-bold text-slate-900">{selectedLeadIds.length}</span>
                  <span>lead{selectedLeadIds.length > 1 ? "s" : ""} selected</span>
                  <span className="text-slate-500">·</span>
                  <span className="text-slate-300">{visibleSelectedCount} in view</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button variant="outline" size="sm" className="h-7 border-slate-600 bg-slate-800 text-xs text-slate-200 hover:bg-slate-700" onClick={() => applyBulkOwner("Aisha")}>Assign Aisha</Button>
                  <Button variant="outline" size="sm" className="h-7 border-slate-600 bg-slate-800 text-xs text-slate-200 hover:bg-slate-700" onClick={() => applyBulkStage("qualified")}>Qualify</Button>
                  <Button variant="outline" size="sm" className="h-7 border-slate-600 bg-slate-800 text-xs text-slate-200 hover:bg-slate-700" onClick={() => applyBulkStage("won")}>Mark Won</Button>
                  <Button variant="ghost" size="sm" className="h-7 text-xs text-slate-300 hover:bg-slate-800 hover:text-white" onClick={() => setSelectedLeadIds([])}>Clear</Button>
                  <Button variant="destructive" size="sm" className="h-7 text-xs" onClick={deleteSelectedLeads}>Delete</Button>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Results count ─────────────────────────────────── */}
      <div className="flex items-center justify-between text-sm text-slate-500">
        <p>{filteredLeads.length} lead{filteredLeads.length !== 1 ? "s" : ""} found</p>
      </div>

      {/* ── Main Content ──────────────────────────────────── */}
      {filteredLeads.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-20">
            <div className="grid h-16 w-16 place-items-center rounded-2xl bg-slate-50">
              <Users className="h-8 w-8 text-slate-300" />
            </div>
            <h3 className="mt-4 text-lg font-semibold text-slate-800">No leads match your filters</h3>
            <p className="mt-1 text-sm text-slate-500">Try adjusting your filters or switching projects.</p>
            <Button variant="outline" className="mt-4" onClick={resetFilters}>Reset Filters</Button>
          </CardContent>
        </Card>
      ) : (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <Card className="overflow-hidden border-slate-200 bg-white shadow-md">
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-100/70">
                    <TableHead className="w-10 text-center">
                      <input type="checkbox" checked={allVisibleSelected} onChange={toggleSelectAllVisible} className="h-4 w-4 rounded border-slate-300 accent-slate-900" />
                    </TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wider text-slate-500">Lead</TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wider text-slate-500">Stage</TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wider text-slate-500">Score</TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wider text-slate-500">Owner</TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wider text-slate-500">Value</TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wider text-slate-500">Follow-up</TableHead>
                    <TableHead className="w-[170px] text-right text-xs font-semibold uppercase tracking-wider text-slate-500">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredLeads.map((lead) => {
                    const overdue = isOverdueLead(lead, nowMs);
                    const stageCfg = STAGE_CONFIG[lead.stage];
                    return (
                      <TableRow key={lead.id} className="group transition-colors hover:bg-slate-50">
                        <TableCell className="text-center">
                          <input type="checkbox" checked={selectedLeadIds.includes(lead.id)} onChange={() => toggleLeadSelection(lead.id)} className="h-4 w-4 rounded border-slate-300 accent-slate-900" />
                        </TableCell>
                        <TableCell>
                          <Link
                            href={`/leads/${lead.id}?project=${encodeURIComponent(selectedProject)}`}
                            className="flex w-full items-center gap-3 text-left"
                          >
                            <div className={`grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br ${OWNER_COLORS[lead.owner || ""] || "from-slate-400 to-slate-500"} text-xs font-bold text-white`}>
                              {lead.name.charAt(0)}
                            </div>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-slate-900 hover:underline">{lead.name}</p>
                              <p className="truncate text-xs text-slate-500">{lead.email}</p>
                            </div>
                          </Link>
                        </TableCell>
                        <TableCell>
                          <span className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium ${stageCfg.bg} ${stageCfg.color} ${stageCfg.border}`}>
                            {stageCfg.label}
                          </span>
                        </TableCell>
                        <TableCell>
                          <ScoreRing score={lead.score} size={32} />
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <div className={`grid h-6 w-6 place-items-center rounded-full bg-gradient-to-br ${OWNER_COLORS[lead.owner || ""] || "from-slate-400 to-slate-500"} text-[10px] font-bold text-white`}>
                              {(lead.owner || "?").charAt(0)}
                            </div>
                            <span className="text-sm text-slate-700">{lead.owner || "Unassigned"}</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-sm font-semibold text-slate-800">{formatMoney(lead.expected_value)}</TableCell>
                        <TableCell>
                          <p className={`text-xs font-medium ${overdue ? "text-rose-600" : "text-slate-600"}`}>
                            {lead.follow_up_by ? format(safeDate(lead.follow_up_by), "MMM d, h:mm a") : "Not set"}
                          </p>
                          {overdue && <p className="text-[10px] font-semibold text-rose-500">OVERDUE</p>}
                        </TableCell>
                        <TableCell>
                          <div className="flex justify-end gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                            <Button asChild variant="outline" size="sm" className="h-7 border-slate-300 px-2 text-xs">
                              <Link href={`/leads/${lead.id}?project=${encodeURIComponent(selectedProject)}`}>
                                Manage
                              </Link>
                            </Button>
                            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => cycleLeadStage(lead.id)}>
                              <ArrowRight className="h-3.5 w-3.5" />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-7 w-7 text-rose-600" onClick={() => handleDeleteLead(lead.id)}>
                              <Trash2 className="h-3.5 w-3.5" />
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
        </motion.div>
      )}
    </div>
  );
}

/* ─── Sub-Components ──────────────────────────────────────── */

function HeroStat({ label, value, sub, icon, accent }: { label: string; value: string; sub: string; icon: React.ReactNode; accent: string }) {
  return (
    <motion.div variants={fadeUp} className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
      <div className="flex items-center justify-between">
        <p className="text-[11px] font-semibold uppercase tracking-widest text-slate-500">{label}</p>
        <span className={`grid h-6 w-6 place-items-center rounded-lg ${accent}`}>{icon}</span>
      </div>
      <p className="mt-1 text-xl font-semibold text-slate-900">{value}</p>
      <p className="mt-0.5 text-xs text-slate-600">{sub}</p>
    </motion.div>
  );
}

function ScoreRing({ score, size = 36, dark = false }: { score: number; size?: number; dark?: boolean }) {
  const radius = (size - 6) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;
  const color = score >= 82 ? "#0f766e" : score >= 66 ? "#d97706" : "#475569";

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={dark ? "rgba(255,255,255,0.1)" : "#f1f5f9"} strokeWidth={3} />
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={color} strokeWidth={3} strokeDasharray={circumference} strokeDashoffset={offset} strokeLinecap="round" className="transition-all duration-700" />
      </svg>
      <span className={`absolute text-[10px] font-bold ${dark ? "text-white" : "text-slate-800"}`}>{score}</span>
    </div>
  );
}

function FilterSelect({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[] }) {
  return (
    <div className="min-w-[105px] space-y-1">
      <Label className="text-[11px] text-slate-500">{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
        <SelectContent>{options.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
      </Select>
    </div>
  );
}
