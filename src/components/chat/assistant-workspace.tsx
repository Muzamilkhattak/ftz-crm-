"use client";

import { useRef, useState } from "react";
import { FaPaperPlane, FaRobot, FaRotateLeft, FaUser } from "react-icons/fa6";
import { Button } from "@/components/ui/button";

type Message = {
  id: string;
  role: "user" | "assistant";
  text: string;
};

const SUGGESTIONS = [
  "Show all clients",
  "Tasks due today",
  "Any locked tasks?",
  "Pending approvals",
  "Active projects & members",
  "Team departments & members",
  "Recent proposals",
  "On-time performance report",
  "Upcoming meetings",
  "Visible notes",
  "Uploaded documents",
  "Unread notifications",
];

export function AssistantWorkspace({ userName }: { userName: string }) {
  const seqRef = useRef(1);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "init",
      role: "assistant",
      text: `Hi ${userName}! I am your FTZ CRM AI Assistant powered by DeepSeek AI. I can answer questions in real-time about your clients, tasks, projects, proposals, team, meetings, documents, and performance reports. Ask me anything!`,
    },
  ]);

  async function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed || streaming) return;

    const seq = seqRef.current++;
    const userId = `u-${seq}`;
    const botId = `a-${seq}`;

    setMessages((prev) => [
      ...prev,
      { id: userId, role: "user", text: trimmed },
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

      if (!res.body) throw new Error("No stream");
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
            ? { ...m, text: "Could not reach CRM Assistant." }
            : m,
        ),
      );
    } finally {
      setStreaming(false);
    }
  }

  return (
    <div className="flex h-[calc(100vh-8.5rem)] flex-col rounded-[8px] border border-[var(--border)] bg-[var(--surface)]">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-3">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] bg-[var(--primary)] text-[var(--primary-foreground)]">
            <FaRobot className="h-4 w-4" />
          </span>
          <div>
            <h1 className="text-[16px] font-semibold">FTZ CRM AI Assistant</h1>
            <p className="text-xs text-[var(--muted-foreground)]">
              Powered by DeepSeek AI · Real-time responses · Role-scoped access
            </p>
          </div>
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => setMessages((prev) => prev.slice(0, 1))}
        >
          <FaRotateLeft className="mr-1.5 h-3.5 w-3.5" />
          Clear
        </Button>
      </div>

      {/* Messages */}
      <div className="flex-1 space-y-4 overflow-y-auto bg-[var(--background)] p-5">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex items-start gap-3 ${
              m.role === "user" ? "flex-row-reverse" : ""
            }`}
          >
            <span
              className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] ${
                m.role === "user"
                  ? "bg-[var(--foreground)] text-white"
                  : "bg-[var(--primary)] text-[var(--primary-foreground)]"
              }`}
            >
              {m.role === "user" ? (
                <FaUser className="h-4 w-4" />
              ) : (
                <FaRobot className="h-4 w-4" />
              )}
            </span>
            <div
              className={`max-w-[78%] whitespace-pre-line rounded-[8px] px-4 py-3 text-sm leading-relaxed ${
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

      {/* Prompt Suggestions */}
      <div className="flex flex-wrap gap-1.5 border-t border-[var(--border)] bg-[var(--surface)] px-4 py-2.5">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            type="button"
            disabled={streaming}
            onClick={() => send(s)}
            className="rounded-[6px] border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-1 text-xs font-medium transition-colors hover:border-[var(--primary)]"
          >
            {s}
          </button>
        ))}
      </div>

      {/* Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send(input);
        }}
        className="flex items-center gap-2 border-t border-[var(--border)] bg-[var(--surface)] p-3"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask anything about clients, tasks, projects, proposals, team, or reports..."
          className="h-10 flex-1 rounded-[6px] border border-[var(--input)] bg-[var(--surface)] px-3 text-sm"
        />
        <Button type="submit" disabled={streaming || !input.trim()}>
          <FaPaperPlane className="mr-1.5 h-4 w-4" />
          Send
        </Button>
      </form>
    </div>
  );
}
