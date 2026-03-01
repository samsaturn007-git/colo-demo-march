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
import { motion, AnimatePresence, Variants } from "framer-motion";
import {
  Loader2,
  ArrowRight,
  ArrowLeft,
  Check,
  Sparkles,
  FolderOpen,
  Upload,
  MessageSquare,
  Eye,
  Palette,
  Copy,
} from "lucide-react";
import toast from "react-hot-toast";
import type { ChatMessage, BrandData } from "@/types";
import { useModelPreference } from "@/lib/hooks/useModelPreference";

type Step = "upload" | "chat" | "review";

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.08, delayChildren: 0.05 },
  },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 300, damping: 24 } },
};

const stepContentVariants: Variants = {
  enter: { opacity: 0, x: 30 },
  center: { opacity: 1, x: 0, transition: { type: "spring", stiffness: 300, damping: 28 } },
  exit: { opacity: 0, x: -30, transition: { duration: 0.15 } },
};

const steps = [
  { key: "upload" as const, label: "Upload Images", icon: Upload },
  { key: "chat" as const, label: "Provide Context", icon: MessageSquare },
  { key: "review" as const, label: "Review & Save", icon: Eye },
];

function isStepComplete(stepKey: Step, currentStep: Step): boolean {
  const order = ["upload", "chat", "review"];
  return order.indexOf(stepKey) < order.indexOf(currentStep);
}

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

  function copyColor(color: string) {
    navigator.clipboard.writeText(color);
    toast.success(`Copied ${color}`);
  }

  return (
    <motion.div
      className="relative min-h-[90vh] pb-32 max-w-5xl mx-auto"
      variants={containerVariants}
      initial="hidden"
      animate="show"
    >
      {/* Ambient light */}
      <div className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-pink-100/40 via-transparent to-transparent opacity-60 dark:from-pink-500/[0.07] dark:via-transparent dark:to-transparent dark:opacity-100" />

      {/* Breadcrumb */}
      <motion.div variants={itemVariants} className="flex items-center gap-2 text-sm text-slate-400 font-medium mb-8">
        <span>Home</span>
        <span className="text-slate-300 dark:text-slate-600">/</span>
        <span className="text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
          <FolderOpen className="w-3.5 h-3.5" /> New Project
        </span>
      </motion.div>

      {/* Hero */}
      <motion.div variants={itemVariants} className="mb-10 text-center relative z-10 flex flex-col items-center">
        <div className="absolute top-0 right-10 md:right-32 w-24 h-24 hidden md:block opacity-80 hover:scale-110 hover:opacity-100 transition-all duration-700 blur-[1px] hover:blur-none">
          <Image src="/assets/glass_heart.png" alt="Creative Heart" fill className="object-contain drop-shadow-2xl" />
        </div>
        <div className="absolute top-10 left-10 md:left-32 w-16 h-16 hidden md:block opacity-60 hover:scale-110 hover:opacity-100 transition-all duration-700 blur-[2px] hover:blur-none -rotate-12">
          <Image src="/assets/glass_heart.png" alt="Creative Heart" fill className="object-contain drop-shadow-2xl" />
        </div>
        <h1 className="text-4xl md:text-5xl font-semibold text-slate-900 dark:text-slate-50 font-[family-name:var(--font-playfair)] tracking-tight mb-2">
          Create a <span className="italic">Project</span>
        </h1>
        <p className="text-slate-500 font-medium text-lg max-w-lg mx-auto">
          Upload product images, chat with AI, and intelligently build your brand profile.
        </p>
      </motion.div>

      {/* Step Indicator */}
      <motion.div variants={itemVariants} className="flex items-center justify-center gap-2 md:gap-3 mb-12 relative z-10">
        {steps.map((s, i) => {
          const isActive = step === s.key;
          const isComplete = isStepComplete(s.key, step);
          const Icon = s.icon;

          return (
            <div key={s.key} className="flex items-center gap-2 md:gap-3">
              <div
                className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl transition-all duration-300 ${
                  isActive
                    ? "bg-gradient-to-r from-pink-500 to-pink-600 text-white shadow-lg shadow-pink-500/25"
                    : isComplete
                      ? "bg-pink-50 dark:bg-pink-500/15 text-pink-600 dark:text-pink-400 border border-pink-100 dark:border-pink-500/20"
                      : "bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 text-slate-400"
                }`}
              >
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center text-[11px] font-bold transition-colors ${
                    isActive
                      ? "bg-white/20"
                      : isComplete
                        ? "bg-pink-100 dark:bg-pink-500/20"
                        : "bg-slate-100 dark:bg-slate-800"
                  }`}
                >
                  {isComplete ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Icon className="w-3.5 h-3.5" />
                  )}
                </div>
                <span className="text-sm font-semibold tracking-wide hidden sm:inline">
                  {s.label}
                </span>
              </div>
              {i < steps.length - 1 && (
                <div className={`w-6 md:w-12 h-0.5 rounded-full transition-colors ${isComplete ? "bg-pink-300 dark:bg-pink-500/40" : "bg-slate-200 dark:bg-slate-700"}`} />
              )}
            </div>
          );
        })}
      </motion.div>

      <div className="relative">
        {/* Background glow */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full h-[60vh] bg-pink-200/20 dark:bg-pink-500/[0.03] blur-[100px] rounded-full pointer-events-none -z-10" />

        <AnimatePresence mode="wait">
          {/* Step 1: Upload Images */}
          {step === "upload" && (
            <motion.div
              key="upload"
              variants={stepContentVariants}
              initial="enter"
              animate="center"
              exit="exit"
              className="relative z-10"
            >
              <div className="bg-white dark:bg-slate-900/80 backdrop-blur-xl rounded-2xl border border-slate-100 dark:border-slate-800/80 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] p-8 md:p-12">
                <div className="mb-8 text-center">
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-pink-50 to-pink-100 dark:from-pink-500/10 dark:to-pink-500/5 flex items-center justify-center mx-auto mb-4 border border-pink-200/30 dark:border-pink-500/20 shadow-sm">
                    <Sparkles className="w-7 h-7 text-pink-500" />
                  </div>
                  <h2 className="text-2xl font-semibold text-slate-800 dark:text-slate-100 font-[family-name:var(--font-playfair)] italic">
                    Brand Assets
                  </h2>
                  <p className="text-slate-500 dark:text-slate-400 text-sm max-w-md mx-auto mt-2">
                    Upload your product photos, logos, or moodboard images. Our AI will analyze them to build a visual profile.
                  </p>
                </div>

                <ImageUploader images={images} onImagesChange={setImages} />

                <div className="flex justify-end mt-10">
                  <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
                    <Button
                      onClick={handleUploadAndAnalyze}
                      disabled={images.length === 0 || loading}
                      className="rounded-xl bg-gradient-to-r from-pink-500 to-pink-600 hover:from-pink-600 hover:to-pink-700 text-white shadow-lg shadow-pink-500/25 font-semibold px-8 h-12 transition-all border-0"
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
                  </motion.div>
                </div>
              </div>
            </motion.div>
          )}

          {/* Step 2: Chat with AI */}
          {step === "chat" && (
            <motion.div
              key="chat"
              variants={stepContentVariants}
              initial="enter"
              animate="center"
              exit="exit"
              className="space-y-5 relative z-10"
            >
              {/* Image analysis summary */}
              {imageAnalysis && (
                <div className="bg-white dark:bg-slate-900/80 backdrop-blur-xl rounded-2xl border border-slate-100 dark:border-slate-800/80 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] p-6">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-pink-500 to-violet-500 flex items-center justify-center shadow-sm">
                      <Sparkles className="w-5 h-5 text-white" />
                    </div>
                    <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-100">Visual Analysis</h3>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {Boolean((imageAnalysis as Record<string, unknown>).product_type) && (
                      <Badge className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 border-none shadow-none px-3 py-1 text-xs rounded-lg">
                        {String((imageAnalysis as Record<string, unknown>).product_type)}
                      </Badge>
                    )}
                    {Boolean((imageAnalysis as Record<string, unknown>).visual_style) && (
                      <Badge className="bg-violet-50 dark:bg-violet-500/15 text-violet-600 dark:text-violet-400 hover:bg-violet-100 border-none shadow-none px-3 py-1 text-xs rounded-lg">
                        {String((imageAnalysis as Record<string, unknown>).visual_style)}
                      </Badge>
                    )}
                    {Boolean((imageAnalysis as Record<string, unknown>).mood) && (
                      <Badge className="bg-pink-50 dark:bg-pink-500/15 text-pink-600 dark:text-pink-400 hover:bg-pink-100 border-none shadow-none px-3 py-1 text-xs rounded-lg">
                        {String((imageAnalysis as Record<string, unknown>).mood)}
                      </Badge>
                    )}
                    {Boolean((imageAnalysis as Record<string, unknown>).quality_level) && (
                      <Badge className="bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100 border-none shadow-none px-3 py-1 text-xs rounded-lg">
                        {String((imageAnalysis as Record<string, unknown>).quality_level)}
                      </Badge>
                    )}
                    {Array.isArray((imageAnalysis as Record<string, unknown>).dominant_colors) &&
                      ((imageAnalysis as Record<string, unknown>).dominant_colors as string[]).map((color: string) => (
                        <div
                          key={color}
                          className="w-7 h-7 rounded-lg border border-slate-200 dark:border-slate-700/50 shadow-sm"
                          style={{ backgroundColor: color }}
                          title={color}
                        />
                      ))}
                  </div>
                </div>
              )}

              {/* Chat */}
              <div className="bg-white dark:bg-slate-900/80 backdrop-blur-xl rounded-2xl border border-slate-100 dark:border-slate-800/80 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] overflow-hidden">
                <div className="p-6 border-b border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/30">
                  <div className="flex items-center gap-3">
                    <div className="p-1.5 bg-violet-100 dark:bg-violet-500/15 rounded-lg">
                      <MessageSquare className="w-4 h-4 text-violet-600 dark:text-violet-400" />
                    </div>
                    <div>
                      <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100 font-[family-name:var(--font-playfair)] italic">Brand Context</h2>
                      <p className="text-sm text-slate-500 dark:text-slate-400 font-medium">Chat with AI to refine your brand&apos;s voice and goals.</p>
                    </div>
                  </div>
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
                <Button
                  variant="ghost"
                  onClick={() => setStep("upload")}
                  className="text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl px-6"
                >
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Back
                </Button>
                <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
                  <Button
                    onClick={handleFinalizeBrand}
                    disabled={chatMessages.length < 4 || loading}
                    className="rounded-xl bg-gradient-to-r from-pink-500 to-pink-600 hover:from-pink-600 hover:to-pink-700 text-white shadow-lg shadow-pink-500/25 font-semibold px-8 h-12 transition-all border-0"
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
                </motion.div>
              </div>
            </motion.div>
          )}

          {/* Step 3: Review & Save */}
          {step === "review" && brandData && (
            <motion.div
              key="review"
              variants={stepContentVariants}
              initial="enter"
              animate="center"
              exit="exit"
              className="space-y-5 relative z-10"
            >
              <div className="bg-white dark:bg-slate-900/80 backdrop-blur-xl rounded-2xl border border-slate-100 dark:border-slate-800/80 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] p-8 md:p-10">
                <div className="mb-8 border-b border-slate-100 dark:border-slate-800 pb-6">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="p-1.5 bg-emerald-100 dark:bg-emerald-500/15 rounded-lg">
                      <Eye className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    </div>
                    <h2 className="text-2xl font-semibold text-slate-800 dark:text-slate-100 font-[family-name:var(--font-playfair)] italic">Review Profile</h2>
                  </div>
                  <p className="text-slate-500 dark:text-slate-400 text-sm ml-10">
                    Review the AI-generated profile before creating your project.
                  </p>
                </div>

                <div className="space-y-8">
                  <div className="space-y-3">
                    <Label className="text-sm font-semibold text-slate-700 dark:text-slate-200 ml-1">Project Name</Label>
                    <Input
                      value={projectName}
                      onChange={(e) => setProjectName(e.target.value)}
                      placeholder="My Awesome Project"
                      className="rounded-xl h-12 px-4 bg-slate-50/80 dark:bg-slate-800/30 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 font-medium shadow-sm focus-visible:ring-pink-500 focus-visible:border-pink-300"
                    />
                  </div>

                  <div className="grid gap-5 md:grid-cols-2 bg-slate-50/80 dark:bg-slate-800/20 p-6 rounded-2xl border border-slate-100/80 dark:border-slate-800/50">
                    <div>
                      <Label className="text-[11px] font-bold tracking-widest uppercase text-slate-400">Industry</Label>
                      <p className="font-semibold text-slate-800 dark:text-slate-100 mt-1.5">{brandData.industry}</p>
                    </div>
                    <div>
                      <Label className="text-[11px] font-bold tracking-widest uppercase text-slate-400">Tone</Label>
                      <p className="font-semibold text-slate-800 dark:text-slate-100 mt-1.5">{brandData.tone}</p>
                    </div>
                    <div>
                      <Label className="text-[11px] font-bold tracking-widest uppercase text-slate-400">Target Audience</Label>
                      <p className="font-semibold text-slate-800 dark:text-slate-100 mt-1.5">{brandData.target_audience}</p>
                    </div>
                    <div>
                      <Label className="text-[11px] font-bold tracking-widest uppercase text-slate-400">Mood</Label>
                      <p className="font-semibold text-slate-800 dark:text-slate-100 mt-1.5">{brandData.mood}</p>
                    </div>
                  </div>

                  <div>
                    <Label className="text-[11px] font-bold tracking-widest uppercase text-slate-400">Description</Label>
                    <p className="mt-2 text-slate-600 dark:text-slate-300 leading-relaxed text-sm bg-slate-50/80 dark:bg-slate-800/30 p-5 rounded-xl border border-slate-100/80 dark:border-slate-800/50">
                      {brandData.product_description}
                    </p>
                  </div>

                  <div className="grid md:grid-cols-2 gap-8">
                    {brandData.colors && (
                      <div>
                        <div className="flex items-center gap-2 mb-4">
                          <Palette className="w-3.5 h-3.5 text-pink-500" />
                          <Label className="text-[11px] font-bold tracking-widest uppercase text-slate-400">Color Palette</Label>
                        </div>
                        <div className="flex gap-3 flex-wrap">
                          {brandData.colors.map((color) => (
                            <button
                              key={color}
                              onClick={() => copyColor(color)}
                              className="flex flex-col items-center gap-2 group cursor-pointer"
                              title={`Click to copy ${color}`}
                            >
                              <div className="relative">
                                <div
                                  className="w-12 h-12 rounded-xl border border-slate-200/70 dark:border-slate-700/50 shadow-sm group-hover:scale-110 transition-transform"
                                  style={{ backgroundColor: color }}
                                />
                                <div className="absolute inset-0 rounded-xl bg-black/0 group-hover:bg-black/10 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100">
                                  <Copy className="w-3 h-3 text-white drop-shadow-sm" />
                                </div>
                              </div>
                              <span className="text-[10px] font-mono text-slate-400 group-hover:text-pink-500 uppercase transition-colors">
                                {color}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {brandData.usps && (
                      <div>
                        <div className="flex items-center gap-2 mb-4">
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                          <Label className="text-[11px] font-bold tracking-widest uppercase text-slate-400">Key Selling Points</Label>
                        </div>
                        <ul className="space-y-2">
                          {brandData.usps.map((usp, i) => (
                            <li key={i} className="flex items-start gap-3 bg-slate-50/80 dark:bg-slate-800/30 p-3.5 rounded-xl border border-slate-100/80 dark:border-slate-800/50">
                              <div className="mt-0.5 bg-emerald-100 dark:bg-emerald-500/20 w-5 h-5 rounded-full flex items-center justify-center shrink-0">
                                <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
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
                <Button
                  variant="ghost"
                  onClick={() => setStep("chat")}
                  className="text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl px-6"
                >
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Back to Chat
                </Button>
                <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
                  <Button
                    onClick={handleCreateProject}
                    disabled={loading}
                    className="rounded-xl bg-gradient-to-r from-pink-500 to-pink-600 hover:from-pink-600 hover:to-pink-700 text-white shadow-lg shadow-pink-500/25 font-semibold px-8 h-12 transition-all border-0"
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
                </motion.div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
