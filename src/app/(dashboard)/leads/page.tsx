"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Users,
  Search,
  Download,
  Trash2,
  Eye,
  Mail,
  Phone,
  Flame,
  ThermometerSun,
  Snowflake,
  StickyNote,
  CheckSquare,
  Square,
  Filter,
} from "lucide-react";
import toast from "react-hot-toast";
import { format } from "date-fns";
import type { Lead, Project } from "@/types";

type QualityFilter = "all" | "hot" | "warm" | "cold";

export default function LeadsPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [search, setSearch] = useState("");
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [loading, setLoading] = useState(true);

  const [qualityFilter, setQualityFilter] = useState<QualityFilter>("all");
  const [projectFilter, setProjectFilter] = useState("all");
  const [sourceFilter, setSourceFilter] = useState("all");

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const [editingNotes, setEditingNotes] = useState<string | null>(null);
  const [notesText, setNotesText] = useState("");

  const supabase = createClient();

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadData() {
    const [leadsRes, projectsRes] = await Promise.all([
      supabase.from("leads").select("*").order("created_at", { ascending: false }),
      supabase.from("projects").select("*"),
    ]);
    setLeads(leadsRes.data || []);
    setProjects(projectsRes.data || []);
    setLoading(false);
  }

  function exportCSV() {
    const headers = ["Name", "Email", "Phone", "Quality", "Score", "Source", "Medium", "Campaign", "Notes", "Date"];
    const rows = filteredLeads.map((lead) => [
      lead.name,
      lead.email,
      lead.phone || "",
      lead.quality || "cold",
      String(lead.score || 0),
      lead.utm_source || "",
      lead.utm_medium || "",
      lead.utm_campaign || "",
      (lead.notes || "").replace(/"/g, '""'),
      format(new Date(lead.created_at), "yyyy-MM-dd HH:mm"),
    ]);

    const csv = [headers.join(","), ...rows.map((r) => r.map(v => `"${v}"`).join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `leads-${format(new Date(), "yyyy-MM-dd")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Leads exported!");
  }

  async function deleteLead(id: string) {
    const { error } = await supabase.from("leads").delete().eq("id", id);
    if (error) {
      toast.error(error.message);
    } else {
      setLeads(leads.filter((l) => l.id !== id));
      toast.success("Lead deleted");
    }
  }

  async function bulkDelete() {
    if (selectedIds.size === 0) return;
    if (!confirm(`Delete ${selectedIds.size} leads?`)) return;

    const ids = Array.from(selectedIds);
    const { error } = await supabase.from("leads").delete().in("id", ids);
    if (error) {
      toast.error(error.message);
    } else {
      setLeads(leads.filter((l) => !selectedIds.has(l.id)));
      setSelectedIds(new Set());
      toast.success(`${ids.length} leads deleted`);
    }
  }

  async function bulkSetQuality(quality: "hot" | "warm" | "cold") {
    if (selectedIds.size === 0) return;
    const ids = Array.from(selectedIds);
    const score = quality === "hot" ? 90 : quality === "warm" ? 50 : 10;
    const { error } = await supabase.from("leads").update({ quality, score }).in("id", ids);
    if (error) {
      toast.error(error.message);
    } else {
      setLeads(leads.map((l) => selectedIds.has(l.id) ? { ...l, quality, score } : l));
      setSelectedIds(new Set());
      toast.success(`${ids.length} leads marked as ${quality}`);
    }
  }

  async function updateQuality(id: string, quality: "hot" | "warm" | "cold") {
    const score = quality === "hot" ? 90 : quality === "warm" ? 50 : 10;
    const { error } = await supabase.from("leads").update({ quality, score }).eq("id", id);
    if (error) {
      toast.error(error.message);
    } else {
      setLeads(leads.map((l) => (l.id === id ? { ...l, quality, score } : l)));
      if (selectedLead?.id === id) setSelectedLead({ ...selectedLead, quality, score });
    }
  }

  async function saveNotes(id: string) {
    const { error } = await supabase.from("leads").update({ notes: notesText }).eq("id", id);
    if (error) {
      toast.error(error.message);
    } else {
      setLeads(leads.map((l) => (l.id === id ? { ...l, notes: notesText } : l)));
      if (selectedLead?.id === id) setSelectedLead({ ...selectedLead, notes: notesText });
      setEditingNotes(null);
      toast.success("Notes saved");
    }
  }

  function toggleSelect(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  function toggleSelectAll() {
    if (selectedIds.size === filteredLeads.length) setSelectedIds(new Set());
    else setSelectedIds(new Set(filteredLeads.map((l) => l.id)));
  }

  const uniqueSources = Array.from(new Set(leads.map((l) => l.utm_source).filter(Boolean))) as string[];

  const filteredLeads = leads.filter((lead) => {
    const matchesSearch =
      lead.name.toLowerCase().includes(search.toLowerCase()) ||
      lead.email.toLowerCase().includes(search.toLowerCase()) ||
      (lead.phone && lead.phone.includes(search));
    const matchesQuality = qualityFilter === "all" || (lead.quality || "cold") === qualityFilter;
    const matchesProject = projectFilter === "all" || lead.project_id === projectFilter;
    const matchesSource = sourceFilter === "all" || lead.utm_source === sourceFilter;
    return matchesSearch && matchesQuality && matchesProject && matchesSource;
  });

  const getProjectName = (id: string) => projects.find((p) => p.id === id)?.name || "Unknown";

  const qualityIcon = (quality: string) => {
    switch (quality) {
      case "hot": return <Flame className="w-3.5 h-3.5 text-red-500" />;
      case "warm": return <ThermometerSun className="w-3.5 h-3.5 text-amber-500" />;
      default: return <Snowflake className="w-3.5 h-3.5 text-blue-400" />;
    }
  };

  const qualityColor = (quality: string) => {
    switch (quality) {
      case "hot": return "bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-400";
      case "warm": return "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-400";
      default: return "bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-400";
    }
  };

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
          <h1 className="text-3xl font-bold">Leads</h1>
          <p className="text-muted-foreground mt-1">{leads.length} total leads captured</p>
        </div>
        {leads.length > 0 && (
          <Button variant="outline" onClick={exportCSV}>
            <Download className="w-4 h-4 mr-2" /> Export CSV
          </Button>
        )}
      </div>

      {leads.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16">
            <Users className="w-12 h-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No leads yet</h3>
            <p className="text-muted-foreground">Leads will appear here when visitors submit forms on your landing pages</p>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="flex items-center gap-3 flex-wrap">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search leads..." className="pl-9" />
            </div>
            <Select value={qualityFilter} onValueChange={(v) => setQualityFilter(v as QualityFilter)}>
              <SelectTrigger className="w-[130px]"><Filter className="w-3.5 h-3.5 mr-1" /><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Quality</SelectItem>
                <SelectItem value="hot">Hot</SelectItem>
                <SelectItem value="warm">Warm</SelectItem>
                <SelectItem value="cold">Cold</SelectItem>
              </SelectContent>
            </Select>
            <Select value={projectFilter} onValueChange={setProjectFilter}>
              <SelectTrigger className="w-[160px]"><SelectValue placeholder="All Projects" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Projects</SelectItem>
                {projects.map((p) => (<SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>))}
              </SelectContent>
            </Select>
            {uniqueSources.length > 0 && (
              <Select value={sourceFilter} onValueChange={setSourceFilter}>
                <SelectTrigger className="w-[130px]"><SelectValue placeholder="All Sources" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Sources</SelectItem>
                  {uniqueSources.map((s) => (<SelectItem key={s} value={s}>{s}</SelectItem>))}
                </SelectContent>
              </Select>
            )}
          </div>

          {selectedIds.size > 0 && (
            <div className="flex items-center gap-3 p-3 bg-indigo-50 dark:bg-indigo-900/20 rounded-lg border border-indigo-200 dark:border-indigo-800">
              <span className="text-sm font-medium">{selectedIds.size} selected</span>
              <Button variant="outline" size="sm" onClick={() => bulkSetQuality("hot")}><Flame className="w-3 h-3 mr-1 text-red-500" /> Hot</Button>
              <Button variant="outline" size="sm" onClick={() => bulkSetQuality("warm")}><ThermometerSun className="w-3 h-3 mr-1 text-amber-500" /> Warm</Button>
              <Button variant="outline" size="sm" onClick={() => bulkSetQuality("cold")}><Snowflake className="w-3 h-3 mr-1 text-blue-400" /> Cold</Button>
              <Button variant="outline" size="sm" className="text-destructive" onClick={bulkDelete}><Trash2 className="w-3 h-3 mr-1" /> Delete</Button>
              <Button variant="ghost" size="sm" onClick={() => setSelectedIds(new Set())}>Clear</Button>
            </div>
          )}

          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10">
                      <button onClick={toggleSelectAll}>
                        {selectedIds.size === filteredLeads.length && filteredLeads.length > 0
                          ? <CheckSquare className="w-4 h-4 text-indigo-600" />
                          : <Square className="w-4 h-4 text-slate-400" />}
                      </button>
                    </TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Quality</TableHead>
                    <TableHead>Project</TableHead>
                    <TableHead>Source</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead className="w-24"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredLeads.map((lead) => (
                    <TableRow key={lead.id} className={selectedIds.has(lead.id) ? "bg-indigo-50/50 dark:bg-indigo-900/10" : ""}>
                      <TableCell>
                        <button onClick={() => toggleSelect(lead.id)}>
                          {selectedIds.has(lead.id)
                            ? <CheckSquare className="w-4 h-4 text-indigo-600" />
                            : <Square className="w-4 h-4 text-slate-400" />}
                        </button>
                      </TableCell>
                      <TableCell className="font-medium">{lead.name}</TableCell>
                      <TableCell>{lead.email}</TableCell>
                      <TableCell>
                        <Select value={lead.quality || "cold"} onValueChange={(v) => updateQuality(lead.id, v as "hot" | "warm" | "cold")}>
                          <SelectTrigger className="w-[100px] h-7 text-xs">
                            <div className="flex items-center gap-1.5">{qualityIcon(lead.quality || "cold")}<SelectValue /></div>
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="hot">Hot</SelectItem>
                            <SelectItem value="warm">Warm</SelectItem>
                            <SelectItem value="cold">Cold</SelectItem>
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell><Badge variant="secondary" className="text-xs">{getProjectName(lead.project_id)}</Badge></TableCell>
                      <TableCell>{lead.utm_source ? <Badge variant="outline" className="text-xs">{lead.utm_source}</Badge> : "-"}</TableCell>
                      <TableCell className="text-muted-foreground text-sm">{format(new Date(lead.created_at), "MMM d, yyyy")}</TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button variant="ghost" size="icon" onClick={() => setSelectedLead(lead)}><Eye className="w-4 h-4" /></Button>
                          <Button variant="ghost" size="icon" className="text-destructive" onClick={() => deleteLead(lead.id)}><Trash2 className="w-4 h-4" /></Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}

      <Dialog open={!!selectedLead} onOpenChange={() => { setSelectedLead(null); setEditingNotes(null); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {selectedLead?.name}
              {selectedLead && <Badge className={qualityColor(selectedLead.quality || "cold")}>{qualityIcon(selectedLead.quality || "cold")}<span className="ml-1">{selectedLead.quality || "cold"}</span></Badge>}
            </DialogTitle>
            <DialogDescription>Lead details, attribution, and notes</DialogDescription>
          </DialogHeader>
          {selectedLead && (
            <div className="space-y-4">
              <div className="grid gap-3 grid-cols-2">
                <div>
                  <p className="text-xs text-muted-foreground uppercase">Email</p>
                  <div className="flex items-center gap-1"><Mail className="w-3 h-3 text-muted-foreground" /><p className="font-medium">{selectedLead.email}</p></div>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground uppercase">Phone</p>
                  <div className="flex items-center gap-1"><Phone className="w-3 h-3 text-muted-foreground" /><p className="font-medium">{selectedLead.phone || "N/A"}</p></div>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground uppercase">Project</p>
                  <p className="font-medium">{getProjectName(selectedLead.project_id)}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground uppercase">Date</p>
                  <p className="font-medium">{format(new Date(selectedLead.created_at), "MMM d, yyyy h:mm a")}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground uppercase">Score</p>
                  <p className="font-medium">{selectedLead.score || 0}/100</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground uppercase">Quality</p>
                  <Select value={selectedLead.quality || "cold"} onValueChange={(v) => updateQuality(selectedLead.id, v as "hot" | "warm" | "cold")}>
                    <SelectTrigger className="w-[120px] h-8 text-xs mt-1"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="hot">Hot</SelectItem>
                      <SelectItem value="warm">Warm</SelectItem>
                      <SelectItem value="cold">Cold</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div>
                <p className="text-xs text-muted-foreground uppercase mb-2">UTM Attribution</p>
                <div className="flex flex-wrap gap-2">
                  {selectedLead.utm_source && <Badge variant="outline">Source: {selectedLead.utm_source}</Badge>}
                  {selectedLead.utm_medium && <Badge variant="outline">Medium: {selectedLead.utm_medium}</Badge>}
                  {selectedLead.utm_campaign && <Badge variant="outline">Campaign: {selectedLead.utm_campaign}</Badge>}
                  {!selectedLead.utm_source && !selectedLead.utm_medium && <span className="text-sm text-muted-foreground">No UTM data</span>}
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs text-muted-foreground uppercase flex items-center gap-1"><StickyNote className="w-3 h-3" /> Notes</p>
                  {editingNotes !== selectedLead.id && (
                    <Button variant="ghost" size="sm" className="text-xs h-6" onClick={() => { setEditingNotes(selectedLead.id); setNotesText(selectedLead.notes || ""); }}>
                      {selectedLead.notes ? "Edit" : "Add Note"}
                    </Button>
                  )}
                </div>
                {editingNotes === selectedLead.id ? (
                  <div className="space-y-2">
                    <Textarea value={notesText} onChange={(e) => setNotesText(e.target.value)} placeholder="Add notes about this lead..." rows={3} />
                    <div className="flex gap-2 justify-end">
                      <Button variant="ghost" size="sm" onClick={() => setEditingNotes(null)}>Cancel</Button>
                      <Button size="sm" onClick={() => saveNotes(selectedLead.id)}>Save</Button>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-slate-600 dark:text-slate-300 bg-muted rounded-lg p-3">{selectedLead.notes || "No notes yet."}</p>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
