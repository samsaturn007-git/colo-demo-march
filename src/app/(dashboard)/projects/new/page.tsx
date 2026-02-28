"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { ImageUploader } from "@/components/projects/image-uploader";
import { BrandChat } from "@/components/projects/brand-chat";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, ArrowRight, ArrowLeft, Check, Sparkles } from "lucide-react";
import toast from "react-hot-toast";
import type { ChatMessage, BrandData } from "@/types";
import { useModelPreference } from "@/lib/hooks/useModelPreference";

type Step = "upload" | "chat" | "review";

export default function NewProjectPage() {
  const [step, setStep] = useState<Step>("upload");
  const [images, setImages] = useState<{ file: File; preview: string }[]>([]);
  const [uploadedUrls, setUploadedUrls] = useState<string[]>([]);
  const [imageAnalysis, setImageAnalysis] = useState<Record<string, unknown> | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [brandData, setBrandData] = useState<BrandData | null>(null);
  const [projectName, setProjectName] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const supabase = createClient();
  const { model } = useModelPreference();

  async function handleUploadAndAnalyze() {
    if (images.length === 0) {
      toast.error("Please upload at least one image");
      return;
    }

    setLoading(true);
    try {
      // Upload images
      const formData = new FormData();
      images.forEach((img) => formData.append("files", img.file));

      const uploadRes = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const uploadData = await uploadRes.json();

      if (uploadData.error) {
        toast.error(uploadData.error);
        setLoading(false);
        return;
      }

      setUploadedUrls(uploadData.urls);

      // Analyze images with Gemini Vision
      const analyzeRes = await fetch("/api/ai/analyze-images", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageUrls: uploadData.urls, model }),
      });
      const analyzeData = await analyzeRes.json();

      if (analyzeData.error) {
        toast.error(analyzeData.error);
        setLoading(false);
        return;
      }

      setImageAnalysis(analyzeData.analysis);
      toast.success("Images analyzed! Let's chat about your brand.");
      setStep("chat");
    } catch (error) {
      console.error(error);
      toast.error("Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  async function handleFinalizeBrand() {
    setLoading(true);
    try {
      const res = await fetch("/api/ai/brand-analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageAnalysis,
          chatHistory: chatMessages,
          model,
        }),
      });
      const data = await res.json();

      if (data.error) {
        toast.error(data.error);
        setLoading(false);
        return;
      }

      setBrandData(data.brandData);
      setProjectName(data.brandData.business_name || "My Project");
      setStep("review");
    } catch (error) {
      console.error(error);
      toast.error("Failed to create brand profile");
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateProject() {
    if (!projectName.trim()) {
      toast.error("Please enter a project name");
      return;
    }

    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast.error("Please log in");
        return;
      }

      const { data, error } = await supabase
        .from("projects")
        .insert({
          user_id: user.id,
          name: projectName,
          brand_data: brandData,
          uploaded_images: uploadedUrls,
          chat_context: chatMessages,
        })
        .select()
        .single();

      if (error) {
        toast.error(error.message);
        return;
      }

      toast.success("Project created!");
      router.push(`/projects/${data.id}`);
    } catch (error) {
      console.error(error);
      toast.error("Failed to create project");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold">Create New Project</h1>
        <p className="text-muted-foreground mt-1">
          Upload product images, chat with AI, and build your brand profile
        </p>
      </div>

      {/* Steps indicator */}
      <div className="flex items-center gap-4">
        {[
          { key: "upload", label: "Upload Images" },
          { key: "chat", label: "Chat with AI" },
          { key: "review", label: "Review & Save" },
        ].map((s, i) => (
          <div key={s.key} className="flex items-center gap-2">
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
                step === s.key
                  ? "bg-indigo-600 text-white"
                  : s.key === "upload" ||
                    (s.key === "chat" && (step === "chat" || step === "review")) ||
                    (s.key === "review" && step === "review")
                  ? "bg-indigo-100 text-indigo-700 dark:bg-indigo-900 dark:text-indigo-300"
                  : "bg-muted text-muted-foreground"
              }`}
            >
              {(s.key === "upload" && step !== "upload") ||
              (s.key === "chat" && step === "review") ? (
                <Check className="w-4 h-4" />
              ) : (
                i + 1
              )}
            </div>
            <span
              className={`text-sm font-medium ${
                step === s.key ? "text-foreground" : "text-muted-foreground"
              }`}
            >
              {s.label}
            </span>
            {i < 2 && (
              <div className="w-12 h-px bg-border mx-2" />
            )}
          </div>
        ))}
      </div>

      {/* Step 1: Upload Images */}
      {step === "upload" && (
        <Card>
          <CardHeader>
            <CardTitle>Upload Product Images</CardTitle>
            <CardDescription>
              Upload photos of your products or services. Our AI will analyze the
              visual style, colors, and mood to build your brand profile.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <ImageUploader images={images} onImagesChange={setImages} />
            <div className="flex justify-end">
              <Button
                onClick={handleUploadAndAnalyze}
                disabled={images.length === 0 || loading}
                className="bg-indigo-600 hover:bg-indigo-700"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Analyzing...
                  </>
                ) : (
                  <>
                    Analyze & Continue
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step 2: Chat with AI */}
      {step === "chat" && (
        <div className="space-y-4">
          {/* Image analysis summary */}
          {imageAnalysis && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-indigo-500" />
                  Image Analysis
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  {Boolean((imageAnalysis as Record<string, unknown>).product_type) && (
                    <Badge variant="secondary">{String((imageAnalysis as Record<string, unknown>).product_type)}</Badge>
                  )}
                  {Boolean((imageAnalysis as Record<string, unknown>).visual_style) && (
                    <Badge variant="secondary">{String((imageAnalysis as Record<string, unknown>).visual_style)}</Badge>
                  )}
                  {Boolean((imageAnalysis as Record<string, unknown>).mood) && (
                    <Badge variant="secondary">{String((imageAnalysis as Record<string, unknown>).mood)}</Badge>
                  )}
                  {Boolean((imageAnalysis as Record<string, unknown>).quality_level) && (
                    <Badge variant="secondary">{String((imageAnalysis as Record<string, unknown>).quality_level)}</Badge>
                  )}
                  {Array.isArray((imageAnalysis as Record<string, unknown>).dominant_colors) &&
                    ((imageAnalysis as Record<string, unknown>).dominant_colors as string[]).map((color: string) => (
                      <div
                        key={color}
                        className="w-6 h-6 rounded-full border"
                        style={{ backgroundColor: color }}
                        title={color}
                      />
                    ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Chat */}
          <Card>
            <CardHeader>
              <CardTitle>Chat with Equator AI</CardTitle>
              <CardDescription>
                Tell us about your business, audience, and marketing goals
              </CardDescription>
            </CardHeader>
            <CardContent>
              <BrandChat
                messages={chatMessages}
                onMessagesChange={setChatMessages}
                imageAnalysis={imageAnalysis}
                brandData={null}
              />
            </CardContent>
          </Card>

          <div className="flex justify-between">
            <Button variant="outline" onClick={() => setStep("upload")}>
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back
            </Button>
            <Button
              onClick={handleFinalizeBrand}
              disabled={chatMessages.length < 4 || loading}
              className="bg-indigo-600 hover:bg-indigo-700"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Building Profile...
                </>
              ) : (
                <>
                  Finalize Brand Profile
                  <ArrowRight className="w-4 h-4 ml-2" />
                </>
              )}
            </Button>
          </div>
        </div>
      )}

      {/* Step 3: Review & Save */}
      {step === "review" && brandData && (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Brand Profile</CardTitle>
              <CardDescription>
                Review your brand profile and save your project
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <Label>Project Name</Label>
                <Input
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  placeholder="My Project"
                />
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <Label className="text-muted-foreground text-xs uppercase">Industry</Label>
                  <p className="font-medium">{brandData.industry}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground text-xs uppercase">Tone</Label>
                  <p className="font-medium">{brandData.tone}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground text-xs uppercase">Target Audience</Label>
                  <p className="font-medium">{brandData.target_audience}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground text-xs uppercase">Mood</Label>
                  <p className="font-medium">{brandData.mood}</p>
                </div>
              </div>

              <div>
                <Label className="text-muted-foreground text-xs uppercase">Description</Label>
                <p className="mt-1">{brandData.product_description}</p>
              </div>

              {brandData.colors && (
                <div>
                  <Label className="text-muted-foreground text-xs uppercase">Brand Colors</Label>
                  <div className="flex gap-2 mt-2">
                    {brandData.colors.map((color) => (
                      <div key={color} className="flex items-center gap-1">
                        <div
                          className="w-8 h-8 rounded-lg border"
                          style={{ backgroundColor: color }}
                        />
                        <span className="text-xs text-muted-foreground">{color}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {brandData.usps && (
                <div>
                  <Label className="text-muted-foreground text-xs uppercase">Unique Selling Points</Label>
                  <ul className="mt-2 space-y-1">
                    {brandData.usps.map((usp, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm">
                        <Check className="w-4 h-4 text-green-500 mt-0.5 flex-shrink-0" />
                        {usp}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </CardContent>
          </Card>

          <div className="flex justify-between">
            <Button variant="outline" onClick={() => setStep("chat")}>
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Chat
            </Button>
            <Button
              onClick={handleCreateProject}
              disabled={loading}
              className="bg-indigo-600 hover:bg-indigo-700"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Creating...
                </>
              ) : (
                <>
                  Create Project
                  <Check className="w-4 h-4 ml-2" />
                </>
              )}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
