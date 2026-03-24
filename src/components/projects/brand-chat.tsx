"use client";

import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { ArrowUp, Bot, Loader2, Sparkles, User } from "lucide-react";
import toast from "react-hot-toast";
import type {
  ChatMessage,
  ChatMessageMetadata,
  CopyVariant,
  PerspectiveType,
} from "@/types";
import { useModelPreference } from "@/lib/hooks/useModelPreference";
import {
  DecisionCheckpoint,
  SuggestedFollowups,
  CopyVariants,
  BrandScoreCard,
  CreativePreview,
} from "@/components/chat";

interface BrandChatProps {
  messages: ChatMessage[];
  onMessagesChange: (messages: ChatMessage[]) => void;
  imageAnalysis: Record<string, unknown> | null;
  brandData: Record<string, unknown> | null;
  perspective: PerspectiveType;
  disabled?: boolean;
}

const PERSPECTIVE_COPY: Record<
  PerspectiveType,
  {
    label: string;
    helper: string;
    badge: string;
    starterReplies: string[];
  }
> = {
  strategist: {
    label: "Strategist",
    helper: "Focuses on positioning, audience clarity, and what will move the funnel.",
    badge:
      "bg-indigo-50 text-indigo-600 border border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/20",
    starterReplies: [
      "We want to feel premium, not mass-market.",
      "Our best customers are busy professionals.",
      "Our edge is quality plus simplicity.",
    ],
  },
  customer: {
    label: "Customer",
    helper: "Responds like the buyer, highlighting what feels exciting, confusing, or persuasive.",
    badge:
      "bg-emerald-50 text-emerald-600 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/20",
    starterReplies: [
      "I want something that feels effortless.",
      "I'd need proof before buying.",
      "The visuals feel calm and premium to me.",
    ],
  },
  critic: {
    label: "Critic",
    helper: "Pressure-tests your story, surfacing weak claims, vague positioning, and proof gaps.",
    badge:
      "bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/20",
    starterReplies: [
      "Our differentiation still sounds too generic.",
      "I'm not sure the target audience is specific enough.",
      "The promise needs stronger proof.",
    ],
  },
};

