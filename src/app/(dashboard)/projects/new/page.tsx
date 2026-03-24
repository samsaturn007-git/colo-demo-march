"use client";

import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { ImageUploader } from "@/components/projects/image-uploader";
import { BrandChat } from "@/components/projects/brand-chat";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { motion, AnimatePresence, Variants } from "framer-motion";
import { Textarea } from "@/components/ui/textarea";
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
  Pencil,
  Plus,
  X,
  RotateCcw,
} from "lucide-react";
import toast from "react-hot-toast";
import type { ChatMessage, BrandCanvas, BrandData, PerspectiveType } from "@/types";
import { useModelPreference } from "@/lib/hooks/useModelPreference";
import { PersonaToggle } from "@/components/chat";

type Step = "upload" | "chat" | "review";

/* ------------------------------------------------------------------ */
/*  localStorage draft helpers                                         */
/* ------------------------------------------------------------------ */
const DRAFT_KEY = "equator_project_draft";

interface ProjectDraft {
  step: Step;
  uploadedUrls: string[];
  imageAnalysis: Record<string, unknown> | null;
  chatMessages: ChatMessage[];
  brandData: BrandData | null;
  projectName: string;
  perspective?: PerspectiveType;
  savedAt: number;
}

function saveDraft(draft: ProjectDraft) {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch { /* storage full – ignore */ }
}

function loadDraft(): ProjectDraft | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const draft = JSON.parse(raw) as ProjectDraft;
    // Expire drafts older than 7 days
    if (Date.now() - draft.savedAt > 7 * 24 * 60 * 60 * 1000) {
      localStorage.removeItem(DRAFT_KEY);
      return null;
    }
    return draft;
  } catch {
    return null;
  }
}

function clearDraft() {
  localStorage.removeItem(DRAFT_KEY);
}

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

const perspectiveContent: Record<
  PerspectiveType,
  {
    eyebrow: string;
    title: string;
    description: string;
    bestFor: string;
  }
