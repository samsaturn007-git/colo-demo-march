"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { createClient } from "@/lib/supabase/client";
import {
  Megaphone,
  Plus,
  Loader2,
  Trash2,
  Download,
  Target,
  Play,
  Pause,
  Copy,
  Sparkles,
  TrendingUp,
  IndianRupee,
  SlidersHorizontal,
  LineChart,
  Zap,
} from "lucide-react";
import toast from "react-hot-toast";
import type { Project, Campaign, AdCreative, LandingPage } from "@/types";

type SortMode = "newest" | "budget_desc" | "roas_desc" | "leads_desc";

type StatusFilter = "all" | Campaign["status"];
type ObjectiveFilter = "all" | Campaign["objective"];
type PlatformFilter = "all" | "meta" | "tiktok" | "linkedin" | "x";

const currencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

const compactFormatter = new Intl.NumberFormat("en-IN", {
  notation: "compact",
  maximumFractionDigits: 1,
});

const percentFormatter = new Intl.NumberFormat("en-IN", {
  style: "percent",
  maximumFractionDigits: 1,
});

const PLATFORM_OPTIONS: Array<{ value: PlatformFilter; label: string }> = [
  { value: "meta", label: "Meta (Facebook/Instagram)" },
  { value: "tiktok", label: "TikTok" },
  { value: "linkedin", label: "LinkedIn" },
  { value: "x", label: "X (Twitter)" },
];

function labelForPlatform(platform: string) {
  if (platform === "meta") return "Meta";
  if (platform === "tiktok") return "TikTok";
  if (platform === "linkedin") return "LinkedIn";
  if (platform === "x") return "X";
  return platform;
}

function labelForObjective(objective: Campaign["objective"]) {
  if (objective === "leads") return "Lead Gen";
  if (objective === "traffic") return "Traffic";
  return "Awareness";
}

function formatMoney(value: number) {
  return currencyFormatter.format(Math.max(0, value));
}

function safeNumber(value: number) {
  return Number.isFinite(value) ? value : 0;
}

function estimatePerformance(campaign: Campaign) {
  const cpmByPlatform: Record<string, number> = {
    meta: 220,
    tiktok: 160,
    linkedin: 420,
    x: 260,
  };

  const ctrByPlatform: Record<string, number> = {
    meta: 0.026,
    tiktok: 0.036,
    linkedin: 0.014,
    x: 0.019,
  };

  const leadRateByObjective: Record<Campaign["objective"], number> = {
    leads: 0.11,
    traffic: 0.055,
    awareness: 0.018,
  };

  const leadValueByObjective: Record<Campaign["objective"], number> = {
    leads: 360,
    traffic: 260,
    awareness: 170,
  };

  const statusMultiplier: Record<Campaign["status"], number> = {
    active: 1,
    draft: 0.55,
    paused: 0.12,
  };

  const cpmObjectiveMultiplier: Record<Campaign["objective"], number> = {
    leads: 1.08,
    traffic: 1,
    awareness: 0.9,
  };

  const baseBudget = safeNumber(campaign.budget);
  const dailySpend = baseBudget * statusMultiplier[campaign.status];
  const creativeLift = Math.min(campaign.creatives.length, 5) * 0.035;
  const effectiveCtr = Math.max(0.008, (ctrByPlatform[campaign.platform] ?? 0.02) * (1 + creativeLift));
  const effectiveCpm = (cpmByPlatform[campaign.platform] ?? 240) * cpmObjectiveMultiplier[campaign.objective];

  const impressions = Math.round((dailySpend / Math.max(effectiveCpm, 1)) * 1000);
  const ctr = effectiveCtr;
  const clicks = Math.round(impressions * ctr);
  const leads = Math.round(clicks * leadRateByObjective[campaign.objective]);
  const cpc = clicks > 0 ? dailySpend / clicks : 0;
  const cpl = leads > 0 ? dailySpend / leads : 0;
  const estimatedRevenue = leads * leadValueByObjective[campaign.objective];
  const roas = dailySpend > 0 ? estimatedRevenue / dailySpend : 0;
  const cpm = impressions > 0 ? (dailySpend / impressions) * 1000 : 0;
  const frequency = Math.max(1.2, Math.min(4.8, 1.45 + campaign.creatives.length * 0.22 + (campaign.objective === "awareness" ? 0.4 : 0)));

  const delivery: "On Track" | "Underspending" | "Overspending" | "Paused" =
    campaign.status === "paused"
      ? "Paused"
      : dailySpend < baseBudget * 0.72
        ? "Underspending"
        : dailySpend > baseBudget * 1.08
          ? "Overspending"
          : "On Track";

  const auctionPressure: "Low" | "Medium" | "High" =
    campaign.platform === "linkedin"
      ? "High"
      : campaign.objective === "awareness"
        ? "Low"
        : campaign.platform === "meta"
          ? "Medium"
          : "High";

  const quality = Math.min(
    99,
    Math.max(
      46,
      Math.round(
        56 +
          roas * 9 +
          ctr * 820 +
          (campaign.status === "active" ? 7 : 0) +
          (campaign.objective === "leads" ? 6 : 0) +
          (delivery === "On Track" ? 4 : 0) +
          (auctionPressure === "Low" ? 3 : auctionPressure === "Medium" ? 1 : -2)
      )
    )
  );

  return {
    impressions,
    clicks,
    leads,
    ctr,
    cpc,
    cpm,
    cpl,
    roas,
    frequency,
    delivery,
    auctionPressure,
    dailySpend,
    estimatedRevenue,
    quality,
  };
}

