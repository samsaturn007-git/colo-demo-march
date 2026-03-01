"use client";

import Image from "next/image";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { ImageUploader } from "@/components/projects/image-uploader";
import { BrandChat } from "@/components/projects/brand-chat";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Loader2, ArrowRight, ArrowLeft, Check, Sparkles, FolderOpen } from "lucide-react";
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
    <div className="relative min-h-[90vh] pb-32 max-w-5xl mx-auto">
      {/* Top Header */}
      <div className="flex items-center justify-between mb-8 shrink-0">
        <div className="flex items-center gap-2 text-sm text-slate-500 font-medium">
          <span>Home</span>
          <span>/</span>
          <span className="text-slate-900 dark:text-slate-50 flex items-center gap-1">
            <FolderOpen className="w-4 h-4" /> New Project
          </span>
        </div>
      </div>

      <div className="mb-10 text-center relative z-10 flex flex-col items-center">
        <div className="absolute top-0 right-10 md:right-32 w-24 h-24 hidden md:block opacity-80 hover:scale-110 hover:opacity-100 transition-all duration-700 blur-[1px] hover:blur-none">
          <Image src="/assets/glass_heart.png" alt="Creative Heart" fill className="object-contain drop-shadow-2xl" />
        </div>
        <div className="absolute top-10 left-10 md:left-32 w-16 h-16 hidden md:block opacity-60 hover:scale-110 hover:opacity-100 transition-all duration-700 blur-[2px] hover:blur-none -rotate-12">
          <Image src="/assets/glass_heart.png" alt="Creative Heart" fill className="object-contain drop-shadow-2xl" />
        </div>
        <h1 className="text-5xl font-semibold text-slate-900 dark:text-slate-50 font-[family-name:var(--font-playfair)] tracking-tight mb-2">
          Create a <span className="italic">Project</span>
        </h1>
        <p className="text-slate-500 font-medium text-lg max-w-lg mx-auto">
          Upload product images, chat with AI, and intelligently build your brand profile.
        </p>
      </div>

      {/* Steps indicator */}
      <div className="flex items-center justify-center gap-2 md:gap-4 mb-12 relative z-10">
        {[
          { key: "upload", label: "Upload Images" },
          { key: "chat", label: "Provide Context" },
          { key: "review", label: "Review & Save" },
        ].map((s, i) => (
          <div key={s.key} className="flex items-center gap-2 md:gap-4">
            <div
              className={`flex items-center gap-2 px-4 py-2 rounded-full transition-all ${step === s.key
                ? "bg-pink-500 text-white shadow-md shadow-pink-500/20"
                : s.key === "upload" ||
                  (s.key === "chat" && (step === "chat" || step === "review")) ||
                  (s.key === "review" && step === "review")
                  ? "bg-pink-50 text-pink-600 border border-pink-100"
                  : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-400"
                }`}
            >
              <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold ${step === s.key ? "bg-white dark:bg-slate-900/20" : s.key === "upload" || (s.key === "chat" && step === "review") ? "bg-pink-100" : "bg-slate-100 dark:bg-slate-800"
                }`}>
                {(s.key === "upload" && step !== "upload") ||
                  (s.key === "chat" && step === "review") ? (
                  <Check className="w-3 h-3" />
                ) : (
                  i + 1
                )}
              </div>
              <span className="text-sm font-semibold tracking-wide">
                {s.label}
              </span>
            </div>
            {i < 2 && (
              <div className="w-8 md:w-16 h-[2px] rounded-full bg-slate-200" />
            )}
          </div>
        ))}
      </div>

      <div className="relative">
        {/* Subtle background glow */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full h-[60vh] bg-pink-200/20 blur-[100px] rounded-full pointer-events-none -z-10" />

        {/* Step 1: Upload Images */}
        {step === "upload" && (
          <div className="card-soft p-8 md:p-12 relative z-10">
            <div className="mb-8 text-center">
              <div className="w-16 h-16 rounded-full bg-pink-50 flex items-center justify-center mx-auto mb-4 border border-pink-100">
                <Sparkles className="w-8 h-8 text-pink-500" />
              </div>
              <h2 className="text-2xl font-semibold text-slate-800 dark:text-slate-100 font-[family-name:var(--font-playfair)] italic">Brand Assets</h2>
              <p className="text-slate-500 text-sm max-w-md mx-auto mt-2">
                Upload your product photos, logos, or moodboard images. Our AI will analyze them to build a visual profile.
              </p>
            </div>

            <ImageUploader images={images} onImagesChange={setImages} />

            <div className="flex justify-end mt-10">
              <Button
                onClick={handleUploadAndAnalyze}
                disabled={images.length === 0 || loading}
                className="rounded-full bg-pink-500 hover:bg-pink-600 text-white shadow-md shadow-pink-500/20 font-semibold px-8 h-12 transition-all"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                    Analyzing imagery...
                  </>
                ) : (
                  <>
                    Analyze & Continue
                    <ArrowRight className="w-5 h-5 ml-2" />
                  </>
                )}
              </Button>
            </div>
          </div>
        )}

        {/* Step 2: Chat with AI */}
        {step === "chat" && (
          <div className="space-y-6 relative z-10">
            {/* Image analysis summary */}
            {imageAnalysis && (
              <div className="card-soft p-6">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-pink-400 to-pink-500 flex items-center justify-center shadow-sm">
                    <Sparkles className="w-5 h-5 text-white" />
                  </div>
                  <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-100">Visual Analysis</h3>
                </div>
                <div className="flex flex-wrap gap-2">
                  {Boolean((imageAnalysis as Record<string, unknown>).product_type) && (
                    <Badge className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 border-none shadow-none px-3 py-1 text-xs">{String((imageAnalysis as Record<string, unknown>).product_type)}</Badge>
                  )}
                  {Boolean((imageAnalysis as Record<string, unknown>).visual_style) && (
                    <Badge className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 border-none shadow-none px-3 py-1 text-xs">{String((imageAnalysis as Record<string, unknown>).visual_style)}</Badge>
                  )}
                  {Boolean((imageAnalysis as Record<string, unknown>).mood) && (
                    <Badge className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 border-none shadow-none px-3 py-1 text-xs">{String((imageAnalysis as Record<string, unknown>).mood)}</Badge>
                  )}
                  {Boolean((imageAnalysis as Record<string, unknown>).quality_level) && (
                    <Badge className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 border-none shadow-none px-3 py-1 text-xs">{String((imageAnalysis as Record<string, unknown>).quality_level)}</Badge>
                  )}
                  {Array.isArray((imageAnalysis as Record<string, unknown>).dominant_colors) &&
                    ((imageAnalysis as Record<string, unknown>).dominant_colors as string[]).map((color: string) => (
                      <div
                        key={color}
                        className="w-7 h-7 rounded-full border border-slate-200 dark:border-slate-700/50 shadow-sm"
                        style={{ backgroundColor: color }}
                        title={color}
                      />
                    ))}
                </div>
              </div>
            )}

            {/* Chat */}
            <div className="card-soft overflow-hidden">
              <div className="p-6 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50/50">
                <h2 className="text-xl font-semibold text-slate-800 dark:text-slate-100 font-[family-name:var(--font-playfair)] italic">Brand Context</h2>
                <p className="text-sm text-slate-500 font-medium">Chat with AI to refine your brand&apos;s voice and goals.</p>
              </div>
              <div className="p-6">
                <BrandChat
                  messages={chatMessages}
                  onMessagesChange={setChatMessages}
                  imageAnalysis={imageAnalysis}
                  brandData={null}
                />
              </div>
            </div>

            <div className="flex justify-between items-center mt-8">
              <Button variant="ghost" onClick={() => setStep("upload")} className="text-slate-500 hover:bg-slate-100 dark:bg-slate-800 rounded-full px-6">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back
              </Button>
              <Button
                onClick={handleFinalizeBrand}
                disabled={chatMessages.length < 4 || loading}
                className="rounded-full bg-pink-500 hover:bg-pink-600 text-white shadow-md shadow-pink-500/20 font-semibold px-8 h-12 transition-all"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                    Building Profile...
                  </>
                ) : (
                  <>
                    Finalize Brand Profile
                    <ArrowRight className="w-5 h-5 ml-2" />
                  </>
                )}
              </Button>
            </div>
          </div>
        )}

        {/* Step 3: Review & Save */}
        {step === "review" && brandData && (
          <div className="space-y-6 relative z-10">
            <div className="card-soft p-8 md:p-10">
              <div className="mb-8 border-b border-slate-100 dark:border-slate-800 pb-6">
                <h2 className="text-2xl font-semibold text-slate-800 dark:text-slate-100 font-[family-name:var(--font-playfair)] italic">Review Profile</h2>
                <p className="text-slate-500 text-sm mt-1">Review the AI-generated profile before creating your project.</p>
              </div>

              <div className="space-y-8">
                <div className="space-y-3">
                  <Label className="text-sm font-semibold text-slate-700 dark:text-slate-200 ml-1">Project Name</Label>
                  <Input
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                    placeholder="My Awesome Project"
                    className="rounded-full h-12 px-4 bg-slate-50 dark:bg-slate-900/50/50 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 font-medium shadow-sm focus-visible:ring-pink-500"
                  />
                </div>

                <div className="grid gap-6 md:grid-cols-2 bg-slate-50 dark:bg-slate-900/50 p-6 rounded-2xl border border-slate-100 dark:border-slate-800">
                  <div>
                    <Label className="text-xs font-bold tracking-widest uppercase text-slate-400">Industry</Label>
                    <p className="font-semibold text-slate-800 dark:text-slate-100 mt-1">{brandData.industry}</p>
                  </div>
                  <div>
                    <Label className="text-xs font-bold tracking-widest uppercase text-slate-400">Tone</Label>
                    <p className="font-semibold text-slate-800 dark:text-slate-100 mt-1">{brandData.tone}</p>
                  </div>
                  <div>
                    <Label className="text-xs font-bold tracking-widest uppercase text-slate-400">Target Audience</Label>
                    <p className="font-semibold text-slate-800 dark:text-slate-100 mt-1">{brandData.target_audience}</p>
                  </div>
                  <div>
                    <Label className="text-xs font-bold tracking-widest uppercase text-slate-400">Mood</Label>
                    <p className="font-semibold text-slate-800 dark:text-slate-100 mt-1">{brandData.mood}</p>
                  </div>
                </div>

                <div>
                  <Label className="text-xs font-bold tracking-widest uppercase text-slate-400">Description</Label>
                  <p className="mt-2 text-slate-600 dark:text-slate-300 leading-relaxed text-sm bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-100 dark:border-slate-800">{brandData.product_description}</p>
                </div>

                <div className="grid md:grid-cols-2 gap-8">
                  {brandData.colors && (
                    <div>
                      <Label className="text-xs font-bold tracking-widest uppercase text-slate-400 mb-3 block">Color Palette</Label>
                      <div className="flex gap-3">
                        {brandData.colors.map((color) => (
                          <div key={color} className="flex flex-col items-center gap-2">
                            <div
                              className="w-12 h-12 rounded-xl border border-slate-200 dark:border-slate-700/50 shadow-sm"
                              style={{ backgroundColor: color }}
                            />
                            <span className="text-[10px] font-mono text-slate-400 uppercase">{color}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {brandData.usps && (
                    <div>
                      <Label className="text-xs font-bold tracking-widest uppercase text-slate-400 mb-3 block">Key Selling Points</Label>
                      <ul className="space-y-2">
                        {brandData.usps.map((usp, i) => (
                          <li key={i} className="flex items-start gap-3 bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-100 dark:border-slate-800">
                            <div className="mt-0.5 bg-green-100 w-5 h-5 rounded-full flex items-center justify-center shrink-0">
                              <Check className="w-3 h-3 text-green-600" />
                            </div>
                            <span className="text-sm font-medium text-slate-700 dark:text-slate-200">{usp}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="flex justify-between items-center mt-8">
              <Button variant="ghost" onClick={() => setStep("chat")} className="text-slate-500 hover:bg-slate-100 dark:bg-slate-800 rounded-full px-6">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Chat
              </Button>
              <Button
                onClick={handleCreateProject}
                disabled={loading}
                className="rounded-full bg-pink-500 hover:bg-pink-600 text-white shadow-md shadow-pink-500/20 font-semibold px-8 h-12 transition-all"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                    Saving Project...
                  </>
                ) : (
                  <>
                    Create Project
                    <Check className="w-5 h-5 ml-2" />
                  </>
                )}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