> = {
  strategist: {
    eyebrow: "Strategy-first",
    title: "Shape the market position",
    description:
      "This lens helps turn the visual cues into positioning, audience clarity, and a sharper marketing angle.",
    bestFor: "Choosing the offer, audience, promise, and tone you want to lead with.",
  },
  customer: {
    eyebrow: "Buyer reaction",
    title: "Hear it like a customer",
    description:
      "This lens reacts like the target buyer, calling out what feels desirable, confusing, or conversion-worthy.",
    bestFor: "Testing emotional pull, trust, objections, and what would make someone buy.",
  },
  critic: {
    eyebrow: "Pressure test",
    title: "Stress-test the story",
    description:
      "This lens is more demanding. It will challenge vague claims, weak proof, and fuzzy differentiation before you lock things in.",
    bestFor: "Finding positioning gaps early so the final brand profile is sharper and more defensible.",
  },
};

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
  const [editingField, setEditingField] = useState<string | null>(null);
  const [newUsp, setNewUsp] = useState("");
  const [newColor, setNewColor] = useState("#000000");
  const [hasDraft, setHasDraft] = useState(false);
  const [perspective, setPerspective] = useState<PerspectiveType>("strategist");
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const { model } = useModelPreference();
  const userReplyCount = chatMessages.filter((message) => message.role === "user").length;
  const aggregatedCanvas = chatMessages.reduce<BrandCanvas>(
    (acc, message) => {
      if (!message.metadata?.brandCanvas) {
        return acc;
      }

      const canvas = message.metadata.brandCanvas;
      return {
        archetype: canvas.archetype || acc.archetype,
        emotionalHook: canvas.emotionalHook || acc.emotionalHook,
        originStory: canvas.originStory || acc.originStory,
        valueProposition: canvas.valueProposition || acc.valueProposition,
        brandVoice: canvas.brandVoice || acc.brandVoice,
        targetAudience: canvas.targetAudience || acc.targetAudience,
        visualDirection: canvas.visualDirection || acc.visualDirection,
      };
    },
    {
      archetype: undefined,
      emotionalHook: undefined,
      originStory: undefined,
      valueProposition: undefined,
      brandVoice: undefined,
      targetAudience: undefined,
      visualDirection: undefined,
    }
  );
  const canvasFilledCount = Object.values(aggregatedCanvas).filter(Boolean).length;
  const activePerspective = perspectiveContent[perspective];

  // --- Auto-save draft on state changes ---
  useEffect(() => {
    if (step === "upload" && uploadedUrls.length === 0) return; // nothing to save yet
    saveDraft({
      step,
      uploadedUrls,
      imageAnalysis,
      chatMessages,
      brandData,
      projectName,
      perspective,
      savedAt: Date.now(),
    });
  }, [step, uploadedUrls, imageAnalysis, chatMessages, brandData, projectName, perspective]);

  // --- Restore draft on mount ---
  useEffect(() => {
    const draft = loadDraft();
    if (draft && (draft.uploadedUrls.length > 0 || draft.chatMessages.length > 0)) {
      setHasDraft(true);
    }
  }, []);

  function restoreDraft() {
    const draft = loadDraft();
    if (!draft) return;
    setStep(draft.step);
    setUploadedUrls(draft.uploadedUrls);
    setImageAnalysis(draft.imageAnalysis);
    setChatMessages(draft.chatMessages);
    setBrandData(draft.brandData);
    setProjectName(draft.projectName);
    setPerspective(draft.perspective ?? "strategist");
    setHasDraft(false);
    toast.success("Draft restored!");
  }

  function dismissDraft() {
    clearDraft();
    setHasDraft(false);
  }

  // --- Brand data inline edit helpers ---
  function updateBrandField(field: keyof BrandData, value: string | string[]) {
    if (!brandData) return;
    setBrandData({ ...brandData, [field]: value });
  }

  function removeUsp(index: number) {
    if (!brandData) return;
    setBrandData({ ...brandData, usps: brandData.usps.filter((_, i) => i !== index) });
  }

  function addUsp() {
    if (!brandData || !newUsp.trim()) return;
    setBrandData({ ...brandData, usps: [...brandData.usps, newUsp.trim()] });
    setNewUsp("");
  }

  function removeColor(index: number) {
    if (!brandData) return;
    setBrandData({ ...brandData, colors: brandData.colors.filter((_, i) => i !== index) });
  }

  function addColor() {
    if (!brandData) return;
    if (brandData.colors.includes(newColor)) return;
    setBrandData({ ...brandData, colors: [...brandData.colors, newColor] });
  }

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

      clearDraft();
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
        <h1 className="text-4xl md:text-5xl font-semibold text-slate-900 dark:text-slate-50 font-[family-name:var(--font-playfair)] tracking-tight mb-2">
          Create a <span className="italic">Project</span>
        </h1>
        <p className="text-slate-500 font-medium text-lg max-w-lg mx-auto">
          Upload product images, chat with AI, and intelligently build your brand profile.
        </p>
      </motion.div>

      {/* Draft restoration banner */}
      {hasDraft && step === "upload" && (
        <motion.div
          variants={itemVariants}
          className="mb-6 flex items-center justify-between gap-4 rounded-2xl border border-amber-200 bg-amber-50 dark:border-amber-500/30 dark:bg-amber-500/10 p-4"
        >
          <div className="flex items-center gap-3">
            <RotateCcw className="w-5 h-5 text-amber-600 dark:text-amber-400" />
            <div>
              <p className="text-sm font-semibold text-amber-800 dark:text-amber-200">You have an unsaved draft</p>
              <p className="text-xs text-amber-600 dark:text-amber-400">Pick up where you left off?</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={dismissDraft} className="text-amber-600 hover:text-amber-800 hover:bg-amber-100 dark:text-amber-400">
              Discard
            </Button>
            <Button size="sm" onClick={restoreDraft} className="bg-amber-500 hover:bg-amber-600 text-white border-0">
              Restore Draft
            </Button>
          </div>
        </motion.div>
      )}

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
              className="relative z-10"
            >
              {/* Compact top bar: perspective toggle + visual analysis badges */}
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-white/90 px-5 py-3.5 backdrop-blur-xl dark:border-slate-800/80 dark:bg-slate-900/80">
                <div className="flex items-center gap-3">
                  <PersonaToggle
                    active={perspective}
                    onChange={setPerspective}
                    disabled={loading}
                  />
                  <span className="hidden text-xs text-slate-400 sm:inline">
                    {activePerspective.description}
                  </span>
                </div>

                {imageAnalysis && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {Boolean((imageAnalysis as Record<string, unknown>).product_type) && (
                      <Badge className="rounded-full border-none bg-slate-100 px-2.5 py-0.5 text-[11px] text-slate-600 shadow-none dark:bg-slate-800 dark:text-slate-300">
                        {String((imageAnalysis as Record<string, unknown>).product_type)}
                      </Badge>
                    )}
                    {Boolean((imageAnalysis as Record<string, unknown>).visual_style) && (
                      <Badge className="rounded-full border-none bg-violet-50 px-2.5 py-0.5 text-[11px] text-violet-600 shadow-none dark:bg-violet-500/15 dark:text-violet-400">
                        {String((imageAnalysis as Record<string, unknown>).visual_style)}
                      </Badge>
                    )}
                    {Boolean((imageAnalysis as Record<string, unknown>).mood) && (
                      <Badge className="rounded-full border-none bg-pink-50 px-2.5 py-0.5 text-[11px] text-pink-600 shadow-none dark:bg-pink-500/15 dark:text-pink-400">
                        {String((imageAnalysis as Record<string, unknown>).mood)}
                      </Badge>
                    )}
                    {Array.isArray((imageAnalysis as Record<string, unknown>).dominant_colors) &&
                      ((imageAnalysis as Record<string, unknown>).dominant_colors as string[]).map((color: string) => (
                        <div
                          key={color}
                          className="h-5 w-5 rounded-full border border-slate-200 shadow-sm dark:border-slate-700/50"
                          style={{ backgroundColor: color }}
                          title={color}
                        />
                      ))}
                  </div>
                )}
              </div>

              {/* Chat — full width, centered, hero element */}
              <BrandChat
                messages={chatMessages}
                onMessagesChange={setChatMessages}
                imageAnalysis={imageAnalysis}
                brandData={null}
                perspective={perspective}
              />

              {/* Bottom action bar */}
              <div className="mt-4 flex items-center justify-between rounded-2xl border border-slate-100 bg-white/90 px-5 py-3.5 backdrop-blur-xl dark:border-slate-800/80 dark:bg-slate-900/80">
                <div className="flex items-center gap-4">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setStep("upload")}
                    className="rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                  >
                    <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
                    Images
                  </Button>
                  <div className="hidden items-center gap-3 text-xs text-slate-400 sm:flex">
                    <span>{userReplyCount} replies</span>
                    <span className="text-slate-200 dark:text-slate-700">|</span>
                    <span>{canvasFilledCount}/7 brand signals</span>
                  </div>
                </div>
                <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                  <Button
                    onClick={handleFinalizeBrand}
                    disabled={userReplyCount < 2 || loading}
                    className="h-10 rounded-xl border-0 bg-gradient-to-r from-pink-500 to-pink-600 px-6 text-sm font-semibold text-white shadow-lg shadow-pink-500/25 transition-all hover:from-pink-600 hover:to-pink-700"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Building Profile...
                            </>
                          ) : (
                            <>
                              Finalize Brand Profile
                              <ArrowRight className="ml-1.5 h-4 w-4" />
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
                    {/* Industry - editable */}
                    <div>
                      <Label className="text-[11px] font-bold tracking-widest uppercase text-slate-400">Industry</Label>
                      {editingField === "industry" ? (
                        <div className="flex items-center gap-2 mt-1.5">
                          <Input
                            value={brandData.industry}
                            onChange={(e) => updateBrandField("industry", e.target.value)}
                            className="h-9 rounded-lg text-sm"
                            autoFocus
                            onKeyDown={(e) => e.key === "Enter" && setEditingField(null)}
                          />
                          <Button size="sm" variant="ghost" onClick={() => setEditingField(null)} className="h-8 w-8 p-0">
                            <Check className="w-3.5 h-3.5 text-emerald-500" />
                          </Button>
                        </div>
                      ) : (
                        <button onClick={() => setEditingField("industry")} className="flex items-center gap-2 mt-1.5 group text-left w-full">
                          <p className="font-semibold text-slate-800 dark:text-slate-100">{brandData.industry}</p>
                          <Pencil className="w-3 h-3 text-slate-300 opacity-0 group-hover:opacity-100 transition-opacity" />
                        </button>
                      )}
                    </div>

                    {/* Tone - editable */}
                    <div>
                      <Label className="text-[11px] font-bold tracking-widest uppercase text-slate-400">Tone</Label>
                      {editingField === "tone" ? (
                        <div className="flex items-center gap-2 mt-1.5">
                          <Input
                            value={brandData.tone}
                            onChange={(e) => updateBrandField("tone", e.target.value)}
                            className="h-9 rounded-lg text-sm"
                            autoFocus
                            onKeyDown={(e) => e.key === "Enter" && setEditingField(null)}
                          />
                          <Button size="sm" variant="ghost" onClick={() => setEditingField(null)} className="h-8 w-8 p-0">
                            <Check className="w-3.5 h-3.5 text-emerald-500" />
                          </Button>
                        </div>
                      ) : (
                        <button onClick={() => setEditingField("tone")} className="flex items-center gap-2 mt-1.5 group text-left w-full">
                          <p className="font-semibold text-slate-800 dark:text-slate-100">{brandData.tone}</p>
                          <Pencil className="w-3 h-3 text-slate-300 opacity-0 group-hover:opacity-100 transition-opacity" />
                        </button>
                      )}
                    </div>

                    {/* Target Audience - editable */}
                    <div>
                      <Label className="text-[11px] font-bold tracking-widest uppercase text-slate-400">Target Audience</Label>
                      {editingField === "target_audience" ? (
                        <div className="flex items-center gap-2 mt-1.5">
                          <Input
                            value={brandData.target_audience}
                            onChange={(e) => updateBrandField("target_audience", e.target.value)}
                            className="h-9 rounded-lg text-sm"
                            autoFocus
                            onKeyDown={(e) => e.key === "Enter" && setEditingField(null)}
                          />
                          <Button size="sm" variant="ghost" onClick={() => setEditingField(null)} className="h-8 w-8 p-0">
                            <Check className="w-3.5 h-3.5 text-emerald-500" />
                          </Button>
                        </div>
                      ) : (
                        <button onClick={() => setEditingField("target_audience")} className="flex items-center gap-2 mt-1.5 group text-left w-full">
                          <p className="font-semibold text-slate-800 dark:text-slate-100">{brandData.target_audience}</p>
                          <Pencil className="w-3 h-3 text-slate-300 opacity-0 group-hover:opacity-100 transition-opacity" />
                        </button>
                      )}
                    </div>

                    {/* Mood - editable */}
                    <div>
                      <Label className="text-[11px] font-bold tracking-widest uppercase text-slate-400">Mood</Label>
                      {editingField === "mood" ? (
                        <div className="flex items-center gap-2 mt-1.5">
                          <Input
                            value={brandData.mood}
                            onChange={(e) => updateBrandField("mood", e.target.value)}
                            className="h-9 rounded-lg text-sm"
                            autoFocus
                            onKeyDown={(e) => e.key === "Enter" && setEditingField(null)}
                          />
                          <Button size="sm" variant="ghost" onClick={() => setEditingField(null)} className="h-8 w-8 p-0">
                            <Check className="w-3.5 h-3.5 text-emerald-500" />
                          </Button>
                        </div>
                      ) : (
                        <button onClick={() => setEditingField("mood")} className="flex items-center gap-2 mt-1.5 group text-left w-full">
                          <p className="font-semibold text-slate-800 dark:text-slate-100">{brandData.mood}</p>
                          <Pencil className="w-3 h-3 text-slate-300 opacity-0 group-hover:opacity-100 transition-opacity" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Description - editable */}
                  <div>
                    <div className="flex items-center justify-between">
                      <Label className="text-[11px] font-bold tracking-widest uppercase text-slate-400">Description</Label>
                      {editingField !== "product_description" && (
                        <button onClick={() => setEditingField("product_description")} className="text-slate-400 hover:text-pink-500 transition-colors">
                          <Pencil className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                    {editingField === "product_description" ? (
                      <div className="mt-2">
                        <Textarea
                          value={brandData.product_description}
                          onChange={(e) => updateBrandField("product_description", e.target.value)}
                          className="min-h-[100px] rounded-xl text-sm"
                          autoFocus
                        />
                        <div className="flex justify-end mt-2">
                          <Button size="sm" variant="ghost" onClick={() => setEditingField(null)}>
                            <Check className="w-3.5 h-3.5 mr-1 text-emerald-500" /> Done
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <p className="mt-2 text-slate-600 dark:text-slate-300 leading-relaxed text-sm bg-slate-50/80 dark:bg-slate-800/30 p-5 rounded-xl border border-slate-100/80 dark:border-slate-800/50 cursor-pointer hover:border-pink-200 dark:hover:border-pink-500/30 transition-colors"
                         onClick={() => setEditingField("product_description")}>
                        {brandData.product_description}
                      </p>
                    )}
                  </div>

                  <div className="grid md:grid-cols-2 gap-8">
                    {/* Color Palette - editable */}
                    {brandData.colors && (
                      <div>
                        <div className="flex items-center gap-2 mb-4">
                          <Palette className="w-3.5 h-3.5 text-pink-500" />
                          <Label className="text-[11px] font-bold tracking-widest uppercase text-slate-400">Color Palette</Label>
                        </div>
                        <div className="flex gap-3 flex-wrap">
                          {brandData.colors.map((color, i) => (
                            <div
                              key={`${color}-${i}`}
                              className="flex flex-col items-center gap-2 group cursor-pointer relative"
                            >
                              <div className="relative">
                                <div
                                  className="w-12 h-12 rounded-xl border border-slate-200/70 dark:border-slate-700/50 shadow-sm group-hover:scale-110 transition-transform"
                                  style={{ backgroundColor: color }}
                                  onClick={() => copyColor(color)}
                                  title={`Click to copy ${color}`}
                                />
                                <button
                                  onClick={() => removeColor(i)}
                                  className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-rose-500 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-sm"
                                >
                                  <X className="w-2.5 h-2.5" />
                                </button>
                              </div>
                              <span className="text-[10px] font-mono text-slate-400 group-hover:text-pink-500 uppercase transition-colors">
                                {color}
                              </span>
                            </div>
                          ))}
                          {/* Add color picker */}
                          <div className="flex flex-col items-center gap-2">
                            <div className="relative">
                              <input
                                type="color"
                                value={newColor}
                                onChange={(e) => setNewColor(e.target.value)}
                                className="w-12 h-12 rounded-xl border border-dashed border-slate-300 dark:border-slate-600 cursor-pointer"
                              />
                            </div>
                            <button onClick={addColor} className="text-[10px] font-semibold text-pink-500 hover:text-pink-600 flex items-center gap-0.5">
                              <Plus className="w-2.5 h-2.5" /> Add
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* USPs - editable */}
                    {brandData.usps && (
                      <div>
                        <div className="flex items-center gap-2 mb-4">
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                          <Label className="text-[11px] font-bold tracking-widest uppercase text-slate-400">Key Selling Points</Label>
                        </div>
                        <ul className="space-y-2">
                          {brandData.usps.map((usp, i) => (
                            <li key={i} className="flex items-start gap-3 bg-slate-50/80 dark:bg-slate-800/30 p-3.5 rounded-xl border border-slate-100/80 dark:border-slate-800/50 group">
                              <div className="mt-0.5 bg-emerald-100 dark:bg-emerald-500/20 w-5 h-5 rounded-full flex items-center justify-center shrink-0">
                                <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                              </div>
                              <span className="text-sm font-medium text-slate-700 dark:text-slate-200 flex-1">{usp}</span>
                              <button
                                onClick={() => removeUsp(i)}
                                className="text-rose-400 opacity-0 group-hover:opacity-100 transition-opacity hover:text-rose-500 shrink-0 mt-0.5"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </li>
                          ))}
                        </ul>
                        {/* Add new USP */}
                        <div className="flex items-center gap-2 mt-3">
                          <Input
                            value={newUsp}
                            onChange={(e) => setNewUsp(e.target.value)}
                            placeholder="Add a selling point..."
                            className="h-9 rounded-lg text-sm flex-1"
                            onKeyDown={(e) => e.key === "Enter" && addUsp()}
                          />
                          <Button size="sm" variant="ghost" onClick={addUsp} disabled={!newUsp.trim()} className="h-8 px-2.5">
                            <Plus className="w-3.5 h-3.5" />
                          </Button>
                        </div>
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
