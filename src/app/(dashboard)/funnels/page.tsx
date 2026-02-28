"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Plus,
  FileText,
  ExternalLink,
  Loader2,
  Trash2,
  Eye,
  Copy,
} from "lucide-react";
import toast from "react-hot-toast";
import type { Project, LandingPage } from "@/types";
import { useModelPreference } from "@/lib/hooks/useModelPreference";

export default function FunnelsPage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center h-64"><div className="animate-spin w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full" /></div>}>
      <FunnelsContent />
    </Suspense>
  );
}

function FunnelsContent() {
  const searchParams = useSearchParams();
  const preselectedProject = searchParams.get("project");

  const [projects, setProjects] = useState<Project[]>([]);
  const [pages, setPages] = useState<LandingPage[]>([]);
  const [selectedProject, setSelectedProject] = useState(preselectedProject || "");
  const [template, setTemplate] = useState("modern");
  const [preferences, setPreferences] = useState("");
  const [pageTitle, setPageTitle] = useState("");
  const [generating, setGenerating] = useState(false);
  const [generatedHtml, setGeneratedHtml] = useState("");
  const [showPreview, setShowPreview] = useState(false);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();
  const { model } = useModelPreference();

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadData() {
    const [projectsRes, pagesRes] = await Promise.all([
      supabase.from("projects").select("*").order("created_at", { ascending: false }),
      supabase.from("landing_pages").select("*").order("created_at", { ascending: false }),
    ]);

    setProjects(projectsRes.data || []);
    setPages(pagesRes.data || []);
    setLoading(false);
  }

  async function generateLandingPage() {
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
      const res = await fetch("/api/ai/generate-landing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brandData: project.brand_data,
          template,
          preferences,
          model,
        }),
      });
      const data = await res.json();

      if (data.error) {
        toast.error(data.error);
        return;
      }

      setGeneratedHtml(data.html);
      setPageTitle(project.brand_data.business_name || project.name);
      setShowPreview(true);
      toast.success("Landing page generated!");
    } catch (error) {
      console.error(error);
      toast.error("Generation failed");
    } finally {
      setGenerating(false);
    }
  }

  async function saveLandingPage() {
    if (!generatedHtml || !pageTitle) return;

    const slug = pageTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") +
      "-" +
      Date.now().toString(36);

    const { data, error } = await supabase
      .from("landing_pages")
      .insert({
        project_id: selectedProject,
        title: pageTitle,
        slug,
        html_content: generatedHtml,
        status: "draft",
      })
      .select()
      .single();

    if (error) {
      toast.error(error.message);
      return;
    }

    setPages([data, ...pages]);
    setGeneratedHtml("");
    setShowPreview(false);
    toast.success("Landing page saved!");
  }

  async function publishPage(id: string) {
    const { error } = await supabase
      .from("landing_pages")
      .update({ status: "published" })
      .eq("id", id);

    if (error) {
      toast.error(error.message);
      return;
    }

    setPages(pages.map((p) => (p.id === id ? { ...p, status: "published" } : p)));
    toast.success("Page published!");
  }

  async function deletePage(id: string) {
    if (!confirm("Delete this landing page?")) return;

    const { error } = await supabase.from("landing_pages").delete().eq("id", id);
    if (error) {
      toast.error(error.message);
    } else {
      setPages(pages.filter((p) => p.id !== id));
      toast.success("Page deleted");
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
        <h1 className="text-3xl font-bold">Landing Pages</h1>
        <p className="text-muted-foreground mt-1">
          Generate and manage AI-powered landing pages
        </p>
      </div>

      {/* Generator */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Plus className="w-5 h-5" />
            Generate New Landing Page
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label>Project</Label>
              <Select value={selectedProject} onValueChange={setSelectedProject}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a project" />
                </SelectTrigger>
                <SelectContent>
                  {projects.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Template Style</Label>
              <Select value={template} onValueChange={setTemplate}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="modern">Modern & Clean</SelectItem>
                  <SelectItem value="bold">Bold & Vibrant</SelectItem>
                  <SelectItem value="minimal">Minimal & Elegant</SelectItem>
                  <SelectItem value="corporate">Corporate & Professional</SelectItem>
                  <SelectItem value="playful">Playful & Fun</SelectItem>
                  <SelectItem value="luxury">Luxury & Premium</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-2">
            <Label>Additional Preferences (optional)</Label>
            <Textarea
              value={preferences}
              onChange={(e) => setPreferences(e.target.value)}
              placeholder="E.g., Focus on testimonials, include pricing table, add FAQ section..."
              rows={2}
            />
          </div>
          <Button
            onClick={generateLandingPage}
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
                <Plus className="w-4 h-4 mr-2" />
                Generate Landing Page
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Preview */}
      {showPreview && generatedHtml && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Preview</CardTitle>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => { setShowPreview(false); setGeneratedHtml(""); }}>
                  Discard
                </Button>
                <div className="flex items-center gap-2">
                  <Input
                    value={pageTitle}
                    onChange={(e) => setPageTitle(e.target.value)}
                    placeholder="Page title"
                    className="w-48"
                  />
                  <Button onClick={saveLandingPage} className="bg-indigo-600 hover:bg-indigo-700">
                    Save Page
                  </Button>
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="border rounded-lg overflow-hidden">
              <iframe
                srcDoc={`<!DOCTYPE html>
<html>
<head>
  <script src="https://cdn.tailwindcss.com"></script>
  <style>body{margin:0;font-family:system-ui,-apple-system,sans-serif;}</style>
</head>
<body>${generatedHtml}</body>
</html>`}
                className="w-full h-[600px]"
                title="Landing Page Preview"
              />
            </div>
          </CardContent>
        </Card>
      )}

      {/* Saved Pages */}
      {pages.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Your Landing Pages</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {pages.map((page) => (
                <div
                  key={page.id}
                  className="flex items-center justify-between p-4 border rounded-lg"
                >
                  <div className="flex items-center gap-3">
                    <FileText className="w-5 h-5 text-muted-foreground" />
                    <div>
                      <p className="font-medium">{page.title}</p>
                      <p className="text-sm text-muted-foreground">/{page.slug}</p>
                    </div>
                    <Badge variant={page.status === "published" ? "default" : "secondary"}>
                      {page.status}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2">
                    {page.status === "published" && (
                      <>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            navigator.clipboard.writeText(
                              `${window.location.origin}/p/${page.slug}`
                            );
                            toast.success("URL copied!");
                          }}
                        >
                          <Copy className="w-4 h-4" />
                        </Button>
                        <Link href={`/p/${page.slug}`} target="_blank">
                          <Button variant="ghost" size="icon">
                            <ExternalLink className="w-4 h-4" />
                          </Button>
                        </Link>
                      </>
                    )}
                    {page.status === "draft" && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => publishPage(page.id)}
                      >
                        Publish
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-destructive"
                      onClick={() => deletePage(page.id)}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
