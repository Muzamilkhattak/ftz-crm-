"use client";

import { useRef, useState } from "react";
import {
  FaPaperclip,
  FaPaperPlane,
  FaRobot,
  FaRotateLeft,
  FaUser,
  FaXmark,
} from "react-icons/fa6";
import { Button } from "@/components/ui/button";
import { MarkdownMessage } from "./markdown-message";

type Message = {
  id: string;
  role: "user" | "assistant";
  text: string;
  files?: string[];
};

const SUGGESTIONS = [
  "Generate monthly report doc",
  "Who is the best performer this month?",
  "Give me AI recommendations",
  "Show task report",
  "Kal sham 5 baje Ali ko Reel task add kro",
  "Create proposal for client",
  "Send message to team member",
  "Show all clients",
  "Upcoming meetings",
];

const ACCEPTED_FILES =
  ".pdf,.png,.jpg,.jpeg,.webp,.mp4,.webm,.mov,.zip,.txt,.csv,.docx,.xlsx";

export function AssistantWorkspace({ userName }: { userName: string }) {
  const seqRef = useRef(1);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [input, setInput] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "init",
      role: "assistant",
      text: [
        `## Welcome back, ${userName}!`,
        `I am your **FTZ CRM AI Assistant**. Every response is formatted cleanly with tables, KPIs, and direct action links. Here is what I can perform:`,
        `| Capability | Example Command |`,
        `| --- | --- |`,
        `| **Create & Assign Task** | *"Kal sham 5 baje Ali ko Acme ka Instagram Reel task add kro"* |`,
        `| **Send Direct Message** | *"Send message to Sara: Please send the banner draft by 4pm"* |`,
        `| **Create Proposal + Doc** | *"Create proposal for Acme: 12 Posts & 8 Reels for 80000 PKR"* |`,
        `| **Monthly Report Doc** | *"Generate monthly report doc"* (printable to PDF) |`,
        `| **Best Performer** | *"Who is the best performer this month?"* |`,
        `| **Recommendations** | *"Give me AI recommendations to clear bottlenecks"* |`,
        `| **File Attachments** | Click 📎 to upload briefs, PDFs, images, videos, or CSV/TXT |`,
      ].join("\n"),
    },
  ]);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files ?? []);
    if (picked.length > 0) {
      setFiles((prev) => [...prev, ...picked].slice(0, 5));
    }
    e.target.value = "";
  }

  function removeFile(index: number) {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  }

  async function send(text: string, overrideFiles?: File[]) {
    const attached = overrideFiles ?? files;
    const trimmed = text.trim();
    if ((!trimmed && attached.length === 0) || streaming) return;

    const seq = seqRef.current++;
    const userId = `u-${seq}`;
    const botId = `a-${seq}`;

    setMessages((prev) => [
      ...prev,
      {
        id: userId,
        role: "user",
        text: trimmed || "Please review the attached file(s).",
        files: attached.map((f) => f.name),
      },
      { id: botId, role: "assistant", text: "" },
    ]);
    setInput("");
    if (!overrideFiles) setFiles([]);
    setStreaming(true);

    try {
      let res: Response;
      if (attached.length > 0) {
        const formData = new FormData();
        formData.append("message", trimmed);
        for (const f of attached) {
          formData.append("files", f);
        }
        res = await fetch("/api/chat", {
          method: "POST",
          body: formData,
        });
      } else {
        res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: trimmed }),
        });
      }

      if (!res.ok) {
        const errData = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(errData?.error || "Request failed");
      }

      if (!res.body) throw new Error("No stream");
      if (res.headers.get("X-CRM-Action")) {
        window.dispatchEvent(new Event("crm:data-updated"));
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
    } catch (err) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === botId
            ? {
                ...m,
                text:
                  err instanceof Error
                    ? err.message
                    : "Could not reach CRM Assistant.",
              }
            : m,
        ),
      );
    } finally {
      setStreaming(false);
    }
  }

  return (
    <div className="flex h-[calc(100vh-8.5rem)] flex-col rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-sm">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-3">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] shadow-sm">
            <FaRobot className="h-4 w-4" />
          </span>
          <div>
            <h1 className="text-[16px] font-bold">FTZ CRM AI Assistant</h1>
            <p className="text-xs text-[var(--muted-foreground)]">
              Tasks · Direct Messages · Proposals · Monthly Report Docs · Best Performer · AI Recommendations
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
              className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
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
              className={`max-w-[82%] rounded-xl px-4 py-3 text-sm leading-relaxed shadow-sm ${
                m.role === "user"
                  ? "whitespace-pre-line bg-[var(--primary)] text-[var(--primary-foreground)]"
                  : "border border-slate-200 bg-white text-slate-800"
              }`}
            >
              {m.files && m.files.length > 0 && (
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {m.files.map((name, i) => (
                    <span
                      key={`${m.id}-f-${i}`}
                      className="inline-flex items-center gap-1 rounded-md bg-white/20 px-2 py-0.5 text-[11px] font-medium"
                    >
                      <FaPaperclip className="h-3 w-3" />
                      {name}
                    </span>
                  ))}
                </div>
              )}
              {m.role === "assistant" ? (
                <MarkdownMessage text={m.text} />
              ) : (
                m.text
              )}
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
            onClick={() => send(s, [])}
            className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700 transition-colors hover:border-blue-400 hover:bg-blue-50 hover:text-blue-700"
          >
            {s}
          </button>
        ))}
      </div>

      {/* Pending Attachments */}
      {files.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--border)] bg-blue-50/60 px-4 py-2">
          {files.map((f, i) => (
            <span
              key={`${f.name}-${i}`}
              className="inline-flex max-w-[220px] items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-2.5 py-1 text-xs font-semibold text-blue-800"
            >
              <FaPaperclip className="h-3 w-3 shrink-0" />
              <span className="truncate">{f.name}</span>
              <button
                type="button"
                aria-label={`Remove ${f.name}`}
                onClick={() => removeFile(i)}
                className="text-slate-400 hover:text-red-600"
              >
                <FaXmark className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send(input);
        }}
        className="flex items-center gap-2 border-t border-[var(--border)] bg-[var(--surface)] p-3"
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept={ACCEPTED_FILES}
          onChange={handleFileChange}
          className="hidden"
        />
        <Button
          type="button"
          variant="outline"
          disabled={streaming || files.length >= 5}
          onClick={() => fileInputRef.current?.click()}
          title="Attach files (max 5, up to 50 MB each)"
          aria-label="Attach files"
          className="h-10 shrink-0 px-3"
        >
          <FaPaperclip className="h-4 w-4" />
        </Button>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask AI to create tasks, send messages, build proposals, generate monthly reports, or pick best performer..."
          className="h-10 flex-1 rounded-lg border border-[var(--input)] bg-[var(--surface)] px-3 text-sm"
        />
        <Button
          type="submit"
          disabled={streaming || (!input.trim() && files.length === 0)}
        >
          <FaPaperPlane className="mr-1.5 h-4 w-4" />
          Send
        </Button>
      </form>
    </div>
  );
}
