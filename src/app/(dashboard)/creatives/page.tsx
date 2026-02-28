"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useModelPreference } from "@/lib/hooks/useModelPreference";
import {
  Sparkles,
  Loader2,
  Download,
  Copy,
  Trash2,
  Image as ImageIcon,
} from "lucide-react";
import toast from "react-hot-toast";
import type { Project, AdCreative } from "@/types";

interface GeneratedCreative {
  adCopy: Array<{
    headline: string;
    primary_text: string;
    description: string;
    cta: string;
  }>;
  creativeHtml: string;
}

export default function CreativesPage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center h-64"><div className="animate-spin w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full" /></div>}>
      <CreativesContent />
    </Suspense>
  );
}

function CreativesContent() {
  const searchParams = useSearchParams();
  const preselectedProject = searchParams.get("project");

  const [projects, setProjects] = useState<Project[]>([]);
  const [creatives, setCreatives] = useState<AdCreative[]>([]);
  const [selectedProject, setSelectedProject] = useState(preselectedProject || "");
  const [platform, setPlatform] = useState("meta");
  const [format, setFormat] = useState("square");
  const [objective, setObjective] = useState("traffic");
  const [generating, setGenerating] = useState(false);
  const [generated, setGenerated] = useState<GeneratedCreative | null>(null);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();
  const { model } = useModelPreference();

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadData() {
    const [projectsRes, creativesRes] = await Promise.all([
      supabase.from("projects").select("*").order("created_at", { ascending: false }),
      supabase.from("ad_creatives").select("*").order("created_at", { ascending: false }),
    ]);
    setProjects(projectsRes.data || []);
    setCreatives(creativesRes.data || []);
    setLoading(false);
  }

  async function generateCreative() {
    if (!selectedProject) {
      toast.error("Select a project first");
      return;
    }

    const project = projects.find((p) => p.id === selectedProject);
    if (!project?.brand_data) {
      toast.error("Project has no brand data");
      return;
    }

    setGenerating(true);
    try {
      const res = await fetch("/api/ai/generate-creative", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brandData: project.brand_data,
          platform,
          format,
          objective,
          productImages: project.uploaded_images,
          model,
        }),
      });
      const data = await res.json();

      if (data.error) {
        toast.error(data.error);
        return;
      }

      setGenerated(data);
      toast.success("Creatives generated!");
    } catch (error) {
      console.error(error);
      toast.error("Generation failed");
    } finally {
      setGenerating(false);
    }
  }

  async function saveCreative(variant: GeneratedCreative["adCopy"][0]) {
    const { data, error } = await supabase
      .from("ad_creatives")
      .insert({
        project_id: selectedProject,
        type: "image",
        platform,
        format,
        content: variant,
        status: "draft",
      })
      .select()
      .single();

    if (error) {
      toast.error(error.message);
      return;
    }

    setCreatives([data, ...creatives]);
    toast.success("Creative saved!");
  }

  async function deleteCreative(id: string) {
    if (!confirm("Delete this creative?")) return;
    const { error } = await supabase.from("ad_creatives").delete().eq("id", id);
    if (error) {
      toast.error(error.message);
    } else {
      setCreatives(creatives.filter((c) => c.id !== id));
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Ad Creatives</h1>
        <p className="text-muted-foreground mt-1">
          Generate AI-powered ad images and copy for social media
        </p>
      </div>

      {/* Generator */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-purple-500" />
            Generate Ad Creatives
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-2">
              <Label>Project</Label>
              <Select value={selectedProject} onValueChange={setSelectedProject}>
                <SelectTrigger>
                  <SelectValue placeholder="Select project" />
                </SelectTrigger>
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
              <Label>Format</Label>
              <Select value={format} onValueChange={setFormat}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="square">Square (1:1)</SelectItem>
                  <SelectItem value="portrait">Portrait (4:5)</SelectItem>
                  <SelectItem value="landscape">Landscape (16:9)</SelectItem>
                  <SelectItem value="story">Story (9:16)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Objective</Label>
              <Select value={objective} onValueChange={setObjective}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="traffic">Traffic</SelectItem>
                  <SelectItem value="leads">Lead Generation</SelectItem>
                  <SelectItem value="awareness">Brand Awareness</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <Button
            onClick={generateCreative}
            disabled={!selectedProject || generating}
            className="bg-indigo-600 hover:bg-indigo-700"
          >
            {generating ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 mr-2" />
                Generate Creatives
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Generated Results */}
      {generated && (
        <Card>
          <CardHeader>
            <CardTitle>Generated Creatives</CardTitle>
            <CardDescription>Review and save the ad variants</CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="copy">
              <TabsList>
                <TabsTrigger value="copy">Ad Copy Variants</TabsTrigger>
                <TabsTrigger value="visual">Visual Creative</TabsTrigger>
              </TabsList>

              <TabsContent value="copy" className="space-y-4 mt-4">
                {generated.adCopy.map((variant, i) => (
                  <div key={i} className="border rounded-lg p-4 space-y-3">
                    <div className="flex items-start justify-between">
                      <Badge>Variant {i + 1}</Badge>
                      <div className="flex gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            navigator.clipboard.writeText(
                              `${variant.headline}\n\n${variant.primary_text}\n\n${variant.description}`
                            );
                            toast.success("Copied!");
                          }}
                        >
                          <Copy className="w-3 h-3 mr-1" /> Copy
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => saveCreative(variant)}
                        >
                          Save
                        </Button>
                      </div>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground uppercase font-medium">Headline</p>
                      <p className="font-bold text-lg">{variant.headline}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground uppercase font-medium">Primary Text</p>
                      <p>{variant.primary_text}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground uppercase font-medium">Description</p>
                      <p className="text-sm text-muted-foreground">{variant.description}</p>
                    </div>
                    <div>
                      <Badge variant="secondary">{variant.cta}</Badge>
                    </div>
                  </div>
                ))}
              </TabsContent>

              <TabsContent value="visual" className="mt-4">
                <div className="border rounded-lg p-4">
                  <div
                    className="mx-auto"
                    style={{
                      maxWidth: format === "landscape" ? "600px" : format === "story" ? "338px" : "400px",
                    }}
                    dangerouslySetInnerHTML={{ __html: generated.creativeHtml }}
                  />
                </div>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      )}

      {/* Saved Creatives */}
      {creatives.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Saved Creatives</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {creatives.map((creative) => (
                <div key={creative.id} className="border rounded-lg p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex gap-2">
                      <Badge variant="outline">{creative.platform}</Badge>
                      <Badge variant="secondary">{creative.format}</Badge>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-destructive"
                      onClick={() => deleteCreative(creative.id)}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                  <p className="font-bold">{creative.content?.headline}</p>
                  <p className="text-sm text-muted-foreground line-clamp-2">
                    {creative.content?.primary_text}
                  </p>
                  {creative.content?.cta && (
                    <Badge>{creative.content.cta}</Badge>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
