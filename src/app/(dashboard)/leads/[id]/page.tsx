"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { format } from "date-fns";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { createClient } from "@/lib/supabase/client";
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  Clock3,
  Loader2,
  Mail,
  MessageCircle,
  Phone,
  Save,
  Target,
  Trash2,
  UserRound,
} from "lucide-react";
import toast from "react-hot-toast";
import type { Lead } from "@/types";

type LeadStage = "new" | "qualified" | "follow_up" | "won" | "lost";
type TouchpointChannel = "call" | "email" | "whatsapp" | "note";

type Touchpoint = {
  id: string;
  channel: TouchpointChannel;
  summary: string;
  actor: string;
  at: string;
};

const STAGE_ORDER: LeadStage[] = ["new", "qualified", "follow_up", "won", "lost"];
const OWNER_POOL = ["Aisha", "Rohan", "Meera", "Kabir"];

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

const CHANNEL_CONFIG: Record<TouchpointChannel, { label: string; color: string; bg: string }> = {
  call: { label: "Call", color: "text-emerald-700 dark:text-emerald-300", bg: "bg-emerald-50 dark:bg-emerald-500/10" },
  email: { label: "Email", color: "text-blue-700 dark:text-blue-300", bg: "bg-blue-50 dark:bg-blue-500/10" },
  whatsapp: { label: "WhatsApp", color: "text-green-700 dark:text-green-300", bg: "bg-green-50 dark:bg-green-500/10" },
  note: { label: "Note", color: "text-slate-700 dark:text-slate-300", bg: "bg-slate-50 dark:bg-slate-500/10" },
};

const OWNER_COLORS: Record<string, string> = {
  Aisha: "from-sky-700 to-sky-600",
  Rohan: "from-indigo-700 to-indigo-600",
  Meera: "from-emerald-700 to-emerald-600",
  Kabir: "from-amber-700 to-amber-600",
};

const currencyFormatter = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

function safeDate(value: string | null) {
  if (!value) return new Date();
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? new Date() : d;
}

function formatMoney(value: number) {
  return currencyFormatter.format(Math.max(0, value));
}

function nextStage(current: LeadStage): LeadStage {
  const idx = STAGE_ORDER.indexOf(current);
  if (idx === -1 || idx === STAGE_ORDER.length - 1) return current;
  return STAGE_ORDER[idx + 1];
}

