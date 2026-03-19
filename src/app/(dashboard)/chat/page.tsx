"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useModelPreference } from "@/lib/hooks/useModelPreference";
import {
  MessageSquare,
  ArrowUp,
  Bot,
  User,
  Loader2,
  Sparkles,
  PanelRightOpen,
  PanelRightClose,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import toast from "react-hot-toast";
import type {
  Project,
  ChatMessage,
  ChatMessageMetadata,
  BrandCanvas,
  PerspectiveType,
  CopyVariant,
} from "@/types";
import {
  DecisionCheckpoint,
  SuggestedFollowups,
  CopyVariants,
  BrandStoryCanvas,
  BrandScoreCard,
  CreativePreview,
  PersonaToggle,
  HandoffCard,
} from "@/components/chat";

export default function ChatPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProject, setSelectedProject] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [pageLoading, setPageLoading] = useState(true);
  const [perspective, setPerspective] = useState<PerspectiveType>("strategist");
  const [showCanvas, setShowCanvas] = useState(true);
  const [acceptedHandoffs, setAcceptedHandoffs] = useState<Set<number>>(new Set());
  const [selectedDecisions, setSelectedDecisions] = useState<Record<number, string>>({});
  const [selectedTones, setSelectedTones] = useState<Record<number, string>>({});

  const scrollRef = useRef<HTMLDivElement>(null);
  const supabase = createClient();
  const { model } = useModelPreference();
  const router = useRouter();

  // Aggregate brand canvas from all messages
  const aggregatedCanvas: BrandCanvas = messages.reduce<BrandCanvas>(
    (acc, msg) => {
      if (msg.metadata?.brandCanvas) {
        const c = msg.metadata.brandCanvas;
        return {
          archetype: c.archetype || acc.archetype,
          emotionalHook: c.emotionalHook || acc.emotionalHook,
          originStory: c.originStory || acc.originStory,
          valueProposition: c.valueProposition || acc.valueProposition,
          brandVoice: c.brandVoice || acc.brandVoice,
          targetAudience: c.targetAudience || acc.targetAudience,
          visualDirection: c.visualDirection || acc.visualDirection,
        };
      }
      return acc;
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

  useEffect(() => {
    async function load() {
      const { data } = await supabase
        .from("projects")
        .select("*")
        .order("created_at", { ascending: false });
      setProjects(data || []);

      const projectParam =
        typeof window === "undefined"
          ? null
          : new URLSearchParams(window.location.search).get("project");
      if (projectParam && data?.some((project) => project.id === projectParam)) {
        setSelectedProject(projectParam);
      } else if (data && data.length > 0) {
        setSelectedProject(data[0].id);
      }
      setPageLoading(false);
    }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (selectedProject) {
      const project = projects.find((p) => p.id === selectedProject);
      if (project?.chat_context && Array.isArray(project.chat_context)) {
        setMessages(project.chat_context);
      } else {
        setMessages([]);
      }
      // Reset interaction state
      setAcceptedHandoffs(new Set());
      setSelectedDecisions({});
      setSelectedTones({});
    }
  }, [selectedProject, projects]);

  // Auto-scroll on new messages
  useEffect(() => {
    if (scrollRef.current) {
      const el = scrollRef.current;
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, loading]);

  const saveMessages = useCallback(
    async (msgs: ChatMessage[]) => {
      if (!selectedProject) return;
      await supabase
        .from("projects")
        .update({ chat_context: msgs })
        .eq("id", selectedProject);
    },
    [selectedProject, supabase]
  );

  async function sendMessage(overrideInput?: string) {
    const text = overrideInput ?? input;
    if (!text.trim() || loading || !selectedProject) return;

    const project = projects.find((p) => p.id === selectedProject);
    const newMessage: ChatMessage = {
      role: "user",
      content: text,
      timestamp: new Date().toISOString(),
    };
    const updated = [...messages, newMessage];
    setMessages(updated);
    if (!overrideInput) setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: updated.map((m) => ({ role: m.role, content: m.content })),
          imageAnalysis: null,
          brandData: project?.brand_data,
          model,
          perspective,
        }),
      });
      const data = await res.json();

      if (data.response) {
        const assistantMessage: ChatMessage = {
          role: "assistant",
          content: data.response,
          timestamp: new Date().toISOString(),
          metadata: data.metadata as ChatMessageMetadata | undefined,
        };
        const withResponse = [...updated, assistantMessage];
        setMessages(withResponse);
        await saveMessages(withResponse);
      }
    } catch {
      toast.error("Chat failed. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    sendMessage();
  }

  function handleSuggestionClick(suggestion: string) {
    sendMessage(suggestion);
  }

  function handleDecisionSelect(msgIndex: number, optionId: string, label: string) {
    setSelectedDecisions((prev) => ({ ...prev, [msgIndex]: optionId }));
    sendMessage(`I choose: ${label}`);
  }

  function handleCopyVariantSelect(msgIndex: number, variant: CopyVariant) {
    setSelectedTones((prev) => ({ ...prev, [msgIndex]: variant.tone }));
    sendMessage(`I prefer the "${variant.tone}" tone: "${variant.headline}"`);
  }

  function handleHandoffAccept(msgIndex: number) {
    setAcceptedHandoffs((prev) => new Set(prev).add(msgIndex));
    const msg = messages[msgIndex];
    const handoff = msg?.metadata?.handoff;
    if (!handoff) return;

    const project = projects.find((p) => p.id === selectedProject);
    if (!project) return;

    // Route to the appropriate agent page
    const routes: Record<string, string> = {
      landing_page: `/funnels?project=${project.id}`,
      ad_creative: `/creatives?project=${project.id}`,
      campaign: `/campaigns?project=${project.id}`,
      icp: `/campaigns?project=${project.id}&tab=audience`,
    };

    setTimeout(() => {
      router.push(routes[handoff.type] || `/projects/${project.id}`);
    }, 800);
  }

  function handleHandoffDecline(msgIndex: number) {
    sendMessage("Not yet, let's keep refining the brand story first.");
  }

  if (pageLoading) {
    return (
      <div className="flex items-center justify-center h-[80vh]">
        <Loader2 className="animate-spin text-pink-500 w-10 h-10" />
      </div>
    );
  }

  return (
    <div className="relative min-h-[90vh] pb-8 flex flex-col">
      {/* Top Header */}
      <div className="flex items-center justify-between mb-6 shrink-0">
        <div className="flex items-center gap-2 text-sm text-slate-500 font-medium">
          <span>Home</span>
          <span>/</span>
          <span className="text-slate-900 dark:text-slate-50 flex items-center gap-1">
            <MessageSquare className="w-4 h-4" /> AI Chat
          </span>
        </div>

        <div className="flex items-center gap-3">
          {/* Persona Toggle */}
          {selectedProject && (
            <PersonaToggle
              active={perspective}
              onChange={setPerspective}
              disabled={loading}
            />
          )}

          {/* Canvas toggle */}
          {selectedProject && (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setShowCanvas(!showCanvas)}
              className="rounded-lg text-slate-400 hover:text-pink-500 h-9 w-9"
              title={showCanvas ? "Hide brand canvas" : "Show brand canvas"}
            >
              {showCanvas ? (
                <PanelRightClose className="w-4 h-4" />
              ) : (
                <PanelRightOpen className="w-4 h-4" />
              )}
            </Button>
          )}

          {/* Project selector */}
          {projects.length > 0 && (
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-slate-500">Project:</span>
              <Select value={selectedProject} onValueChange={setSelectedProject}>
                <SelectTrigger className="w-[200px] h-9 rounded-full bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 shadow-sm focus:ring-pink-500 font-medium">
                  <SelectValue placeholder="Select context" />
                </SelectTrigger>
                <SelectContent className="rounded-2xl border-slate-100 dark:border-slate-800 shadow-xl">
                  {projects.map((p) => (
                    <SelectItem key={p.id} value={p.id} className="rounded-xl cursor-pointer">
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>
      </div>

      {!selectedProject ? (
        <div className="flex-1 card-soft flex flex-col items-center justify-center p-12 text-center">
          <div className="w-20 h-20 rounded-full bg-slate-50 dark:bg-slate-900/50 flex items-center justify-center mb-6 shadow-inner">
            <MessageSquare className="w-10 h-10 text-slate-300" />
          </div>
          <h2 className="text-3xl font-semibold text-slate-800 dark:text-slate-100 font-[family-name:var(--font-playfair)] tracking-tight mb-2">
            Select a <span className="italic">Project</span>
          </h2>
          <p className="text-slate-500 max-w-sm mb-8">
            Please select a project context from the top right to begin chatting with Equator AI.
          </p>
        </div>
      ) : (
        <div className="flex-1 flex gap-5 relative">
          {/* Main Chat Area */}
          <div className={`flex-1 flex flex-col relative transition-all ${showCanvas ? "mr-0" : ""}`}>
            <div className="flex-1 card-soft flex flex-col overflow-hidden mb-[100px] relative">
              {/* Background glow */}
              <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-64 bg-pink-200/20 blur-3xl rounded-full pointer-events-none" />

              {/* Chat header */}
              <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800/50 flex items-center gap-3 bg-white dark:bg-slate-900/50 backdrop-blur-sm z-10">
                <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-pink-400 to-pink-500 flex items-center justify-center shadow-sm">
                  <Sparkles className="w-4 h-4 text-white" />
                </div>
                <div>
                  <h3 className="font-semibold text-slate-800 dark:text-slate-100 leading-tight">
                    Equator Agent
                  </h3>
                  <p className="text-xs font-medium text-slate-400">
                    Context: {projects.find((p) => p.id === selectedProject)?.name}
                  </p>
                </div>
              </div>

              <ScrollArea className="flex-1 p-6 z-10" ref={scrollRef}>
                <div className="space-y-6 max-w-3xl mx-auto pb-4">
                  {/* Empty state */}
                  {messages.length === 0 && (
                    <div className="text-center py-20 flex flex-col items-center">
                      <div className="w-16 h-16 rounded-3xl bg-pink-50 flex items-center justify-center border border-pink-100 mb-6 rotate-12">
                        <Bot className="w-8 h-8 text-pink-500 -rotate-12" />
                      </div>
                      <h3 className="text-2xl font-semibold text-slate-800 dark:text-slate-100 font-[family-name:var(--font-playfair)] tracking-tight mb-2">
                        How can I <span className="italic">help you</span> today?
                      </h3>
                      <p className="text-slate-500 mb-8">
                        I can build your brand story, generate creatives, or give strategic advice.
                      </p>
                      <div className="flex flex-wrap justify-center gap-2 max-w-lg">
                        {[
                          "Help me build my brand story",
                          "Suggest a tagline for my product",
                          "Generate ad creatives for Instagram",
                          "Score my brand positioning",
                        ].map((suggestion) => (
                          <button
                            key={suggestion}
                            onClick={() => sendMessage(suggestion)}
                            className="px-4 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-full text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-pink-600 transition-colors shadow-sm"
                          >
                            {suggestion}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Messages */}
                  {messages.map((msg, i) => (
                    <div key={i}>
                      <div
                        className={`flex gap-4 ${
                          msg.role === "user" ? "flex-row-reverse" : "flex-row"
                        }`}
                      >
                        {/* Avatar */}
                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 shadow-sm ${
                            msg.role === "user"
                              ? "bg-slate-800 text-white"
                              : "bg-gradient-to-tr from-pink-400 to-pink-500 text-white"
                          }`}
                        >
                          {msg.role === "user" ? (
                            <User className="w-4 h-4" />
                          ) : (
                            <Sparkles className="w-4 h-4" />
                          )}
                        </div>

                        {/* Bubble */}
                        <div
                          className={`max-w-[80%] ${
                            msg.role === "user"
                              ? "bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 rounded-2xl rounded-tr-sm px-5 py-3.5"
                              : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 shadow-sm rounded-2xl rounded-tl-sm px-5 py-3.5"
                          }`}
                        >
                          {/* Perspective badge */}
                          {msg.metadata?.perspective && msg.role === "assistant" && (
                            <div className="mb-2">
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                  msg.metadata.perspective === "strategist"
                                    ? "bg-indigo-50 text-indigo-500 dark:bg-indigo-500/15"
                                    : msg.metadata.perspective === "customer"
                                      ? "bg-emerald-50 text-emerald-500 dark:bg-emerald-500/15"
                                      : "bg-amber-50 text-amber-500 dark:bg-amber-500/15"
                                }`}
                              >
                                {msg.metadata.perspective}
                              </span>
                            </div>
                          )}

                          <p className="whitespace-pre-wrap text-[15px] leading-relaxed">
                            {msg.content}
                          </p>

                          {/* Rich metadata components */}
                          {msg.role === "assistant" && msg.metadata && (
                            <div className="mt-2">
                              {/* Brand Score */}
                              {msg.metadata.brandScore && (
                                <BrandScoreCard score={msg.metadata.brandScore} />
                              )}

                              {/* Creative Preview */}
                              {msg.metadata.creativePreview && (
                                <CreativePreview preview={msg.metadata.creativePreview} />
                              )}

                              {/* Decision Checkpoint */}
                              {msg.metadata.decision && (
                                <DecisionCheckpoint
                                  decision={msg.metadata.decision}
                                  onSelect={(optionId, label) =>
                                    handleDecisionSelect(i, optionId, label)
                                  }
                                  selectedId={selectedDecisions[i]}
                                  disabled={loading}
                                />
                              )}

                              {/* Copy Variants */}
                              {msg.metadata.copyVariants &&
                                msg.metadata.copyVariants.length > 0 && (
                                  <CopyVariants
                                    variants={msg.metadata.copyVariants}
                                    onSelect={(v) => handleCopyVariantSelect(i, v)}
                                    selectedTone={selectedTones[i]}
                                  />
                                )}

                              {/* Handoff Card */}
                              {msg.metadata.handoff && (
                                <HandoffCard
                                  handoff={msg.metadata.handoff}
                                  projectId={selectedProject}
                                  onAccept={() => handleHandoffAccept(i)}
                                  onDecline={() => handleHandoffDecline(i)}
                                  accepted={acceptedHandoffs.has(i)}
                                />
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Suggestions after the last assistant message */}
                      {msg.role === "assistant" &&
                        i === messages.length - 1 &&
                        msg.metadata?.suggestions &&
                        msg.metadata.suggestions.length > 0 &&
                        !loading && (
                          <div className="ml-12 mt-2">
                            <SuggestedFollowups
                              suggestions={msg.metadata.suggestions}
                              onSelect={handleSuggestionClick}
                              disabled={loading}
                            />
                          </div>
                        )}
                    </div>
                  ))}

                  {/* Loading */}
                  {loading && (
                    <div className="flex gap-4">
                      <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-pink-400 to-pink-500 flex items-center justify-center shrink-0 shadow-sm">
                        <Sparkles className="w-4 h-4 text-white" />
                      </div>
                      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl rounded-tl-sm px-5 py-3.5 shadow-sm flex items-center gap-2">
                        <div
                          className="w-2 h-2 rounded-full bg-pink-400 animate-bounce"
                          style={{ animationDelay: "0ms" }}
                        />
                        <div
                          className="w-2 h-2 rounded-full bg-pink-400 animate-bounce"
                          style={{ animationDelay: "150ms" }}
                        />
                        <div
                          className="w-2 h-2 rounded-full bg-pink-400 animate-bounce"
                          style={{ animationDelay: "300ms" }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </ScrollArea>
            </div>

            {/* Floating Input */}
            <div className="fixed bottom-8 left-[300px] right-8 z-50 flex justify-center pointer-events-none">
              <div
                className={`w-full pointer-events-auto transition-all ${
                  showCanvas ? "max-w-2xl mr-[340px]" : "max-w-4xl"
                }`}
              >
                <form
                  onSubmit={handleSubmit}
                  className="relative flex items-center bg-white dark:bg-slate-900/90 backdrop-blur-xl shadow-[0_8px_32px_-4px_rgba(0,0,0,0.1)] rounded-full border border-slate-200 dark:border-slate-700/60 p-2 pl-6"
                >
                  <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="Ask the agent to build, design, or strategize..."
                    disabled={loading}
                    className="flex-1 bg-transparent border-none outline-none text-[15px] font-medium text-slate-800 dark:text-slate-100 placeholder:text-slate-400"
                  />
                  <Button
                    type="submit"
                    disabled={!input.trim() || loading}
                    className="rounded-full w-12 h-12 bg-pink-500 hover:bg-pink-600 flex items-center justify-center p-0 shadow-md transition-transform active:scale-95 shrink-0 ml-2 disabled:opacity-50"
                  >
                    {loading ? (
                      <Loader2 className="w-5 h-5 text-white animate-spin" />
                    ) : (
                      <ArrowUp className="w-5 h-5 text-white" />
                    )}
                  </Button>
                </form>
                <div className="text-center mt-3">
                  <p className="text-[11px] font-medium text-slate-400 uppercase tracking-widest">
                    Equator AI can make mistakes. Verify important info.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Brand Story Canvas Sidebar */}
          <AnimatePresence>
            {showCanvas && (
              <motion.div
                initial={{ opacity: 0, x: 20, width: 0 }}
                animate={{ opacity: 1, x: 0, width: 320 }}
                exit={{ opacity: 0, x: 20, width: 0 }}
                transition={{ duration: 0.25, ease: "easeOut" }}
                className="shrink-0 overflow-hidden"
              >
                <div className="w-[320px] sticky top-4">
                  <BrandStoryCanvas canvas={aggregatedCanvas} />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
