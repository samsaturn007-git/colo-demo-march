"use client";

import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Send, Bot, User, Loader2 } from "lucide-react";
import type { ChatMessage } from "@/types";
import { useModelPreference } from "@/lib/hooks/useModelPreference";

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
  const scrollRef = useRef<HTMLDivElement>(null);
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
        content: "I've uploaded my product images. Help me create a brand profile and marketing funnel.",
        timestamp: new Date().toISOString(),
      };
      sendMessage([initialMessage]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imageAnalysis]);

  async function sendMessage(chatMessages?: ChatMessage[]) {
    const messagesToSend = chatMessages || [
      ...messages,
      {
        role: "user" as const,
        content: input,
        timestamp: new Date().toISOString(),
      },
    ];

    if (!chatMessages) {
      onMessagesChange(messagesToSend);
      setInput("");
    } else {
      onMessagesChange(messagesToSend);
    }

    setLoading(true);

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: messagesToSend,
          imageAnalysis,
          brandData,
          model,
        }),
      });

      const data = await res.json();

      if (data.response) {
        onMessagesChange([
          ...messagesToSend,
          {
            role: "assistant",
            content: data.response,
            timestamp: new Date().toISOString(),
          },
        ]);
      }
    } catch (error) {
      console.error("Chat error:", error);
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim() || loading || disabled) return;
    sendMessage();
  }

  return (
    <div className="flex flex-col h-[500px] border rounded-xl overflow-hidden">
      {/* Chat messages */}
      <ScrollArea className="flex-1 p-4" ref={scrollRef}>
        <div className="space-y-4">
          {messages.map((msg, i) => (
            <div
              key={i}
              className={`flex gap-3 ${
                msg.role === "user" ? "justify-end" : "justify-start"
              }`}
            >
              {msg.role === "assistant" && (
                <div className="w-8 h-8 rounded-full bg-indigo-100 dark:bg-indigo-900 flex items-center justify-center flex-shrink-0">
                  <Bot className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                </div>
              )}
              <div
                className={`max-w-[80%] rounded-xl px-4 py-2.5 text-sm ${
                  msg.role === "user"
                    ? "bg-indigo-600 text-white"
                    : "bg-muted"
                }`}
              >
                <p className="whitespace-pre-wrap">{msg.content}</p>
              </div>
              {msg.role === "user" && (
                <div className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center flex-shrink-0">
                  <User className="w-4 h-4" />
                </div>
              )}
            </div>
          ))}
          {loading && (
            <div className="flex gap-3">
              <div className="w-8 h-8 rounded-full bg-indigo-100 dark:bg-indigo-900 flex items-center justify-center flex-shrink-0">
                <Bot className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              </div>
              <div className="bg-muted rounded-xl px-4 py-2.5">
                <Loader2 className="w-4 h-4 animate-spin" />
              </div>
            </div>
          )}
        </div>
      </ScrollArea>

      {/* Input */}
      <form
        onSubmit={handleSubmit}
        className="border-t p-3 flex gap-2"
      >
        <Input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={disabled ? "Upload images first to start chatting..." : "Type your message..."}
          disabled={loading || disabled}
          className="flex-1"
        />
        <Button
          type="submit"
          size="icon"
          disabled={!input.trim() || loading || disabled}
          className="bg-indigo-600 hover:bg-indigo-700"
        >
          <Send className="w-4 h-4" />
        </Button>
      </form>
    </div>
  );
}
