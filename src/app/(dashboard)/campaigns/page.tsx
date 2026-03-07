"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { useModelPreference } from "@/lib/hooks/useModelPreference";
import {
  Megaphone,
  Plus,
  Loader2,
  Trash2,
  Download,
  Target,
  Play,
  Pause,
  Calendar,
  DollarSign,
  Eye,
} from "lucide-react";
import toast from "react-hot-toast";
import { format } from "date-fns";
import type { Project, Campaign, AdCreative, LandingPage } from "@/types";

export default function CampaignsPage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center h-64"><div className="animate-spin w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full" /></div>}>
      <CampaignsContent />
    </Suspense>
  );
}

function CampaignsContent() {
  const searchParams = useSearchParams();
  const preselectedProject = searchParams.get("project");

  const [projects, setProjects] = useState<Project[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [creatives, setCreatives] = useState<AdCreative[]>([]);
  const [landingPages, setLandingPages] = useState<LandingPage[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [generatingIcp, setGeneratingIcp] = useState(false);

  // Form state
  const [selectedProject, setSelectedProject] = useState(preselectedProject || "");
  const [campaignName, setCampaignName] = useState("");
  const [platform, setPlatform] = useState("meta");
  const [objective, setObjective] = useState<"traffic" | "leads" | "awareness">("traffic");
  const [budget, setBudget] = useState("100");
  const [bidStrategy, setBidStrategy] = useState<"cpc" | "cpm" | "cpa">("cpc");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [selectedLandingPage, setSelectedLandingPage] = useState("");
  const [icp, setIcp] = useState<Record<string, unknown> | null>(null);
  const [showForm, setShowForm] = useState(false);

  // Detail view
  const [viewingCampaign, setViewingCampaign] = useState<Campaign | null>(null);

  const { model } = useModelPreference();
  const supabase = createClient();

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadData() {
    const [projectsRes, campaignsRes, creativesRes, pagesRes] = await Promise.all([
      supabase.from("projects").select("*").order("created_at", { ascending: false }),
      supabase.from("campaigns").select("*").order("created_at", { ascending: false }),
      supabase.from("ad_creatives").select("*").order("created_at", { ascending: false }),
      supabase.from("landing_pages").select("*").order("created_at", { ascending: false }),
    ]);
    setProjects(projectsRes.data || []);
    setCampaigns(campaignsRes.data || []);
    setCreatives(creativesRes.data || []);
    setLandingPages(pagesRes.data || []);
    setLoading(false);
  }

  async function generateIcp() {
    const project = projects.find((p) => p.id === selectedProject);
    if (!project?.brand_data) return;

    setGeneratingIcp(true);
    try {
      const res = await fetch("/api/ai/generate-icp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ brandData: project.brand_data, model }),
      });
      const data = await res.json();
      if (data.icp) {
        setIcp(data.icp);
        toast.success("ICP generated!");
      }
    } catch {
      toast.error("Failed to generate ICP");
    } finally {
      setGeneratingIcp(false);
    }
  }

  async function createCampaign() {
    if (!campaignName || !selectedProject) {
      toast.error("Fill in required fields");
      return;
    }

    setCreating(true);
    try {
      const projectCreatives = creatives
        .filter((c) => c.project_id === selectedProject)
        .map((c) => c.id);

      const { data, error } = await supabase
        .from("campaigns")
        .insert({
          project_id: selectedProject,
          name: campaignName,
          platform,
          objective,
          budget: parseFloat(budget),
          bid_strategy: bidStrategy,
          start_date: startDate || null,
          end_date: endDate || null,
          target_audience: icp || {},
          creatives: projectCreatives,
          landing_page_id: selectedLandingPage || null,
          status: "draft",
        })
        .select()
        .single();

      if (error) {
        toast.error(error.message);
        return;
      }

      setCampaigns([data, ...campaigns]);
      setShowForm(false);
      setCampaignName("");
      setIcp(null);
      setStartDate("");
      setEndDate("");
      toast.success("Campaign created!");
    } catch {
      toast.error("Failed to create campaign");
    } finally {
      setCreating(false);
    }
  }

  async function updateCampaignStatus(id: string, status: "draft" | "active" | "paused") {
    const { error } = await supabase
      .from("campaigns")
      .update({ status })
      .eq("id", id);

    if (error) {
      toast.error(error.message);
    } else {
      setCampaigns(campaigns.map((c) => (c.id === id ? { ...c, status } : c)));
      toast.success(`Campaign ${status === "active" ? "activated" : status === "paused" ? "paused" : "set to draft"}!`);
    }
  }

  async function duplicateCampaign(campaign: Campaign) {
    const { data, error } = await supabase
      .from("campaigns")
      .insert({
        project_id: campaign.project_id,
        name: `${campaign.name} (Copy)`,
        platform: campaign.platform,
        objective: campaign.objective,
        budget: campaign.budget,
        bid_strategy: campaign.bid_strategy || "cpc",
        start_date: null,
        end_date: null,
        target_audience: campaign.target_audience,
        creatives: campaign.creatives,
        landing_page_id: campaign.landing_page_id,
        status: "draft",
      })
      .select()
      .single();

    if (error) {
      toast.error(error.message);
    } else {
      setCampaigns([data, ...campaigns]);
      toast.success("Campaign duplicated!");
    }
  }

  async function exportCampaign(campaign: Campaign) {
    const project = projects.find((p) => p.id === campaign.project_id);
    const campaignCreatives = creatives.filter((c) =>
      campaign.creatives?.includes(c.id)
    );
    const landingPage = landingPages.find((p) => p.id === campaign.landing_page_id);

    const brief = `
CAMPAIGN BRIEF
==============

Campaign: ${campaign.name}
Platform: ${campaign.platform}
Objective: ${campaign.objective}
Budget: $${campaign.budget}/day
Bid Strategy: ${campaign.bid_strategy || "CPC"}
Status: ${campaign.status}
${campaign.start_date ? `Start Date: ${format(new Date(campaign.start_date), "MMM d, yyyy")}` : ""}
${campaign.end_date ? `End Date: ${format(new Date(campaign.end_date), "MMM d, yyyy")}` : ""}

PROJECT
-------
Name: ${project?.name || "N/A"}
Industry: ${project?.brand_data?.industry || "N/A"}

TARGET AUDIENCE
---------------
${JSON.stringify(campaign.target_audience, null, 2)}

LANDING PAGE
------------
${landingPage ? `${landingPage.title} (/${landingPage.slug})` : "None assigned"}

AD CREATIVES (${campaignCreatives.length})
-----------------------------------------
${campaignCreatives
        .map(
          (c, i) => `
Creative ${i + 1}:
  Platform: ${c.platform}
  Format: ${c.format}
  Headline: ${c.content?.headline || "N/A"}
  Primary Text: ${c.content?.primary_text || "N/A"}
  CTA: ${c.content?.cta || "N/A"}
`
        )
        .join("")}
`.trim();

    const blob = new Blob([brief], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${campaign.name.replace(/\s+/g, "-").toLowerCase()}-brief.txt`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Campaign brief exported!");
  }

  async function deleteCampaign(id: string) {
    if (!confirm("Delete this campaign?")) return;
    const { error } = await supabase.from("campaigns").delete().eq("id", id);
    if (error) {
      toast.error(error.message);
    } else {
      setCampaigns(campaigns.filter((c) => c.id !== id));
      toast.success("Deleted");
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full" />
      </div>
    );
  }

  const projectPages = landingPages.filter((p) => p.project_id === selectedProject);
  const projectCreativesList = creatives.filter((c) => c.project_id === (viewingCampaign?.project_id || selectedProject));

  const statusColor = (status: string) => {
    switch (status) {
      case "active": return "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400";
      case "paused": return "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-400";
      default: return "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400";
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Campaigns</h1>
          <p className="text-muted-foreground mt-1">
            Plan, organize, and manage your ad campaigns
          </p>
        </div>
        <Button
          className="bg-indigo-600 hover:bg-indigo-700"
          onClick={() => setShowForm(!showForm)}
        >
          <Plus className="w-4 h-4 mr-2" />
          New Campaign
        </Button>
      </div>

      {/* Campaign Form */}
      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle>Create Campaign</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label>Campaign Name</Label>
                <Input
                  value={campaignName}
                  onChange={(e) => setCampaignName(e.target.value)}
                  placeholder="Spring Sale 2026"
                />
              </div>
              <div className="space-y-2">
                <Label>Project</Label>
                <Select value={selectedProject} onValueChange={setSelectedProject}>
                  <SelectTrigger><SelectValue placeholder="Select project" /></SelectTrigger>
                  <SelectContent>
                    {projects.map((p) => (
                      <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Platform</Label>
                <Select value={platform} onValueChange={setPlatform}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="meta">Meta (Facebook/Instagram)</SelectItem>
                    <SelectItem value="tiktok">TikTok</SelectItem>
                    <SelectItem value="linkedin">LinkedIn</SelectItem>
                    <SelectItem value="x">X (Twitter)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Objective</Label>
                <Select value={objective} onValueChange={(v) => setObjective(v as typeof objective)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="traffic">Traffic</SelectItem>
                    <SelectItem value="leads">Lead Generation</SelectItem>
                    <SelectItem value="awareness">Brand Awareness</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Daily Budget ($)</Label>
                <Input
                  type="number"
                  value={budget}
                  onChange={(e) => setBudget(e.target.value)}
                  min="1"
                />
              </div>
              <div className="space-y-2">
                <Label>Bid Strategy</Label>
                <Select value={bidStrategy} onValueChange={(v) => setBidStrategy(v as typeof bidStrategy)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cpc">CPC (Cost per Click)</SelectItem>
                    <SelectItem value="cpm">CPM (Cost per 1000 Impressions)</SelectItem>
                    <SelectItem value="cpa">CPA (Cost per Action)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Start Date (optional)</Label>
                <Input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>End Date (optional)</Label>
                <Input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Landing Page</Label>
                <Select value={selectedLandingPage} onValueChange={setSelectedLandingPage}>
                  <SelectTrigger><SelectValue placeholder="Select page (optional)" /></SelectTrigger>
                  <SelectContent>
                    {projectPages.map((p) => (
                      <SelectItem key={p.id} value={p.id}>{p.title}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* ICP Section */}
            <Separator />
            <div>
              <div className="flex items-center justify-between mb-3">
                <Label className="text-base">Target Audience (ICP)</Label>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={generateIcp}
                  disabled={!selectedProject || generatingIcp}
                >
                  {generatingIcp ? (
                    <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                  ) : (
                    <Target className="w-3 h-3 mr-1" />
                  )}
                  Auto-Generate ICP
                </Button>
              </div>
              {icp && (
                <div className="bg-muted rounded-lg p-4 space-y-2 text-sm">
                  <p><strong>Age:</strong> {String(icp.age_range)}</p>
                  <p><strong>Gender:</strong> {String(icp.gender)}</p>
                  <p><strong>Description:</strong> {String(icp.description)}</p>
                  {Array.isArray(icp.locations) && icp.locations.length > 0 && (
                    <p><strong>Locations:</strong> {icp.locations.join(", ")}</p>
                  )}
                  <div className="flex flex-wrap gap-1">
                    {Array.isArray(icp.interests) && icp.interests.map((interest: string) => (
                      <Badge key={interest} variant="secondary" className="text-xs">
                        {interest}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => setShowForm(false)}>
                Cancel
              </Button>
              <Button
                onClick={createCampaign}
                disabled={creating}
                className="bg-indigo-600 hover:bg-indigo-700"
              >
                {creating ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                Create Campaign
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Campaign Detail View */}
      {viewingCampaign && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-3">
                {viewingCampaign.name}
                <Badge className={statusColor(viewingCampaign.status)}>{viewingCampaign.status}</Badge>
              </CardTitle>
              <Button variant="outline" size="sm" onClick={() => setViewingCampaign(null)}>Close</Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-3">
              <div>
                <p className="text-xs text-muted-foreground uppercase">Platform</p>
                <p className="font-medium capitalize">{viewingCampaign.platform}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground uppercase">Objective</p>
                <p className="font-medium capitalize">{viewingCampaign.objective}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground uppercase">Budget</p>
                <p className="font-medium">${viewingCampaign.budget}/day</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground uppercase">Bid Strategy</p>
                <p className="font-medium uppercase">{viewingCampaign.bid_strategy || "CPC"}</p>
              </div>
              {viewingCampaign.start_date && (
                <div>
                  <p className="text-xs text-muted-foreground uppercase">Start Date</p>
                  <p className="font-medium">{format(new Date(viewingCampaign.start_date), "MMM d, yyyy")}</p>
                </div>
              )}
              {viewingCampaign.end_date && (
                <div>
                  <p className="text-xs text-muted-foreground uppercase">End Date</p>
                  <p className="font-medium">{format(new Date(viewingCampaign.end_date), "MMM d, yyyy")}</p>
                </div>
              )}
            </div>

            {viewingCampaign.target_audience && Object.keys(viewingCampaign.target_audience).length > 0 && (
              <>
                <Separator />
                <div>
                  <p className="text-sm font-medium mb-2">Target Audience</p>
                  <div className="bg-muted rounded-lg p-3 text-sm space-y-1">
                    {viewingCampaign.target_audience.age_range && <p><strong>Age:</strong> {viewingCampaign.target_audience.age_range}</p>}
                    {viewingCampaign.target_audience.gender && <p><strong>Gender:</strong> {viewingCampaign.target_audience.gender}</p>}
                    {viewingCampaign.target_audience.description && <p><strong>Description:</strong> {viewingCampaign.target_audience.description}</p>}
                    {viewingCampaign.target_audience.interests?.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1">
                        {viewingCampaign.target_audience.interests.map((i: string) => (
                          <Badge key={i} variant="secondary" className="text-xs">{i}</Badge>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}

            {/* Connected Creatives */}
            {projectCreativesList.length > 0 && (
              <>
                <Separator />
                <div>
                  <p className="text-sm font-medium mb-2">Connected Creatives ({projectCreativesList.length})</p>
                  <div className="grid gap-2 md:grid-cols-3">
                    {projectCreativesList.slice(0, 6).map((c) => (
                      <div key={c.id} className="border rounded-lg p-3 text-sm">
                        <p className="font-medium truncate">{c.content?.headline}</p>
                        <p className="text-muted-foreground text-xs truncate">{c.content?.primary_text}</p>
                        <div className="flex gap-1 mt-1">
                          <Badge variant="outline" className="text-[10px]">{c.platform}</Badge>
                          <Badge variant="outline" className="text-[10px]">{c.format}</Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}

      {/* Campaigns List */}
      {campaigns.length === 0 && !showForm ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16">
            <Megaphone className="w-12 h-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No campaigns yet</h3>
            <p className="text-muted-foreground">Create your first campaign to get started</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {campaigns.map((campaign) => {
            const project = projects.find((p) => p.id === campaign.project_id);
            return (
              <Card key={campaign.id}>
                <CardContent className="py-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div>
                        <h3 className="font-semibold text-lg">{campaign.name}</h3>
                        <p className="text-sm text-muted-foreground">
                          {project?.name} &middot; {campaign.platform}
                        </p>
                      </div>
                      <Badge className={statusColor(campaign.status)}>
                        {campaign.status}
                      </Badge>
                      <Badge variant="outline">{campaign.objective}</Badge>
                      <Badge variant="outline" className="uppercase text-[10px]">{campaign.bid_strategy || "cpc"}</Badge>
                      <span className="text-sm font-medium flex items-center gap-1">
                        <DollarSign className="w-3 h-3" />{campaign.budget}/day
                      </span>
                      {campaign.start_date && (
                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {format(new Date(campaign.start_date), "MMM d")}
                          {campaign.end_date ? ` - ${format(new Date(campaign.end_date), "MMM d")}` : ""}
                        </span>
                      )}
                    </div>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" onClick={() => setViewingCampaign(campaign)}>
                        <Eye className="w-3 h-3 mr-1" />
                        View
                      </Button>
                      {campaign.status === "draft" && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-emerald-600 border-emerald-200 hover:bg-emerald-50"
                          onClick={() => updateCampaignStatus(campaign.id, "active")}
                        >
                          <Play className="w-3 h-3 mr-1" />
                          Activate
                        </Button>
                      )}
                      {campaign.status === "active" && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-amber-600 border-amber-200 hover:bg-amber-50"
                          onClick={() => updateCampaignStatus(campaign.id, "paused")}
                        >
                          <Pause className="w-3 h-3 mr-1" />
                          Pause
                        </Button>
                      )}
                      {campaign.status === "paused" && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-emerald-600 border-emerald-200 hover:bg-emerald-50"
                          onClick={() => updateCampaignStatus(campaign.id, "active")}
                        >
                          <Play className="w-3 h-3 mr-1" />
                          Resume
                        </Button>
                      )}
                      <Button variant="outline" size="sm" onClick={() => duplicateCampaign(campaign)}>
                        Duplicate
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => exportCampaign(campaign)}
                      >
                        <Download className="w-3 h-3 mr-1" />
                        Export
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-destructive"
                        onClick={() => deleteCampaign(campaign.id)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
