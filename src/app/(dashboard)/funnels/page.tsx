"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Plus,
  FileText,
  ExternalLink,
  Loader2,
  Trash2,
  Copy,
  Code,
  Smartphone,
  Monitor,
  Search as SearchIcon,
  Eye,
  Save,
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
  const [previewMode, setPreviewMode] = useState<"desktop" | "mobile">("desktop");

  // HTML Editor
  const [editingPage, setEditingPage] = useState<LandingPage | null>(null);
  const [editHtml, setEditHtml] = useState("");
  const [editTab, setEditTab] = useState<"code" | "preview">("preview");

  // SEO Dialog
  const [seoPage, setSeoPage] = useState<LandingPage | null>(null);
  const [seoTitle, setSeoTitle] = useState("");
  const [seoDescription, setSeoDescription] = useState("");
  const [seoKeywords, setSeoKeywords] = useState("");

  // Preview Dialog
  const [previewPage, setPreviewPage] = useState<LandingPage | null>(null);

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
        meta_data: { title: pageTitle, description: "" },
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

  async function unpublishPage(id: string) {
    const { error } = await supabase
      .from("landing_pages")
      .update({ status: "draft" })
      .eq("id", id);

    if (error) {
      toast.error(error.message);
    } else {
      setPages(pages.map((p) => (p.id === id ? { ...p, status: "draft" } : p)));
      toast.success("Page unpublished");
    }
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

  function openEditor(page: LandingPage) {
    setEditingPage(page);
    setEditHtml(page.html_content);
    setEditTab("preview");
  }

  async function saveHtmlEdit() {
    if (!editingPage) return;

    const { error } = await supabase
      .from("landing_pages")
      .update({ html_content: editHtml })
      .eq("id", editingPage.id);

    if (error) {
      toast.error(error.message);
    } else {
      setPages(pages.map((p) => (p.id === editingPage.id ? { ...p, html_content: editHtml } : p)));
      setEditingPage(null);
      toast.success("Page updated!");
    }
  }

  function openSeo(page: LandingPage) {
    setSeoPage(page);
    setSeoTitle(page.meta_data?.title || page.title);
    setSeoDescription(page.meta_data?.description || "");
    setSeoKeywords(page.meta_data?.keywords || "");
  }

  async function saveSeo() {
    if (!seoPage) return;

    const metaData = {
      ...seoPage.meta_data,
      title: seoTitle,
      description: seoDescription,
      keywords: seoKeywords,
    };

    const { error } = await supabase
      .from("landing_pages")
      .update({ meta_data: metaData, title: seoTitle })
      .eq("id", seoPage.id);

    if (error) {
      toast.error(error.message);
    } else {
      setPages(pages.map((p) => (p.id === seoPage.id ? { ...p, meta_data: metaData, title: seoTitle } : p)));
      setSeoPage(null);
      toast.success("SEO settings saved!");
    }
  }

  async function duplicatePage(page: LandingPage) {
    const slug = page.slug + "-copy-" + Date.now().toString(36);
    const { data, error } = await supabase
      .from("landing_pages")
      .insert({
        project_id: page.project_id,
        title: `${page.title} (Copy)`,
        slug,
        html_content: page.html_content,
        css_content: page.css_content,
        meta_data: page.meta_data,
        status: "draft",
      })
      .select()
      .single();

    if (error) {
      toast.error(error.message);
    } else {
      setPages([data, ...pages]);
      toast.success("Page duplicated!");
    }
  }

  function renderIframe(html: string, mobile = false) {
    return (
      <iframe
        srcDoc={`<!DOCTYPE html>
<html>
<head>
  <script src="https://cdn.tailwindcss.com"></script>
  <style>body{margin:0;font-family:system-ui,-apple-system,sans-serif;}</style>
  ${mobile ? '<meta name="viewport" content="width=375">' : ""}
</head>
<body>${html}</body>
</html>`}
        className={`w-full h-[600px] ${mobile ? "max-w-[375px] mx-auto border-x" : ""}`}
        title="Landing Page Preview"
      />
    );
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

      {/* Preview of generated page */}
      {showPreview && generatedHtml && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Preview</CardTitle>
              <div className="flex gap-2 items-center">
                <div className="flex border rounded-lg overflow-hidden">
                  <button
                    onClick={() => setPreviewMode("desktop")}
                    className={`px-3 py-1.5 text-xs font-medium ${previewMode === "desktop" ? "bg-indigo-100 text-indigo-700" : "text-slate-500 hover:bg-slate-50"}`}
                  >
                    <Monitor className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setPreviewMode("mobile")}
                    className={`px-3 py-1.5 text-xs font-medium ${previewMode === "mobile" ? "bg-indigo-100 text-indigo-700" : "text-slate-500 hover:bg-slate-50"}`}
                  >
                    <Smartphone className="w-4 h-4" />
                  </button>
                </div>
                <Button variant="outline" onClick={() => { setShowPreview(false); setGeneratedHtml(""); }}>
                  Discard
                </Button>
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
          </CardHeader>
          <CardContent>
            <div className="border rounded-lg overflow-hidden">
              {renderIframe(generatedHtml, previewMode === "mobile")}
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
                    <Button variant="ghost" size="sm" onClick={() => setPreviewPage(page)}>
                      <Eye className="w-3.5 h-3.5 mr-1" /> Preview
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => openEditor(page)}>
                      <Code className="w-3.5 h-3.5 mr-1" /> Edit
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => openSeo(page)}>
                      <SearchIcon className="w-3.5 h-3.5 mr-1" /> SEO
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => duplicatePage(page)}>
                      <Copy className="w-3.5 h-3.5 mr-1" /> Duplicate
                    </Button>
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
                        <Button variant="outline" size="sm" onClick={() => unpublishPage(page.id)}>
                          Unpublish
                        </Button>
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

      {/* HTML Editor Dialog */}
      <Dialog open={!!editingPage} onOpenChange={() => setEditingPage(null)}>
        <DialogContent className="max-w-5xl max-h-[90vh]">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between">
              <span>Edit: {editingPage?.title}</span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => setEditingPage(null)}>Cancel</Button>
                <Button size="sm" onClick={saveHtmlEdit} className="bg-indigo-600 hover:bg-indigo-700">
                  <Save className="w-3 h-3 mr-1" /> Save Changes
                </Button>
              </div>
            </DialogTitle>
          </DialogHeader>
          <Tabs value={editTab} onValueChange={(v) => setEditTab(v as "code" | "preview")}>
            <TabsList>
              <TabsTrigger value="preview"><Eye className="w-3.5 h-3.5 mr-1" /> Preview</TabsTrigger>
              <TabsTrigger value="code"><Code className="w-3.5 h-3.5 mr-1" /> HTML</TabsTrigger>
            </TabsList>
            <TabsContent value="preview" className="mt-2">
              <div className="border rounded-lg overflow-hidden">
                {renderIframe(editHtml)}
              </div>
            </TabsContent>
            <TabsContent value="code" className="mt-2">
              <textarea
                value={editHtml}
                onChange={(e) => setEditHtml(e.target.value)}
                className="w-full h-[500px] font-mono text-sm p-4 border rounded-lg bg-slate-50 dark:bg-slate-900"
                spellCheck={false}
              />
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>

      {/* SEO Dialog */}
      <Dialog open={!!seoPage} onOpenChange={() => setSeoPage(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>SEO Settings: {seoPage?.title}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Page Title</Label>
              <Input value={seoTitle} onChange={(e) => setSeoTitle(e.target.value)} placeholder="Page title for search engines" />
              <p className="text-xs text-muted-foreground">{seoTitle.length}/60 characters</p>
            </div>
            <div className="space-y-2">
              <Label>Meta Description</Label>
              <Textarea value={seoDescription} onChange={(e) => setSeoDescription(e.target.value)} placeholder="Description shown in search results" rows={3} />
              <p className="text-xs text-muted-foreground">{seoDescription.length}/160 characters</p>
            </div>
            <div className="space-y-2">
              <Label>Keywords</Label>
              <Input value={seoKeywords} onChange={(e) => setSeoKeywords(e.target.value)} placeholder="keyword1, keyword2, keyword3" />
            </div>
            <div className="bg-muted rounded-lg p-4">
              <p className="text-xs text-muted-foreground mb-1">Search Preview</p>
              <p className="text-blue-600 font-medium text-sm">{seoTitle || "Page Title"}</p>
              <p className="text-emerald-700 text-xs">{`${window.location.origin}/p/${seoPage?.slug || ""}`}</p>
              <p className="text-xs text-slate-600 mt-0.5">{seoDescription || "No description set"}</p>
            </div>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => setSeoPage(null)}>Cancel</Button>
              <Button onClick={saveSeo} className="bg-indigo-600 hover:bg-indigo-700">Save SEO Settings</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Preview Dialog */}
      <Dialog open={!!previewPage} onOpenChange={() => setPreviewPage(null)}>
        <DialogContent className="max-w-5xl max-h-[90vh]">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between">
              <span>Preview: {previewPage?.title}</span>
              <div className="flex border rounded-lg overflow-hidden">
                <button
                  onClick={() => setPreviewMode("desktop")}
                  className={`px-3 py-1.5 text-xs font-medium ${previewMode === "desktop" ? "bg-indigo-100 text-indigo-700" : "text-slate-500 hover:bg-slate-50"}`}
                >
                  <Monitor className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setPreviewMode("mobile")}
                  className={`px-3 py-1.5 text-xs font-medium ${previewMode === "mobile" ? "bg-indigo-100 text-indigo-700" : "text-slate-500 hover:bg-slate-50"}`}
                >
                  <Smartphone className="w-4 h-4" />
                </button>
              </div>
            </DialogTitle>
          </DialogHeader>
          {previewPage && (
            <div className="border rounded-lg overflow-hidden">
              {renderIframe(previewPage.html_content, previewMode === "mobile")}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
