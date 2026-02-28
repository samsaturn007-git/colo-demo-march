"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
  Users,
  Eye,
} from "lucide-react";
import toast from "react-hot-toast";
import type { Project, Campaign, AdCreative, LandingPage } from "@/types";
import JSZip from "jszip";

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
  const [selectedLandingPage, setSelectedLandingPage] = useState("");
  const [icp, setIcp] = useState<Record<string, unknown> | null>(null);
  const [showForm, setShowForm] = useState(false);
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
      toast.success("Campaign created!");
    } catch {
      toast.error("Failed to create campaign");
    } finally {
      setCreating(false);
    }
  }

  async function exportCampaign(campaign: Campaign) {
    const project = projects.find((p) => p.id === campaign.project_id);
    const campaignCreatives = creatives.filter((c) =>
      campaign.creatives?.includes(c.id)
    );

    const brief = `
CAMPAIGN BRIEF
==============

Campaign: ${campaign.name}
Platform: ${campaign.platform}
Objective: ${campaign.objective}
Budget: $${campaign.budget}
Status: ${campaign.status}

PROJECT
-------
Name: ${project?.name || "N/A"}
Industry: ${project?.brand_data?.industry || "N/A"}

TARGET AUDIENCE
---------------
${JSON.stringify(campaign.target_audience, null, 2)}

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

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Campaigns</h1>
          <p className="text-muted-foreground mt-1">
            Plan, organize, and export your ad campaigns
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
                      <Badge variant={campaign.status === "active" ? "default" : "secondary"}>
                        {campaign.status}
                      </Badge>
                      <Badge variant="outline">{campaign.objective}</Badge>
                      <span className="text-sm font-medium">${campaign.budget}/day</span>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => exportCampaign(campaign)}
                      >
                        <Download className="w-3 h-3 mr-1" />
                        Export Brief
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