export default function LeadDetailPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const supabase = useMemo(() => createClient(), []);

  const leadIdParam = params?.id;
  const leadId = Array.isArray(leadIdParam) ? leadIdParam[0] : leadIdParam;
  const projectQuery = searchParams.get("project") || "";
  const backHref = projectQuery ? `/leads?project=${encodeURIComponent(projectQuery)}` : "/leads";

  const [lead, setLead] = useState<Lead | null>(null);
  const [loading, setLoading] = useState(true);
  const [touchpoints, setTouchpoints] = useState<Touchpoint[]>([]);
  const [noteDraft, setNoteDraft] = useState("");

  // Related data for display
  const [projectName, setProjectName] = useState("");
  const [landingPageTitle, setLandingPageTitle] = useState("");

  const fetchLead = useCallback(async () => {
    if (!leadId) return;

    const { data, error } = await supabase
      .from("leads")
      .select("*")
      .eq("id", leadId)
      .single();

    if (error || !data) {
      setLead(null);
      setLoading(false);
      return;
    }

    setLead(data as Lead);

    // Load related names
    const [projectRes, pageRes] = await Promise.all([
      data.project_id ? supabase.from("projects").select("name").eq("id", data.project_id).single() : null,
      data.landing_page_id ? supabase.from("landing_pages").select("title").eq("id", data.landing_page_id).single() : null,
    ]);

    setProjectName(projectRes?.data?.name || "Unknown");
    setLandingPageTitle(pageRes?.data?.title || "Not linked");
    setLoading(false);
  }, [leadId, supabase]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchLead();
    }, 0);

    return () => window.clearTimeout(timer);
  }, [fetchLead]);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-sky-600" />
      </div>
    );
  }

  if (!lead) {
    return (
      <div className="relative min-h-[70vh] pb-16">
        <div className="mb-6 flex items-center gap-2 text-sm text-muted-foreground">
          <Link href={backHref} className="inline-flex items-center gap-1 hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Back to CRM
          </Link>
        </div>
        <Card className="border-border/70 bg-card/95 shadow-sm">
          <CardContent className="py-16 text-center">
            <h1 className="text-2xl font-semibold text-foreground">Lead not found</h1>
            <p className="mt-2 text-sm text-muted-foreground">This lead may have been removed.</p>
            <Button asChild className="mt-4 bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200">
              <Link href={backHref}>Return to CRM</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const leadData = lead;
  const enquiryMessage = typeof leadData.metadata?.message === "string" ? leadData.metadata.message : "";
  const enquiryCompany = typeof leadData.metadata?.company === "string" ? leadData.metadata.company : "";
  const enquiryEntryPoint = typeof leadData.metadata?.entry_point === "string" ? leadData.metadata.entry_point : "";

  async function updateLead(patch: Partial<Lead>) {
    setLead((current) => {
      if (!current) return current;
      return { ...current, ...patch };
    });
    await supabase.from("leads").update(patch).eq("id", leadData.id);
  }

  async function advanceStage() {
    const next = nextStage(leadData.stage);
    await updateLead({ stage: next });
    toast.success(`Stage moved to ${STAGE_CONFIG[next].label}`);
  }

  async function snoozeFollowUp() {
    await updateLead({
      follow_up_by: new Date(Date.now() + 6 * 60 * 60 * 1000).toISOString(),
    });
    toast.success("Follow-up snoozed by 6 hours");
  }

  function addTouchpoint(channel: TouchpointChannel, summary?: string) {
    const mappedSummary: Record<TouchpointChannel, string> = {
      call: "Completed call and captured objection notes.",
      email: "Shared routine explanation with consultation CTA.",
      whatsapp: "Sent WhatsApp follow-up with scheduling link.",
      note: "Manual strategist note added.",
    };

    const at = new Date().toISOString();
    const item: Touchpoint = {
      id: `${leadData.id}-tp-${Date.now()}`,
      channel,
      summary: summary || mappedSummary[channel],
      actor: leadData.owner || "Unassigned",
      at,
    };

    setTouchpoints((current) => [item, ...current]);
    updateLead({ follow_up_by: new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString() });
    toast.success(`${CHANNEL_CONFIG[channel].label} touchpoint logged`);
  }

  function addManualNote() {
    const trimmed = noteDraft.trim();
    if (!trimmed) return;
    addTouchpoint("note", trimmed);
    setNoteDraft("");
  }

  async function saveLeadChanges() {
    if (!lead) return;
    const { error } = await supabase.from("leads").update({
      stage: lead.stage,
      owner: lead.owner,
      score: lead.score,
      heat: lead.heat,
      expected_value: lead.expected_value,
      follow_up_by: lead.follow_up_by,
      tags: lead.tags,
    }).eq("id", lead.id);

    if (error) {
      toast.error("Failed to save");
    } else {
      toast.success("Lead updates saved");
    }
  }

  async function archiveLead() {
    await supabase.from("leads").delete().eq("id", leadData.id);
    toast.success("Lead archived");
    router.push(backHref);
  }

  const stageConfig = STAGE_CONFIG[leadData.stage as LeadStage] ?? {
    label: leadData.stage ?? "Unknown",
    color: "text-slate-700 dark:text-slate-300",
    bg: "bg-slate-50 dark:bg-slate-500/10",
    border: "border-slate-200 dark:border-slate-500/25",
  };

  return (
    <div className="space-y-6 pb-20">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm font-medium text-muted-foreground">
            <Link href={backHref} className="inline-flex items-center gap-1 hover:text-foreground">
              <ArrowLeft className="h-4 w-4" /> CRM
            </Link>
            <span>/</span>
            <span className="text-foreground/80">Lead Workspace</span>
          </div>
          <h1 className="text-4xl font-semibold tracking-tight text-foreground">Lead Workspace</h1>
          <p className="mt-2 text-muted-foreground">Manage touchpoints, ownership, and next actions from one page.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" className="border-border bg-background/80 text-foreground hover:bg-accent" onClick={saveLeadChanges}>
            <Save className="mr-1.5 h-3.5 w-3.5" /> Save
          </Button>
          <Button asChild variant="outline" size="sm" className="border-border bg-background/80 text-foreground hover:bg-accent">
            <Link href={backHref}>Back to CRM</Link>
          </Button>
        </div>
      </div>

      <Card className="border-border/70 bg-card/95 shadow-sm">
        <CardContent className="p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex min-w-0 items-start gap-4">
              <div className={`grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br ${OWNER_COLORS[leadData.owner || ""] || "from-slate-400 to-slate-500"} text-lg font-bold text-white`}>
                {leadData.name.charAt(0)}
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-2xl font-semibold text-foreground">{leadData.name}</h1>
                <p className="truncate text-sm text-muted-foreground">{leadData.email}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <span className={`rounded-lg border px-2 py-0.5 text-xs font-medium ${stageConfig.bg} ${stageConfig.color} ${stageConfig.border}`}>
                    {stageConfig.label}
                  </span>
                  <span className="rounded-lg border border-border bg-muted px-2 py-0.5 text-xs font-medium text-foreground">{leadData.owner || "Unassigned"}</span>
                </div>
              </div>
            </div>
            <div className="grid gap-2 text-right">
              <p className="text-xs uppercase tracking-widest text-muted-foreground/80">Expected Value</p>
              <p className="text-2xl font-semibold text-foreground">{formatMoney(leadData.expected_value)}</p>
              <p className="text-sm text-muted-foreground">Score {leadData.score}/100</p>
            </div>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <MiniMetric label="Project" value={projectName} />
            <MiniMetric label="Landing Page" value={landingPageTitle} />
            <MiniMetric label="Follow-up" value={leadData.follow_up_by ? format(safeDate(leadData.follow_up_by), "MMM d, h:mm a") : "Not set"} />
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
        <div className="space-y-5">
          <Card className="border-border/70 bg-card/95 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Contact & Attribution</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-border/70 bg-background/40 p-4">
                <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Contact</p>
                <div className="mt-3 space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
                  <p className="flex items-center gap-2"><Mail className="h-4 w-4 text-muted-foreground" /> {leadData.email}</p>
                  <p className="flex items-center gap-2"><Phone className="h-4 w-4 text-muted-foreground" /> {leadData.phone || "No phone provided"}</p>
                  <p className="flex items-center gap-2"><UserRound className="h-4 w-4 text-muted-foreground" /> Owner: {leadData.owner || "Unassigned"}</p>
                </div>
              </div>
              <div className="rounded-xl border border-border/70 bg-background/40 p-4">
                <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Attribution</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <Badge variant="outline" className="text-xs">{leadData.utm_source || "direct"}</Badge>
                  <Badge variant="outline" className="text-xs">{leadData.utm_medium || "session"}</Badge>
                  <Badge variant="outline" className="text-xs">{leadData.utm_campaign || "unknown"}</Badge>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {(leadData.tags || []).map((tag) => (
                    <Badge key={tag} variant="secondary" className="text-xs">{tag}</Badge>
                  ))}
                </div>
                {(enquiryEntryPoint || enquiryCompany || enquiryMessage) && (
                  <div className="mt-4 rounded-xl border border-border/70 bg-muted/40 p-3">
                    <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Enquiry Context</p>
                    <div className="mt-2 space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
                      {enquiryEntryPoint && (
                        <p>Source: {enquiryEntryPoint.replace(/_/g, " ")}</p>
                      )}
                      {enquiryCompany && <p>Company: {enquiryCompany}</p>}
                      {enquiryMessage && (
                        <p className="leading-relaxed text-muted-foreground">{enquiryMessage}</p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/70 bg-card/95 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Interaction Log</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {touchpoints.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border/70 p-4 text-center text-sm text-muted-foreground">No interactions logged yet</p>
              ) : (
                touchpoints.map((tp) => (
                  <div key={tp.id} className="flex items-start gap-3 rounded-xl border border-border/70 bg-muted/40 p-3">
                    <span className={`mt-0.5 shrink-0 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${CHANNEL_CONFIG[tp.channel].bg} ${CHANNEL_CONFIG[tp.channel].color}`}>
                      {tp.channel}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-slate-700 dark:text-slate-300">{tp.summary}</p>
                      <p className="mt-1 text-xs text-muted-foreground">By {tp.actor} · {format(safeDate(tp.at), "MMM d, h:mm a")}</p>
                    </div>
                  </div>
                ))
              )}

              <div className="rounded-xl border border-border/70 bg-background/40 p-3">
                <Label className="text-xs text-muted-foreground">Add manual note</Label>
                <Textarea
                  value={noteDraft}
                  onChange={(event) => setNoteDraft(event.target.value)}
                  placeholder="Add context, objections, or follow-up notes"
                  className="mt-2 min-h-[92px]"
                />
                <div className="mt-2 flex justify-end">
                  <Button size="sm" className="bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200" onClick={addManualNote}>
                    <MessageCircle className="mr-1.5 h-3.5 w-3.5" /> Log Note
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-5 lg:sticky lg:top-6 lg:self-start">
          <Card className="border-border/70 bg-card/95 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Lead Management</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Stage</Label>
                <Select
                  value={leadData.stage}
                  onValueChange={(value) => {
                    const stage = value as LeadStage;
                    updateLead({ stage });
                    toast.success(`Stage updated to ${STAGE_CONFIG[stage].label}`);
                  }}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {STAGE_ORDER.map((stage) => (
                      <SelectItem key={stage} value={stage}>{STAGE_CONFIG[stage].label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Owner</Label>
                <Select
                  value={leadData.owner || ""}
                  onValueChange={(owner) => {
                    updateLead({ owner });
                    toast.success(`Assigned to ${owner}`);
                  }}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {OWNER_POOL.map((owner) => (
                      <SelectItem key={owner} value={owner}>{owner}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <Button variant="outline" size="sm" onClick={snoozeFollowUp}>
                  <Clock3 className="mr-1.5 h-3.5 w-3.5" /> Snooze
                </Button>
                <Button size="sm" className="bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200" onClick={advanceStage}>
                  <ArrowRight className="mr-1.5 h-3.5 w-3.5" /> Advance
                </Button>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {(["call", "email", "whatsapp"] as TouchpointChannel[]).map((channel) => (
                  <Button
                    key={channel}
                    variant="outline"
                    size="sm"
                    className="text-xs"
                    onClick={() => addTouchpoint(channel)}
                  >
                    {CHANNEL_CONFIG[channel].label}
                  </Button>
                ))}
              </div>

              <div className="rounded-xl border border-border/70 bg-muted/40 p-3">
                <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Timeline</p>
                <div className="mt-2 space-y-2 text-sm text-slate-600 dark:text-slate-300">
                  <p className="flex items-center gap-2"><CalendarClock className="h-4 w-4 text-muted-foreground" /> Captured {format(safeDate(leadData.created_at), "MMM d, yyyy h:mm a")}</p>
                  <p className="flex items-center gap-2"><Target className="h-4 w-4 text-muted-foreground" /> Follow-up {leadData.follow_up_by ? format(safeDate(leadData.follow_up_by), "MMM d, yyyy h:mm a") : "Not set"}</p>
                </div>
              </div>

              <Button
                variant="outline"
                size="sm"
                className="w-full border-rose-300 text-rose-700 hover:bg-rose-50 dark:border-rose-500/30 dark:text-rose-300 dark:hover:bg-rose-500/10"
                onClick={archiveLead}
              >
                <Trash2 className="mr-1.5 h-3.5 w-3.5" /> Archive Lead
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function MiniMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border/70 bg-muted/40 p-3">
      <p className="text-[10px] uppercase tracking-widest text-muted-foreground">{label}</p>
      <p className="mt-1 truncate text-sm font-medium text-foreground">{value}</p>
    </div>
  );
}