export function BrandChat({
  messages,
  onMessagesChange,
  imageAnalysis,
  brandData,
  perspective,
  disabled,
}: BrandChatProps) {
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [selectedDecisions, setSelectedDecisions] = useState<Record<number, string>>({});
  const [selectedTones, setSelectedTones] = useState<Record<number, string>>({});
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const { model } = useModelPreference();

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  // Auto-resize textarea
  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.style.height = "auto";
      inputRef.current.style.height = Math.min(inputRef.current.scrollHeight, 160) + "px";
    }
  }, [input]);

  // Auto-start conversation when image analysis is ready
  useEffect(() => {
    if (imageAnalysis && messages.length === 0) {
      const initialMessage: ChatMessage = {
        role: "user",
        content:
          "I've uploaded my product images. Start by telling me what the brand impression is, then guide me one step at a time.",
        timestamp: new Date().toISOString(),
      };
      sendMessageWithHistory([initialMessage]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imageAnalysis]);

  async function sendMessageWithHistory(chatMessages?: ChatMessage[], overrideText?: string) {
    let messagesToSend: ChatMessage[];

    if (chatMessages) {
      messagesToSend = chatMessages;
      onMessagesChange(messagesToSend);
    } else {
      const text = overrideText ?? input;
      if (!text.trim()) return;
      messagesToSend = [
        ...messages,
        {
          role: "user" as const,
          content: text,
          timestamp: new Date().toISOString(),
        },
      ];
      onMessagesChange(messagesToSend);
      if (!overrideText) setInput("");
    }

    setLoading(true);

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: messagesToSend.map((m) => ({ role: m.role, content: m.content })),
          imageAnalysis,
          brandData,
          model,
          perspective,
        }),
      });

      const data = await res.json();

      if (!res.ok || data.error) {
        throw new Error(data.error || "Chat failed");
      }

      if (data.response) {
        const assistantMessage: ChatMessage = {
          role: "assistant",
          content: data.response,
          timestamp: new Date().toISOString(),
          metadata: data.metadata as ChatMessageMetadata | undefined,
        };
        onMessagesChange([...messagesToSend, assistantMessage]);
      }
    } catch (error) {
      console.error("Chat error:", error);
      toast.error(
        error instanceof Error ? error.message : "The chat hit a snag. Please try again."
      );
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim() || loading || disabled) return;
    sendMessageWithHistory();
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  }

  function handleSuggestionClick(suggestion: string) {
    sendMessageWithHistory(undefined, suggestion);
  }

  function handleDecisionSelect(msgIndex: number, optionId: string, label: string) {
    setSelectedDecisions((prev) => ({ ...prev, [msgIndex]: optionId }));
    sendMessageWithHistory(undefined, `I choose: ${label}`);
  }

  function handleCopyVariantSelect(msgIndex: number, variant: CopyVariant) {
    setSelectedTones((prev) => ({ ...prev, [msgIndex]: variant.tone }));
    sendMessageWithHistory(undefined, `I prefer the "${variant.tone}" tone: "${variant.headline}"`);
  }

  const activePerspective = PERSPECTIVE_COPY[perspective];

  return (
    <div className="flex h-[calc(100vh-340px)] min-h-[500px] max-h-[720px] flex-col rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800/70 dark:bg-slate-950/90">
      {/* Messages area */}
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-2xl px-4 py-6">
          {/* Empty state */}
          {messages.length === 0 && !loading && (
            <div className="flex flex-col items-center py-20 text-center">
              <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-pink-500 via-rose-500 to-violet-500 text-white shadow-lg shadow-pink-500/20">
                <Sparkles className="h-6 w-6" />
              </div>
              <h3 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
                Let&apos;s shape your brand
              </h3>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-500 dark:text-slate-400">
                I&apos;ll use the uploaded visuals as context and help you sharpen the brand one decision at a time.
              </p>
              <div className="mt-8 flex flex-col gap-2 w-full max-w-md">
                {activePerspective.starterReplies.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => handleSuggestionClick(suggestion)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-left text-sm text-slate-600 transition-all hover:border-pink-300 hover:bg-pink-50/50 hover:text-pink-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-pink-500/30 dark:hover:bg-pink-500/5 dark:hover:text-pink-300"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Messages */}
          {messages.map((msg, i) => (
            <div key={i} className="mb-6">
              {msg.role === "user" ? (
                /* User message — right-aligned bubble */
                <div className="flex justify-end">
                  <div className="max-w-[85%] rounded-2xl rounded-br-md bg-pink-500 px-4 py-3 text-[15px] leading-relaxed text-white shadow-sm">
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                  </div>
                </div>
              ) : (
                /* Assistant message — left-aligned with avatar */
                <div className="flex gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-pink-500 via-rose-500 to-violet-500 text-white shadow-sm">
                    <Sparkles className="h-3.5 w-3.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="mb-1 flex items-center gap-2">
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">Equator</span>
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          PERSPECTIVE_COPY[msg.metadata?.perspective ?? perspective].badge
                        }`}
                      >
                        {PERSPECTIVE_COPY[msg.metadata?.perspective ?? perspective].label}
                      </span>
                    </div>
                    <div className="text-[15px] leading-relaxed text-slate-700 dark:text-slate-200">
                      <p className="whitespace-pre-wrap">{msg.content}</p>

                      {/* Rich metadata */}
                      {msg.metadata && (
                        <div className="mt-3 space-y-3">
                          {msg.metadata.brandScore && (
                            <BrandScoreCard score={msg.metadata.brandScore} />
                          )}

                          {msg.metadata.creativePreview && (
                            <CreativePreview preview={msg.metadata.creativePreview} />
                          )}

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

                          {msg.metadata.copyVariants &&
                            msg.metadata.copyVariants.length > 0 && (
                              <CopyVariants
                                variants={msg.metadata.copyVariants}
                                onSelect={(v) => handleCopyVariantSelect(i, v)}
                                selectedTone={selectedTones[i]}
                              />
                            )}
                        </div>
                      )}
                    </div>

                    {/* Suggested follow-ups — only on the last assistant message */}
                    {i === messages.length - 1 &&
                      msg.metadata?.suggestions &&
                      msg.metadata.suggestions.length > 0 &&
                      !loading && (
                        <div className="mt-3">
                          <SuggestedFollowups
                            suggestions={msg.metadata.suggestions}
                            onSelect={handleSuggestionClick}
                            disabled={loading}
                          />
                        </div>
                      )}
                  </div>
                </div>
              )}
            </div>
          ))}

          {/* Loading indicator */}
          {loading && (
            <div className="mb-6 flex gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-pink-500 via-rose-500 to-violet-500 text-white shadow-sm">
                <Sparkles className="h-3.5 w-3.5 animate-pulse" />
              </div>
              <div className="flex items-center gap-1.5 pt-2">
                <div
                  className="h-2 w-2 rounded-full bg-pink-400 animate-bounce"
                  style={{ animationDelay: "0ms" }}
                />
                <div
                  className="h-2 w-2 rounded-full bg-pink-400 animate-bounce"
                  style={{ animationDelay: "150ms" }}
                />
                <div
                  className="h-2 w-2 rounded-full bg-pink-400 animate-bounce"
                  style={{ animationDelay: "300ms" }}
                />
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Input area — pinned to bottom */}
      <div className="border-t border-slate-100 bg-white/95 px-4 py-3 backdrop-blur dark:border-slate-800/70 dark:bg-slate-950/95">
        <form
          onSubmit={handleSubmit}
          className="mx-auto flex max-w-2xl items-end gap-2 rounded-2xl border border-slate-200 bg-slate-50/80 p-2 transition-colors focus-within:border-pink-300 focus-within:bg-white dark:border-slate-700 dark:bg-slate-900/80 dark:focus-within:border-pink-500/40 dark:focus-within:bg-slate-900"
        >
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              disabled
                ? "Upload images first to start chatting..."
                : "Tell me about your brand..."
            }
            disabled={loading || disabled}
            rows={1}
            className="max-h-40 min-h-[44px] flex-1 resize-none border-none bg-transparent px-3 py-2.5 text-[15px] text-slate-800 outline-none placeholder:text-slate-400 dark:text-slate-100"
          />
          <Button
            type="submit"
            size="icon"
            disabled={!input.trim() || loading || disabled}
            className="h-10 w-10 shrink-0 rounded-xl border-0 bg-pink-500 text-white shadow-sm transition-all hover:bg-pink-600 active:scale-95 disabled:bg-slate-200 disabled:text-slate-400 dark:disabled:bg-slate-700 dark:disabled:text-slate-500"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ArrowUp className="h-4 w-4" />
            )}
          </Button>
        </form>
      </div>
    </div>
  );
}
