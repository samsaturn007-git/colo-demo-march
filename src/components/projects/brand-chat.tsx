"use client";

import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Send, User, Loader2, Sparkles } from "lucide-react";
import type { ChatMessage, ChatMessageMetadata, CopyVariant } from "@/types";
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
  disabled?: boolean;
}

export function BrandChat({
  messages,
  onMessagesChange,
  imageAnalysis,
  brandData,
  disabled,
}: BrandChatProps) {
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [selectedDecisions, setSelectedDecisions] = useState<Record<number, string>>({});
  const [selectedTones, setSelectedTones] = useState<Record<number, string>>({});
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const { model } = useModelPreference();

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  // Auto-start conversation when image analysis is ready
  useEffect(() => {
    if (imageAnalysis && messages.length === 0) {
      const initialMessage: ChatMessage = {
        role: "user",
        content:
          "I've uploaded my product images. Help me create a brand profile and marketing funnel.",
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
        onMessagesChange([...messagesToSend, assistantMessage]);
      }
    } catch (error) {
      console.error("Chat error:", error);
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

  const messageCount = messages.filter((m) => m.role === "user").length;
  const minMessages = 2;

  return (
    <div className="flex flex-col h-[500px] bg-white dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800/60 rounded-2xl overflow-hidden">
      {/* Chat messages */}
      <ScrollArea className="flex-1 p-5" ref={scrollRef}>
        <div className="space-y-4">
          {messages.map((msg, i) => (
            <div key={i}>
              <div
                className={`flex gap-3 ${
                  msg.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                {msg.role === "assistant" && (
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-pink-500 to-violet-500 flex items-center justify-center flex-shrink-0 shadow-sm">
                    <Sparkles className="w-3.5 h-3.5 text-white" />
                  </div>
                )}
                <div
                  className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    msg.role === "user"
                      ? "bg-gradient-to-r from-pink-500 to-pink-600 text-white shadow-sm"
                      : "bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-700/50 text-slate-700 dark:text-slate-200"
                  }`}
                >
                  <p className="whitespace-pre-wrap">{msg.content}</p>

                  {/* Rich metadata */}
                  {msg.role === "assistant" && msg.metadata && (
                    <div className="mt-2">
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
                {msg.role === "user" && (
                  <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center flex-shrink-0 border border-slate-200/50 dark:border-slate-700/50">
                    <User className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                  </div>
                )}
              </div>

              {/* Suggested follow-ups */}
              {msg.role === "assistant" &&
                i === messages.length - 1 &&
                msg.metadata?.suggestions &&
                msg.metadata.suggestions.length > 0 &&
                !loading && (
                  <div className="ml-11 mt-2">
                    <SuggestedFollowups
                      suggestions={msg.metadata.suggestions}
                      onSelect={handleSuggestionClick}
                      disabled={loading}
                    />
                  </div>
                )}
            </div>
          ))}
          {loading && (
            <div className="flex gap-3">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-pink-500 to-violet-500 flex items-center justify-center flex-shrink-0 shadow-sm">
                <Sparkles className="w-3.5 h-3.5 text-white animate-pulse" />
              </div>
              <div className="bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-700/50 rounded-2xl px-4 py-3 flex items-center gap-2">
                <div className="flex gap-1">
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
            </div>
          )}
        </div>
      </ScrollArea>

      {/* Input */}
      <div className="border-t border-slate-100 dark:border-slate-800/60 p-3 bg-slate-50/50 dark:bg-slate-800/20">
        {messageCount < minMessages && messages.length > 0 && (
          <div className="text-[11px] text-slate-400 dark:text-slate-500 font-medium mb-2 px-1">
            Share more about your brand ({minMessages - messageCount} more message
            {minMessages - messageCount !== 1 ? "s" : ""} to continue)
          </div>
        )}
        <form onSubmit={handleSubmit} className="flex gap-2">
          <input
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              disabled ? "Upload images first to start chatting..." : "Type your message..."
            }
            disabled={loading || disabled}
            className="flex-1 h-11 px-4 bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-700 dark:text-slate-200 placeholder:text-slate-400 outline-none transition-all focus:border-pink-300 dark:focus:border-pink-500/40 focus:ring-2 focus:ring-pink-100 dark:focus:ring-pink-500/10 disabled:opacity-50"
          />
          <Button
            type="submit"
            size="icon"
            disabled={!input.trim() || loading || disabled}
            className="w-11 h-11 rounded-xl bg-gradient-to-r from-pink-500 to-pink-600 hover:from-pink-600 hover:to-pink-700 border-0 shadow-sm disabled:opacity-40 transition-all"
          >
            <Send className="w-4 h-4" />
          </Button>
        </form>
      </div>
    </div>
  );
}
