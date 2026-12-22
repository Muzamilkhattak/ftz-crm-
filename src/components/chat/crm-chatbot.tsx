"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import {
  FaCommentDots,
  FaExpand,
  FaPaperPlane,
  FaRobot,
  FaXmark,
} from "react-icons/fa6";

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
};

const QUICK_PROMPTS = [
  "What tasks are due?",
  "Any locked tasks?",
  "Unread notifications?",
];

export function CrmChatbot() {
  const nextIdRef = useRef(1);
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      text: "Hi! I'm your AI assistant powered by DeepSeek. Ask me about your tasks, deadlines, clients, projects, or anything else in your CRM.",
    },
  ]);

  async function sendMessage(text: string) {
    const trimmed = text.trim();
    if (!trimmed || streaming) return;

    const seq = nextIdRef.current++;
    const userMsg: ChatMessage = {
      id: `u-${seq}`,
      role: "user",
      text: trimmed,
    };
    const botId = `a-${seq}`;

    setMessages((prev) => [
      ...prev,
      userMsg,
      { id: botId, role: "assistant", text: "" },
    ]);
    setInput("");
    setStreaming(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: trimmed }),
      });

      if (!res.body) {
        throw new Error("No stream");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        setMessages((prev) =>
          prev.map((m) =>
            m.id === botId ? { ...m, text: m.text + chunk } : m,
          ),
        );
      }
    } catch {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === botId
            ? { ...m, text: "Could not reach assistant right now." }
            : m,
        ),
      );
    } finally {
      setStreaming(false);
    }
  }

  return (
    <div className="fixed bottom-16 right-4 z-50 md:bottom-5 md:right-5">
      {open ? (
        <div className="flex h-[420px] w-[340px] flex-col overflow-hidden rounded-[8px] border border-[var(--border)] bg-[var(--surface)] shadow-md">
          <div className="flex h-12 items-center justify-between border-b border-[var(--border)] bg-[var(--primary)] px-3.5 text-[var(--primary-foreground)]">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <FaRobot className="h-4 w-4" />
              <span>FTZ CRM Assistant</span>
            </div>
            <div className="flex items-center gap-1">
              <Link
                href="/assistant"
                aria-label="Open full assistant"
                className="inline-flex h-7 w-7 items-center justify-center rounded-[6px] hover:bg-white/15"
              >
                <FaExpand className="h-3.5 w-3.5" />
              </Link>
              <button
                type="button"
                aria-label="Close assistant"
                onClick={() => setOpen(false)}
                className="inline-flex h-7 w-7 items-center justify-center rounded-[6px] hover:bg-white/15"
              >
                <FaXmark className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto bg-[var(--background)] p-3 text-sm">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${
                  m.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                <div
                  className={`max-w-[85%] whitespace-pre-line rounded-[8px] px-3 py-2 text-xs leading-relaxed ${
                    m.role === "user"
                      ? "bg-[var(--primary)] text-[var(--primary-foreground)]"
                      : "border border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)]"
                  }`}
                >
                  {m.text || "..."}
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5 border-t border-[var(--border)] bg-[var(--surface)] px-3 py-2">
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={streaming}
                onClick={() => sendMessage(q)}
                className="rounded-[6px] border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-1 text-[11px] font-medium hover:border-[var(--primary)]"
              >
                {q}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage(input);
            }}
            className="flex items-center gap-2 border-t border-[var(--border)] bg-[var(--surface)] p-2.5"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask CRM assistant..."
              className="h-9 flex-1 rounded-[6px] border border-[var(--input)] bg-[var(--surface)] px-2.5 text-xs"
            />
            <button
              type="submit"
              disabled={streaming || !input.trim()}
              aria-label="Send message"
              className="inline-flex h-9 w-9 items-center justify-center rounded-[6px] bg-[var(--primary)] text-[var(--primary-foreground)] disabled:opacity-50"
            >
              <FaPaperPlane className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open CRM assistant"
          className="inline-flex h-11 items-center gap-2 rounded-full bg-[var(--primary)] px-4 text-sm font-medium text-[var(--primary-foreground)] shadow-sm transition-transform hover:-translate-y-0.5 hover:bg-[var(--primary-hover)]"
        >
          <FaCommentDots className="h-4 w-4" />
          <span>CRM Assistant</span>
        </button>
      )}
    </div>
  );
}