function buildCampaignBrief(
  campaign: Campaign,
  project: Project | undefined,
  campaignCreatives: AdCreative[],
  landingPage: LandingPage | undefined
) {
  const perf = estimatePerformance(campaign);

  return `
CAMPAIGN BRIEF
==============

Campaign: ${campaign.name}
Platform: ${labelForPlatform(campaign.platform)}
Objective: ${labelForObjective(campaign.objective)}
Budget: ${formatMoney(campaign.budget)}/day
Status: ${campaign.status}

PROJECT
-------
Name: ${project?.name || "N/A"}
Industry: ${project?.brand_data?.industry || "N/A"}
Tone: ${project?.brand_data?.tone || "N/A"}

TARGET AUDIENCE
---------------
Age: ${campaign.target_audience.age_range}
Gender: ${campaign.target_audience.gender}
Interests: ${campaign.target_audience.interests.join(", ")}
Locations: ${campaign.target_audience.locations.join(", ")}
Description: ${campaign.target_audience.description}

LANDING PAGE
------------
${landingPage ? `${landingPage.title} (/p/${landingPage.slug})` : "Not linked"}

SIMULATED PERFORMANCE
---------------------
Impressions/day: ${compactFormatter.format(perf.impressions)}
Clicks/day: ${compactFormatter.format(perf.clicks)}
Leads/day: ${compactFormatter.format(perf.leads)}
CTR: ${percentFormatter.format(perf.ctr)}
CPC: ${perf.cpc > 0 ? formatMoney(perf.cpc) : "N/A"}
CPM: ${perf.cpm > 0 ? formatMoney(perf.cpm) : "N/A"}
CPL: ${perf.cpl > 0 ? formatMoney(perf.cpl) : "N/A"}
Frequency: ${perf.frequency.toFixed(1)}
Delivery: ${perf.delivery}
Auction pressure: ${perf.auctionPressure}
ROAS: ${perf.roas.toFixed(2)}x
Quality score: ${perf.quality}/100

CREATIVES (${campaignCreatives.length})
-----------------
${campaignCreatives
  .map(
    (creative, index) => `
Creative ${index + 1}
- Platform: ${labelForPlatform(creative.platform)}
- Format: ${creative.format}
- Headline: ${creative.content.headline}
- Primary text: ${creative.content.primary_text}
- CTA: ${creative.content.cta}
- Status: ${creative.status}`
  )
  .join("\n")}
`.trim();
}

export default function CampaignsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-pink-500" />
        </div>
      }
    >
      <CampaignsContent />
    </Suspense>
  );
}

