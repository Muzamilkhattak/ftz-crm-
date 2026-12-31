"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import {
  FaCommentDots,
  FaExpand,
  FaPaperclip,
  FaPaperPlane,
  FaRobot,
  FaXmark,
} from "react-icons/fa6";
import { MarkdownMessage } from "./markdown-message";

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  files?: string[];
};

const QUICK_PROMPTS = [
  "Monthly report doc",
  "Best performer?",
  "Give recommendations",
  "Task report",
];

const ACCEPTED_FILES =
  ".pdf,.png,.jpg,.jpeg,.webp,.mp4,.webm,.mov,.zip,.txt,.csv,.docx,.xlsx";

export function CrmChatbot() {
  const nextIdRef = useRef(1);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      text: [
        "## FTZ CRM AI Assistant",
        "I can execute real CRM actions and answer questions with clean visual reports:",
        "- **Add/assign tasks** (English or Roman Urdu)",
        "- **Send messages** to team members",
        "- **Create proposals** & **monthly report docs**",
        "- **Best performer**, **task reports** & **recommendations**",
        "- **Attach files** (PDF, images, videos, CSV/TXT)",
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

  async function sendMessage(text: string, overrideFiles?: File[]) {
    const attached = overrideFiles ?? files;
    const trimmed = text.trim();
    if ((!trimmed && attached.length === 0) || streaming) return;

    const seq = nextIdRef.current++;
    const userMsg: ChatMessage = {
      id: `u-${seq}`,
      role: "user",
      text: trimmed || "Please review the attached file(s).",
      files: attached.map((f) => f.name),
    };
    const botId = `a-${seq}`;

    setMessages((prev) => [
      ...prev,
      userMsg,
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

      if (!res.body) {
        throw new Error("No stream");
      }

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
                    : "Could not reach assistant right now.",
              }
            : m,
        ),
      );
    } finally {
      setStreaming(false);
    }
  }

  return (
    <div className="fixed bottom-20 right-3 z-50 md:bottom-5 md:right-5">
      {open ? (
        <div className="flex h-[min(540px,calc(100dvh-8.5rem))] w-[410px] max-w-[calc(100vw-1.5rem)] flex-col overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-xl">
          <div className="flex h-12 items-center justify-between border-b border-[var(--border)] bg-[var(--primary)] px-3.5 text-[var(--primary-foreground)]">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <FaRobot className="h-4 w-4" />
              <span>FTZ CRM AI Assistant</span>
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

          <div className="flex-1 space-y-3 overflow-y-auto bg-[var(--background)] p-3 text-xs">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${
                  m.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                <div
                  className={`max-w-[92%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed shadow-sm ${
                    m.role === "user"
                      ? "whitespace-pre-line bg-[var(--primary)] text-[var(--primary-foreground)]"
                      : "border border-slate-200 bg-white text-slate-800"
                  }`}
                >
                  {m.files && m.files.length > 0 && (
                    <div className="mb-1.5 flex flex-wrap gap-1">
                      {m.files.map((name, i) => (
                        <span
                          key={`${m.id}-f-${i}`}
                          className="inline-flex items-center gap-1 rounded bg-white/20 px-1.5 py-0.5 text-[10px] font-medium"
                        >
                          <FaPaperclip className="h-2.5 w-2.5" />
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

          <div className="flex flex-wrap gap-1.5 border-t border-[var(--border)] bg-[var(--surface)] px-3 py-2">
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={streaming}
                onClick={() => sendMessage(q, [])}
                className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-blue-400 hover:bg-blue-50 hover:text-blue-700"
              >
                {q}
              </button>
            ))}
          </div>

          {files.length > 0 && (
            <div className="flex flex-wrap gap-1 border-t border-[var(--border)] bg-blue-50/60 px-2.5 py-1.5">
              {files.map((f, i) => (
                <span
                  key={`${f.name}-${i}`}
                  className="inline-flex max-w-[170px] items-center gap-1 rounded-md border border-blue-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-blue-800"
                >
                  <span className="truncate">{f.name}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${f.name}`}
                    onClick={() => removeFile(i)}
                    className="text-slate-400 hover:text-red-600"
                  >
                    <FaXmark className="h-2.5 w-2.5" />
                  </button>
                </span>
              ))}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage(input);
            }}
            className="flex items-center gap-1.5 border-t border-[var(--border)] bg-[var(--surface)] p-2.5"
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept={ACCEPTED_FILES}
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              disabled={streaming || files.length >= 5}
              onClick={() => fileInputRef.current?.click()}
              title="Attach files (max 5, up to 50 MB each)"
              aria-label="Attach files"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--input)] bg-[var(--surface-muted)] text-slate-600 hover:border-[var(--primary)] hover:text-[var(--primary)] disabled:opacity-40"
            >
              <FaPaperclip className="h-3.5 w-3.5" />
            </button>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask AI to run any task, report, or DM..."
              className="h-9 flex-1 rounded-lg border border-[var(--input)] bg-[var(--surface)] px-2.5 text-xs"
            />
            <button
              type="submit"
              disabled={streaming || (!input.trim() && files.length === 0)}
              aria-label="Send message"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] disabled:opacity-50"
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
          <span>FTZ CRM AI Assistant</span>
        </button>
      )}
    </div>
  );
}