function CampaignsContent() {
  const searchParams = useSearchParams();
  const preselectedProject = searchParams.get("project");
  const supabase = useMemo(() => createClient(), []);

  const [projects, setProjects] = useState<Project[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [creatives, setCreatives] = useState<AdCreative[]>([]);
  const [landingPages, setLandingPages] = useState<LandingPage[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedProject, setSelectedProject] = useState(preselectedProject || "");
  const [showForm, setShowForm] = useState(false);
  const [expandedCampaignId, setExpandedCampaignId] = useState<string | null>(null);

  const [campaignName, setCampaignName] = useState("");
  const [platform, setPlatform] = useState<PlatformFilter>("meta");
  const [objective, setObjective] = useState<Campaign["objective"]>("leads");
  const [budget, setBudget] = useState("2500");
  const [selectedLandingPage, setSelectedLandingPage] = useState("");
  const [selectedCreativeIds, setSelectedCreativeIds] = useState<string[]>([]);
  const [icp, setIcp] = useState<Campaign["target_audience"] | null>(null);
  const [generatingIcp, setGeneratingIcp] = useState(false);
  const [creating, setCreating] = useState(false);

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [platformFilter, setPlatformFilter] = useState<PlatformFilter>("all");
  const [objectiveFilter, setObjectiveFilter] = useState<ObjectiveFilter>("all");
  const [sortMode, setSortMode] = useState<SortMode>("newest");

  // Fetch all data from Supabase on mount
  useEffect(() => {
    async function fetchData() {
      setLoading(true);
      const [projectsRes, campaignsRes, creativesRes, landingPagesRes] = await Promise.all([
        supabase.from("projects").select("*"),
        supabase.from("campaigns").select("*"),
        supabase.from("ad_creatives").select("*"),
        supabase.from("landing_pages").select("*"),
      ]);

      if (projectsRes.error) {
        toast.error("Failed to load projects");
        console.error(projectsRes.error);
      }
      if (campaignsRes.error) {
        toast.error("Failed to load campaigns");
        console.error(campaignsRes.error);
      }
      if (creativesRes.error) {
        toast.error("Failed to load creatives");
        console.error(creativesRes.error);
      }
      if (landingPagesRes.error) {
        toast.error("Failed to load landing pages");
        console.error(landingPagesRes.error);
      }

      const fetchedProjects = (projectsRes.data || []) as Project[];
      const fetchedCampaigns = (campaignsRes.data || []) as Campaign[];
      const fetchedCreatives = (creativesRes.data || []) as AdCreative[];
      const fetchedLandingPages = (landingPagesRes.data || []) as LandingPage[];

      setProjects(fetchedProjects);
      setCampaigns(fetchedCampaigns);
      setCreatives(fetchedCreatives);
      setLandingPages(fetchedLandingPages);

      // Default selectedProject to first project if not preselected
      if (!preselectedProject && fetchedProjects.length > 0) {
        setSelectedProject(fetchedProjects[0].id);
        // Pre-select first 3 creatives for the default project
        const defaultCreativeIds = fetchedCreatives
          .filter((c) => c.project_id === fetchedProjects[0].id)
          .slice(0, 3)
          .map((c) => c.id);
        setSelectedCreativeIds(defaultCreativeIds);
      } else if (preselectedProject && fetchedProjects.length > 0) {
        // Pre-select first 3 creatives for the preselected project
        const defaultCreativeIds = fetchedCreatives
          .filter((c) => c.project_id === preselectedProject)
          .slice(0, 3)
          .map((c) => c.id);
        setSelectedCreativeIds(defaultCreativeIds);
      }

      setLoading(false);
    }

    fetchData();
  }, [supabase, preselectedProject]);

  // Refetch campaigns from Supabase
  const refetchCampaigns = useCallback(async () => {
    const { data, error } = await supabase.from("campaigns").select("*");
    if (error) {
      toast.error("Failed to refresh campaigns");
      console.error(error);
      return;
    }
    setCampaigns((data || []) as Campaign[]);
  }, [supabase]);

  useEffect(() => {
    if (projects.length === 0) return;
    if (projects.some((projectItem) => projectItem.id === selectedProject)) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSelectedProject(projects[0].id);
  }, [projects, selectedProject]);

  const project = projects.find((item) => item.id === selectedProject);

  const projectCreatives = useMemo(
    () => creatives.filter((creative) => creative.project_id === selectedProject),
    [creatives, selectedProject]
  );

  const projectPages = useMemo(
    () => landingPages.filter((page) => page.project_id === selectedProject),
    [landingPages, selectedProject]
  );

  function handleProjectChange(projectId: string) {
    setSelectedProject(projectId);
    setIcp(null);

    const defaultCreativeIds = creatives
      .filter((creative) => creative.project_id === projectId)
      .slice(0, 3)
      .map((creative) => creative.id);
    setSelectedCreativeIds(defaultCreativeIds);

    const pagesForProject = landingPages.filter((page) => page.project_id === projectId);
    setSelectedLandingPage((current) => (pagesForProject.some((page) => page.id === current) ? current : ""));
  }

  const filteredCampaigns = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    const filtered = campaigns.filter((campaign) => {
      if (campaign.project_id !== selectedProject) return false;
      if (statusFilter !== "all" && campaign.status !== statusFilter) return false;
      if (platformFilter !== "all" && campaign.platform !== platformFilter) return false;
      if (objectiveFilter !== "all" && campaign.objective !== objectiveFilter) return false;
      if (!normalizedQuery) return true;

      return [campaign.name, campaign.platform, campaign.objective]
        .join(" ")
        .toLowerCase()
        .includes(normalizedQuery);
    });

    const sorted = [...filtered];

    if (sortMode === "budget_desc") {
      sorted.sort((a, b) => b.budget - a.budget);
      return sorted;
    }

    if (sortMode === "roas_desc") {
      sorted.sort((a, b) => estimatePerformance(b).roas - estimatePerformance(a).roas);
      return sorted;
    }

    if (sortMode === "leads_desc") {
      sorted.sort((a, b) => estimatePerformance(b).leads - estimatePerformance(a).leads);
      return sorted;
    }

    sorted.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    return sorted;
  }, [campaigns, selectedProject, statusFilter, platformFilter, objectiveFilter, query, sortMode]);

  const summary = useMemo(() => {
    const aggregate = filteredCampaigns.reduce(
      (acc, campaign) => {
        const perf = estimatePerformance(campaign);

        acc.active += campaign.status === "active" ? 1 : 0;
        acc.draft += campaign.status === "draft" ? 1 : 0;
        acc.paused += campaign.status === "paused" ? 1 : 0;

        acc.budget += campaign.budget;
        acc.dailySpend += perf.dailySpend;
        acc.leads += perf.leads;
        acc.clicks += perf.clicks;
        acc.estimatedRevenue += perf.estimatedRevenue;
        acc.quality += perf.quality;
        return acc;
      },
      {
        active: 0,
        draft: 0,
        paused: 0,
        budget: 0,
        dailySpend: 0,
        clicks: 0,
        leads: 0,
        estimatedRevenue: 0,
        quality: 0,
      }
    );

    const avgQuality = filteredCampaigns.length > 0 ? Math.round(aggregate.quality / filteredCampaigns.length) : 0;
    const blendedRoas = aggregate.dailySpend > 0 ? aggregate.estimatedRevenue / aggregate.dailySpend : 0;
    const avgCpl = aggregate.leads > 0 ? aggregate.dailySpend / aggregate.leads : 0;
    const avgCpc = aggregate.clicks > 0 ? aggregate.dailySpend / aggregate.clicks : 0;

    return {
      ...aggregate,
      avgQuality,
      blendedRoas,
      avgCpl,
      avgCpc,
    };
  }, [filteredCampaigns]);

  async function generateIcp() {
    if (!project?.brand_data) {
      toast.error("Select a project with brand data first");
      return;
    }

    const brandData = project.brand_data;
    setGeneratingIcp(true);

    window.setTimeout(() => {
      const generated: Campaign["target_audience"] = {
        age_range: objective === "awareness" ? "20-42" : objective === "traffic" ? "21-38" : "22-37",
        gender: objective === "awareness" ? "All" : "Female",
        interests: [
          ...(brandData.product_features || []).slice(0, 2),
          ...(brandData.usps || []).slice(0, 2),
        ].filter(Boolean),
        locations: ["Mumbai", "Bangalore", "Delhi", "Dubai"],
        description:
          brandData.target_audience ||
          "Performance-focused audience with high intent and strong fit for premium skincare offers.",
      };

      setIcp(generated);
      setGeneratingIcp(false);
      toast.success("Demo ICP generated");
    }, 700);
  }

  async function createCampaign() {
    if (!campaignName.trim()) {
      toast.error("Campaign name is required");
      return;
    }

    if (!selectedProject) {
      toast.error("Select a project first");
      return;
    }

    if (selectedCreativeIds.length === 0) {
      toast.error("Select at least one creative");
      return;
    }

    const numericBudget = Number(budget);
    if (!Number.isFinite(numericBudget) || numericBudget <= 0) {
      toast.error("Enter a valid budget");
      return;
    }

    setCreating(true);

    const fallbackAudience: Campaign["target_audience"] = {
      age_range: objective === "awareness" ? "20-42" : objective === "traffic" ? "21-38" : "22-37",
      gender: "All",
      interests: (project?.brand_data?.product_features || ["Skincare", "Beauty", "Self-care"]).slice(0, 4),
      locations: ["Mumbai", "Bangalore", "Delhi"],
      description:
        project?.brand_data?.target_audience ||
        "High-intent urban audience for conversion-focused skincare campaigns.",
    };

    const newCampaignData = {
      project_id: selectedProject,
      name: campaignName.trim(),
      platform,
      objective,
      budget: Math.max(500, Math.round(numericBudget)),
      landing_page_id: selectedLandingPage || null,
      status: "draft" as const,
      creatives: [...selectedCreativeIds],
      target_audience: icp || fallbackAudience,
      impressions: 0,
      clicks: 0,
      leads_count: 0,
      ctr: 0,
      cpc: 0,
      cpm: 0,
      cpl: 0,
      roas: 0,
      quality_score: 0,
      daily_budget: Math.max(500, Math.round(numericBudget)),
      spend: 0,
    };

    const { data, error } = await supabase.from("campaigns").insert(newCampaignData).select().single();

    if (error) {
      toast.error("Failed to create campaign");
      console.error(error);
      setCreating(false);
      return;
    }

    const newCampaign = data as Campaign;
    setCampaigns((current) => [newCampaign, ...current]);
    setExpandedCampaignId(newCampaign.id);
    setShowForm(false);

    setCampaignName("");
    setBudget("2500");
    setIcp(null);
    setSelectedLandingPage("");
    setCreating(false);
    toast.success("Campaign created");
  }

  function toggleCreative(id: string) {
    setSelectedCreativeIds((current) =>
      current.includes(id) ? current.filter((creativeId) => creativeId !== id) : [...current, id]
    );
  }

  async function cycleCampaignStatus(id: string) {
    const campaign = campaigns.find((c) => c.id === id);
    if (!campaign) return;

    const nextStatus: Campaign["status"] =
      campaign.status === "active" ? "paused" : campaign.status === "paused" ? "active" : "active";

    const { error } = await supabase.from("campaigns").update({ status: nextStatus }).eq("id", id);

    if (error) {
      toast.error("Failed to update campaign status");
      console.error(error);
      return;
    }

    setCampaigns((current) =>
      current.map((c) => (c.id === id ? { ...c, status: nextStatus } : c))
    );
    toast.success("Campaign status updated");
  }

  async function activateDrafts() {
    const draftIds = campaigns
      .filter((c) => c.project_id === selectedProject && c.status === "draft")
      .map((c) => c.id);

    if (draftIds.length === 0) {
      toast("No draft campaigns to activate");
      return;
    }

    const { error } = await supabase
      .from("campaigns")
      .update({ status: "active" })
      .in("id", draftIds);

    if (error) {
      toast.error("Failed to activate drafts");
      console.error(error);
      return;
    }

    setCampaigns((current) =>
      current.map((c) =>
        draftIds.includes(c.id) ? { ...c, status: "active" } : c
      )
    );
    toast.success(`Activated ${draftIds.length} draft campaign${draftIds.length > 1 ? "s" : ""}`);
  }

  async function rebalanceBudgets() {
    const projectCampaigns = campaigns.filter((campaign) => campaign.project_id === selectedProject);

    if (projectCampaigns.length < 2) {
      toast("Add at least two campaigns to rebalance budgets");
      return;
    }

    const totalBudget = projectCampaigns.reduce((sum, campaign) => sum + campaign.budget, 0);
    const weights = projectCampaigns.map((campaign) => {
      const perf = estimatePerformance(campaign);
      const objectiveWeight = campaign.objective === "leads" ? 1.35 : campaign.objective === "traffic" ? 1.1 : 0.9;
      return Math.max(0.45, perf.roas * objectiveWeight);
    });

    const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);

    const updates = projectCampaigns.map((campaign, index) => {
      const nextBudget = Math.max(800, Math.round((totalBudget * weights[index]) / totalWeight));
      const nextStatus = campaign.status === "paused" ? "active" : campaign.status;
      return { id: campaign.id, budget: nextBudget, status: nextStatus };
    });

    // Batch update each campaign
    const results = await Promise.all(
      updates.map((u) =>
        supabase.from("campaigns").update({ budget: u.budget, status: u.status }).eq("id", u.id)
      )
    );

    const hasError = results.some((r) => r.error);
    if (hasError) {
      toast.error("Some budget updates failed");
      await refetchCampaigns();
      return;
    }

    setCampaigns((current) =>
      current.map((campaign) => {
        const update = updates.find((u) => u.id === campaign.id);
        if (!update) return campaign;
        return { ...campaign, budget: update.budget, status: update.status as Campaign["status"] };
      })
    );

    toast.success("Budgets rebalanced using simulated performance");
  }

  async function boostCampaign(id: string) {
    const campaign = campaigns.find((c) => c.id === id);
    if (!campaign) return;

    const newBudget = Math.round(campaign.budget * 1.2);

    const { error } = await supabase
      .from("campaigns")
      .update({ budget: newBudget, status: "active" })
      .eq("id", id);

    if (error) {
      toast.error("Failed to boost campaign");
      console.error(error);
      return;
    }

    setCampaigns((current) =>
      current.map((c) => (c.id === id ? { ...c, budget: newBudget, status: "active" as const } : c))
    );
    toast.success("Campaign budget boosted by 20%");
  }

  async function duplicateCampaign(campaign: Campaign) {
    const { id: _id, created_at: _createdAt, ...rest } = campaign;
    const duplicateData = {
      ...rest,
      name: `${campaign.name} Copy`,
      status: "draft" as const,
    };

    const { data, error } = await supabase.from("campaigns").insert(duplicateData).select().single();

    if (error) {
      toast.error("Failed to duplicate campaign");
      console.error(error);
      return;
    }

    const newCampaign = data as Campaign;
    setCampaigns((current) => [newCampaign, ...current]);
    toast.success("Campaign duplicated");
  }

  async function deleteCampaign(id: string) {
    if (!confirm("Delete this campaign?")) return;

    const { error } = await supabase.from("campaigns").delete().eq("id", id);

    if (error) {
      toast.error("Failed to delete campaign");
      console.error(error);
      return;
    }

    setCampaigns((current) => current.filter((campaign) => campaign.id !== id));
    if (expandedCampaignId === id) setExpandedCampaignId(null);
    toast.success("Campaign removed");
  }

  function exportCampaign(campaign: Campaign) {
    const campaignProject = projects.find((projectItem) => projectItem.id === campaign.project_id);
    const campaignCreatives = creatives.filter((creative) => campaign.creatives.includes(creative.id));
    const page = landingPages.find((landingPage) => landingPage.id === campaign.landing_page_id);

    const brief = buildCampaignBrief(campaign, campaignProject, campaignCreatives, page);
    const blob = new Blob([brief], { type: "text/plain" });
    const url = URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.href = url;
    a.download = `${campaign.name.replace(/\s+/g, "-").toLowerCase()}-brief.txt`;
    a.click();

    URL.revokeObjectURL(url);
    toast.success("Campaign brief exported");
  }

  function exportPlannerCsv() {
    if (filteredCampaigns.length === 0) {
      toast("No campaigns to export");
      return;
    }

    const rows = filteredCampaigns.map((campaign) => {
      const perf = estimatePerformance(campaign);
      const page = landingPages.find((landingPage) => landingPage.id === campaign.landing_page_id);
      return [
        campaign.name,
        labelForPlatform(campaign.platform),
        labelForObjective(campaign.objective),
        campaign.status,
        campaign.budget.toFixed(0),
        perf.leads.toFixed(0),
        perf.roas.toFixed(2),
        page?.slug || "",
      ];
    });

    const header = ["Campaign", "Platform", "Objective", "Status", "Daily Budget", "Leads/Day", "ROAS", "Landing Page"];
    const csv = [header, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.href = url;
    a.download = "campaign-planner.csv";
    a.click();

    URL.revokeObjectURL(url);
    toast.success("Planner CSV exported");
  }

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-pink-500" />
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-20">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-4xl font-semibold tracking-tight">Campaign Command Center</h1>
          <p className="mt-1 text-slate-500">Demo-ready campaign planning, optimization simulations, and export workflows.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={activateDrafts}>
            <Play className="mr-1.5 h-4 w-4" />
            Activate Drafts
          </Button>
          <Button variant="outline" onClick={rebalanceBudgets}>
            <SlidersHorizontal className="mr-1.5 h-4 w-4" />
            Rebalance Budget
          </Button>
          <Button variant="outline" onClick={exportPlannerCsv}>
            <Download className="mr-1.5 h-4 w-4" />
            Export Planner
          </Button>
          <Button className="bg-pink-500 hover:bg-pink-600" onClick={() => setShowForm((current) => !current)}>
            <Plus className="mr-1.5 h-4 w-4" />
            New Campaign
          </Button>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-4">
        <StatCard
          icon={Megaphone}
          label="Active / Draft"
          value={`${summary.active} / ${summary.draft}`}
          detail={`${summary.paused} paused`}
        />
        <StatCard
          icon={IndianRupee}
          label="Planned Budget"
          value={`${formatMoney(summary.budget)}/day`}
          detail={`Spend simulation: ${formatMoney(summary.dailySpend)}`}
        />
        <StatCard
          icon={LineChart}
          label="Estimated Leads"
          value={`${compactFormatter.format(summary.leads)}/day`}
          detail={`Avg CPL ${summary.avgCpl > 0 ? formatMoney(summary.avgCpl) : "N/A"}`}
        />
        <StatCard
          icon={TrendingUp}
          label="Blended ROAS"
          value={`${summary.blendedRoas.toFixed(2)}x`}
          detail={`${summary.avgCpc > 0 ? `Avg CPC ${formatMoney(summary.avgCpc)}` : "Avg CPC N/A"} · Quality ${summary.avgQuality}/100`}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Target className="h-5 w-5" />
            Planner Filters
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-7">
          <div className="space-y-1 md:col-span-2">
            <Label>Search</Label>
            <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Campaign name, platform, objective" />
          </div>

          <div className="space-y-1">
            <Label>Project</Label>
            <Select value={selectedProject} onValueChange={handleProjectChange}>
              <SelectTrigger>
                <SelectValue placeholder="Project" />
              </SelectTrigger>
              <SelectContent>
                {projects.map((projectItem) => (
                  <SelectItem key={projectItem.id} value={projectItem.id}>
                    {projectItem.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <Label>Status</Label>
            <Select value={statusFilter} onValueChange={(value) => setStatusFilter(value as StatusFilter)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="draft">Draft</SelectItem>
                <SelectItem value="paused">Paused</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <Label>Platform</Label>
            <Select value={platformFilter} onValueChange={(value) => setPlatformFilter(value as PlatformFilter)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                {PLATFORM_OPTIONS.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <Label>Objective</Label>
            <Select value={objectiveFilter} onValueChange={(value) => setObjectiveFilter(value as ObjectiveFilter)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="leads">Leads</SelectItem>
                <SelectItem value="traffic">Traffic</SelectItem>
                <SelectItem value="awareness">Awareness</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <Label>Sort</Label>
            <Select value={sortMode} onValueChange={(value) => setSortMode(value as SortMode)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="newest">Newest</SelectItem>
                <SelectItem value="budget_desc">Highest Budget</SelectItem>
                <SelectItem value="roas_desc">Best ROAS</SelectItem>
                <SelectItem value="leads_desc">Most Leads</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle>Create Demo Campaign</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label>Campaign Name</Label>
                <Input value={campaignName} onChange={(event) => setCampaignName(event.target.value)} placeholder="Elana Summer Skin Sprint" />
              </div>
              <div className="space-y-2">
                <Label>Project</Label>
                <Select value={selectedProject} onValueChange={handleProjectChange}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {projects.map((projectItem) => (
                      <SelectItem key={projectItem.id} value={projectItem.id}>
                        {projectItem.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Platform</Label>
                <Select value={platform} onValueChange={(value) => setPlatform(value as PlatformFilter)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PLATFORM_OPTIONS.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Objective</Label>
                <Select value={objective} onValueChange={(value) => setObjective(value as Campaign["objective"])}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="leads">Lead Generation</SelectItem>
                    <SelectItem value="traffic">Traffic</SelectItem>
                    <SelectItem value="awareness">Brand Awareness</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Daily Budget (INR)</Label>
                <Input type="number" value={budget} min="500" onChange={(event) => setBudget(event.target.value)} />
              </div>

              <div className="space-y-2">
                <Label>Landing Page</Label>
                <Select value={selectedLandingPage} onValueChange={setSelectedLandingPage}>
                  <SelectTrigger>
                    <SelectValue placeholder="Optional" />
                  </SelectTrigger>
                  <SelectContent>
                    {projectPages.map((page) => (
                      <SelectItem key={page.id} value={page.id}>
                        {page.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <Separator />

            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <Label className="text-base">Attach Creatives ({selectedCreativeIds.length})</Label>
                <Badge variant="secondary">Demo static selection</Badge>
              </div>
              <div className="grid gap-3 md:grid-cols-3">
                {projectCreatives.map((creative) => (
                  <button
                    key={creative.id}
                    onClick={() => toggleCreative(creative.id)}
                    className={`overflow-hidden rounded-xl border text-left transition ${
                      selectedCreativeIds.includes(creative.id)
                        ? "border-pink-300 ring-2 ring-pink-100"
                        : "border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    <img
                      src={creative.image_url || ""}
                      alt={creative.content.headline}
                      className="h-24 w-full object-cover"
                      onError={(event) => {
                        event.currentTarget.onerror = null;
                        event.currentTarget.src = "https://images.unsplash.com/photo-1744117614140-cc338a716e8d?auto=format&fit=crop&w=900&q=80";
                      }}
                    />
                    <div className="space-y-1 p-3">
                      <p className="line-clamp-1 text-sm font-semibold text-slate-800">{creative.content.headline}</p>
                      <p className="text-xs text-slate-500">{labelForPlatform(creative.platform)} · {creative.format}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <Separator />

            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <Label className="text-base">Target Audience (ICP)</Label>
                <Button variant="outline" size="sm" onClick={generateIcp} disabled={generatingIcp || !selectedProject}>
                  {generatingIcp ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Sparkles className="mr-1.5 h-3.5 w-3.5" />}
                  Auto-Generate
                </Button>
              </div>

              {icp && (
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm">
                  <p><strong>Age:</strong> {icp.age_range}</p>
                  <p><strong>Gender:</strong> {icp.gender}</p>
                  <p className="mt-1"><strong>Description:</strong> {icp.description}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {icp.interests.map((interest) => (
                      <Badge key={interest} variant="secondary" className="text-xs">
                        {interest}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2">
              <Button variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
              <Button onClick={createCampaign} disabled={creating} className="bg-pink-500 hover:bg-pink-600">
                {creating ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Zap className="mr-1.5 h-4 w-4" />}
                Create Campaign
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {filteredCampaigns.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16">
            <Megaphone className="mb-4 h-12 w-12 text-slate-400" />
            <p className="text-lg font-semibold">No campaigns found for this filter set.</p>
            <p className="mt-1 text-sm text-slate-500">Adjust filters or create a new campaign for demo walkthroughs.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredCampaigns.map((campaign) => {
            const perf = estimatePerformance(campaign);
            const campaignProject = projects.find((projectItem) => projectItem.id === campaign.project_id);
            const campaignCreatives = creatives.filter((creative) => campaign.creatives.includes(creative.id));
            const page = landingPages.find((landingPage) => landingPage.id === campaign.landing_page_id);
            const isExpanded = expandedCampaignId === campaign.id;

            return (
              <Card key={campaign.id}>
                <CardContent className="space-y-4 p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-lg font-semibold text-slate-900">{campaign.name}</h3>
                        <Badge variant={campaign.status === "active" ? "default" : "secondary"}>{campaign.status}</Badge>
                        <Badge variant="outline">{labelForObjective(campaign.objective)}</Badge>
                        <Badge variant="secondary">{labelForPlatform(campaign.platform)}</Badge>
                      </div>
                      <p className="text-sm text-slate-500">
                        {campaignProject?.name || "Unknown project"} · {formatMoney(campaign.budget)}/day · {campaign.creatives.length} creatives
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Button variant="outline" size="sm" onClick={() => cycleCampaignStatus(campaign.id)}>
                        {campaign.status === "active" ? <Pause className="mr-1.5 h-3.5 w-3.5" /> : <Play className="mr-1.5 h-3.5 w-3.5" />}
                        {campaign.status === "active" ? "Pause" : "Activate"}
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => boostCampaign(campaign.id)}>
                        <TrendingUp className="mr-1.5 h-3.5 w-3.5" />
                        Boost
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => duplicateCampaign(campaign)}>
                        <Copy className="mr-1.5 h-3.5 w-3.5" />
                        Duplicate
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => exportCampaign(campaign)}>
                        <Download className="mr-1.5 h-3.5 w-3.5" />
                        Export Brief
                      </Button>
                      <Button variant="ghost" size="icon" className="text-rose-500" onClick={() => deleteCampaign(campaign.id)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>

                  <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-6">
                    <MetricTile label="Impressions/day" value={compactFormatter.format(perf.impressions)} />
                    <MetricTile label="Clicks/day" value={compactFormatter.format(perf.clicks)} />
                    <MetricTile label="Leads/day" value={compactFormatter.format(perf.leads)} />
                    <MetricTile label="CTR" value={percentFormatter.format(perf.ctr)} />
                    <MetricTile label="CPL" value={perf.cpl > 0 ? formatMoney(perf.cpl) : "N/A"} />
                    <MetricTile label="CPM" value={perf.cpm > 0 ? formatMoney(perf.cpm) : "N/A"} />
                    <MetricTile label="ROAS" value={`${perf.roas.toFixed(2)}x`} />
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <Badge variant="outline" className="border-slate-300 text-slate-700">
                      Delivery: {perf.delivery}
                    </Badge>
                    <Badge variant="outline" className="border-slate-300 text-slate-700">
                      Auction: {perf.auctionPressure}
                    </Badge>
                    <Badge variant="outline" className="border-slate-300 text-slate-700">
                      Frequency: {perf.frequency.toFixed(1)}
                    </Badge>
                    <Badge variant="outline" className="border-slate-300 text-slate-700">
                      Daily spend: {formatMoney(perf.dailySpend)}
                    </Badge>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>Campaign Quality</span>
                      <span>{perf.quality}/100</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full ${perf.quality >= 75 ? "bg-emerald-500" : perf.quality >= 60 ? "bg-amber-500" : "bg-rose-500"}`}
                        style={{ width: `${perf.quality}%` }}
                      />
                    </div>
                  </div>

                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-slate-600"
                    onClick={() => setExpandedCampaignId((current) => (current === campaign.id ? null : campaign.id))}
                  >
                    {isExpanded ? "Hide details" : "View details"}
                  </Button>

                  {isExpanded && (
                    <div className="grid gap-4 border-t border-slate-100 pt-4 md:grid-cols-[1.05fr_1fr]">
                      <div className="space-y-3">
                        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Target Audience</p>
                        <p className="text-sm text-slate-600">{campaign.target_audience.description}</p>
                        <div className="grid gap-2 text-sm text-slate-600 md:grid-cols-2">
                          <p><strong>Age:</strong> {campaign.target_audience.age_range}</p>
                          <p><strong>Gender:</strong> {campaign.target_audience.gender}</p>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {campaign.target_audience.interests.slice(0, 6).map((interest) => (
                            <Badge key={interest} variant="secondary" className="text-xs">
                              {interest}
                            </Badge>
                          ))}
                        </div>

                        {page && (
                          <div className="rounded-xl border border-slate-200 p-3 text-sm text-slate-600">
                            <p className="font-medium text-slate-800">Landing page linked: {page.title}</p>
                            <Link className="text-pink-600 hover:underline" href={`/p/${page.slug}`} target="_blank">
                              /p/{page.slug}
                            </Link>
                          </div>
                        )}
                      </div>

                      <div className="space-y-3">
                        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Creative Stack</p>
                        {campaignCreatives.length === 0 ? (
                          <p className="rounded-xl border border-dashed border-slate-300 p-4 text-sm text-slate-500">No creatives attached.</p>
                        ) : (
                          campaignCreatives.slice(0, 4).map((creative) => (
                            <div key={creative.id} className="flex items-center gap-3 rounded-xl border border-slate-200 p-3">
                              <img
                                src={creative.image_url || ""}
                                alt={creative.content.headline}
                                className="h-14 w-14 rounded-lg object-cover"
                                onError={(event) => {
                                  event.currentTarget.onerror = null;
                                  event.currentTarget.src = "https://images.unsplash.com/photo-1744117614140-cc338a716e8d?auto=format&fit=crop&w=500&q=80";
                                }}
                              />
                              <div className="min-w-0">
                                <p className="truncate text-sm font-medium text-slate-800">{creative.content.headline}</p>
                                <p className="truncate text-xs text-slate-500">{creative.content.cta} · {creative.format}</p>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  detail,
}: {
  icon: typeof Megaphone;
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs uppercase tracking-[0.16em] text-slate-500">{label}</p>
            <p className="mt-1 text-2xl font-semibold text-slate-900">{value}</p>
            <p className="mt-1 text-xs text-slate-500">{detail}</p>
          </div>
          <span className="rounded-xl bg-pink-50 p-2 text-pink-600">
            <Icon className="h-4 w-4" />
          </span>
        </div>
      </CardContent>
    </Card>
  );
}

function MetricTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
      <p className="text-xs uppercase tracking-[0.14em] text-slate-500">{label}</p>
      <p className="mt-1 text-lg font-semibold text-slate-900">{value}</p>
    </div>
  );
}
