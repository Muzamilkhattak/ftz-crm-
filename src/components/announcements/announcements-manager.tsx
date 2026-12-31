"use client";

import { useState } from "react";
import {
  FaBullhorn,
  FaCheck,
  FaPause,
  FaPenToSquare,
  FaPlay,
  FaPlus,
  FaTrash,
  FaXmark,
} from "react-icons/fa6";
import { cn } from "@/lib/utils";
import {
  DirectionFillButton,
  LetterRoll,
} from "@/components/ui/interactive-effects";

export interface AnnouncementItem {
  id: string;
  title: string;
  message: string;
  priority: "INFO" | "IMPORTANT" | "URGENT" | string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  createdBy: { name: string; image: string | null };
  _count: { dismissals: number };
}

const PRIORITY_BADGE: Record<string, string> = {
  URGENT: "bg-rose-100 text-rose-700",
  IMPORTANT: "bg-amber-100 text-amber-800",
  INFO: "bg-sky-100 text-sky-700",
};

export function AnnouncementsManager({
  initialItems,
}: {
  initialItems: AnnouncementItem[];
}) {
  const [items, setItems] = useState<AnnouncementItem[]>(initialItems);
  // Take over fresh server data after a live refresh.
  const [seenItems, setSeenItems] = useState(initialItems);
  if (seenItems !== initialItems) {
    setSeenItems(initialItems);
    setItems(initialItems);
  }
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [priority, setPriority] = useState<"INFO" | "IMPORTANT" | "URGENT">(
    "IMPORTANT",
  );
  const [isActive, setIsActive] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editMessage, setEditMessage] = useState("");
  const [editPriority, setEditPriority] = useState<
    "INFO" | "IMPORTANT" | "URGENT"
  >("IMPORTANT");

  const notifyPopup = () => {
    window.dispatchEvent(new CustomEvent("crm:announcement-updated"));
  };

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (!title.trim() || !message.trim()) {
      setError("Title aur message dono likhna zaroori hai.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/announcements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          message: message.trim(),
          priority,
          isActive,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Failed to create announcement");
        return;
      }
      setItems((prev) => [json.announcement, ...prev]);
      setTitle("");
      setMessage("");
      setPriority("IMPORTANT");
      setIsActive(true);
      setNotice(
        isActive
          ? "Announcement published! Ab har member ko login par popup show hoga."
          : "Announcement saved as paused.",
      );
      notifyPopup();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleTogglePause(item: AnnouncementItem) {
    setError(null);
    const res = await fetch(`/api/announcements/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !item.isActive }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error ?? "Failed to update status");
      return;
    }
    setItems((prev) =>
      prev.map((x) => (x.id === item.id ? json.announcement : x)),
    );
    notifyPopup();
  }

  function startEdit(item: AnnouncementItem) {
    setEditingId(item.id);
    setEditTitle(item.title);
    setEditMessage(item.message);
    setEditPriority(
      item.priority === "INFO" || item.priority === "URGENT"
        ? item.priority
        : "IMPORTANT",
    );
  }

  async function handleSaveEdit(id: string) {
    setError(null);
    const res = await fetch(`/api/announcements/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: editTitle.trim(),
        message: editMessage.trim(),
        priority: editPriority,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error ?? "Failed to save changes");
      return;
    }
    setItems((prev) => prev.map((x) => (x.id === id ? json.announcement : x)));
    setEditingId(null);
    setNotice("Announcement updated! Active hone par members ko dubara popup show hoga.");
    notifyPopup();
  }

  async function handleDelete(id: string) {
    if (!window.confirm("Is announcement ko permanently delete karna hai?")) {
      return;
    }
    setError(null);
    const res = await fetch(`/api/announcements/${id}`, { method: "DELETE" });
    if (!res.ok) {
      setError("Failed to delete announcement");
      return;
    }
    setItems((prev) => prev.filter((x) => x.id !== id));
    notifyPopup();
  }

  return (
    <div className="space-y-8 pb-10">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="fx-square-fill inline-flex rounded-xl bg-[var(--fx-accent-soft)] p-3 text-[var(--fx-accent)]">
            <FaBullhorn className="h-6 w-6" />
          </span>
          <div>
            <h1 className="text-[28px] font-bold tracking-tight text-slate-900">
              <LetterRoll text="CEO Announcements" />
            </h1>
            <p className="text-sm text-slate-500">
              Create important messages that pop up automatically whenever team
              members log in.
            </p>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
          {notice}
        </div>
      )}

      {/* Create Form */}
      <form
        onSubmit={handleCreate}
        className="fx-tracing-outline rounded-2xl border border-[var(--border)] bg-white p-6 shadow-sm"
      >
        <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-slate-900">
          <FaPlus className="h-4 w-4 text-[var(--fx-accent)]" />
          New Announcement / Important Message
        </h2>

        <div className="grid gap-4 md:grid-cols-3">
          <div className="md:col-span-2">
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Important: Office Timing Update / Monthly Target"
              required
              className="w-full rounded-xl border border-[var(--border)] bg-slate-50 px-4 py-2.5 text-sm focus:border-[var(--fx-accent)] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Priority
            </label>
            <select
              value={priority}
              onChange={(e) =>
                setPriority(e.target.value as "INFO" | "IMPORTANT" | "URGENT")
              }
              className="w-full rounded-xl border border-[var(--border)] bg-slate-50 px-4 py-2.5 text-sm focus:border-[var(--fx-accent)] focus:bg-white focus:outline-none"
            >
              <option value="IMPORTANT">Important</option>
              <option value="URGENT">Urgent (Red Popup)</option>
              <option value="INFO">Info</option>
            </select>
          </div>
        </div>

        <div className="mt-4">
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
            Message
          </label>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={4}
            required
            placeholder="Write the full announcement message members will see in the popup..."
            className="w-full rounded-xl border border-[var(--border)] bg-slate-50 px-4 py-3 text-sm focus:border-[var(--fx-accent)] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
          <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-[var(--fx-accent)]"
            />
            Publish immediately (show popup on member login)
          </label>

          <DirectionFillButton
            type="submit"
            className="inline-flex items-center gap-2 rounded-xl border-2 border-[var(--fx-accent)] bg-white px-5 py-2.5 text-sm font-bold text-[var(--fx-accent)] shadow-sm"
          >
            <FaBullhorn className="h-4 w-4" />
            <LetterRoll text={submitting ? "Publishing..." : "Publish Announcement"} />
          </DirectionFillButton>
        </div>
      </form>

      {/* Existing Announcements List */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-slate-900">
          All Announcements ({items.length})
        </h2>

        {items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
            No announcements posted yet. Use the form above to send an important
            message to all members.
          </div>
        ) : (
          items.map((item) => {
            const isEditing = editingId === item.id;

            return (
              <article
                key={item.id}
                className={cn(
                  "fx-tracing-outline rounded-2xl border bg-white p-5 shadow-sm transition",
                  item.isActive ? "border-blue-200" : "border-slate-200 opacity-85",
                )}
              >
                {isEditing ? (
                  <div className="space-y-3">
                    <div className="grid gap-3 md:grid-cols-3">
                      <input
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="md:col-span-2 rounded-xl border border-[var(--border)] px-3 py-2 text-sm font-semibold focus:border-[var(--fx-accent)] focus:outline-none"
                      />
                      <select
                        value={editPriority}
                        onChange={(e) =>
                          setEditPriority(
                            e.target.value as "INFO" | "IMPORTANT" | "URGENT",
                          )
                        }
                        className="rounded-xl border border-[var(--border)] px-3 py-2 text-sm focus:border-[var(--fx-accent)] focus:outline-none"
                      >
                        <option value="IMPORTANT">Important</option>
                        <option value="URGENT">Urgent</option>
                        <option value="INFO">Info</option>
                      </select>
                    </div>
                    <textarea
                      value={editMessage}
                      onChange={(e) => setEditMessage(e.target.value)}
                      rows={3}
                      className="w-full rounded-xl border border-[var(--border)] px-3 py-2 text-sm focus:border-[var(--fx-accent)] focus:outline-none"
                    />
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                      >
                        <FaXmark className="h-3 w-3" /> Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSaveEdit(item.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--fx-accent)] px-3.5 py-1.5 text-xs font-bold text-white hover:opacity-90"
                      >
                        <FaCheck className="h-3 w-3" /> Save Changes
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={cn(
                            "rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase",
                            item.isActive
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-slate-200 text-slate-600",
                          )}
                        >
                          {item.isActive ? "Active" : "Paused"}
                        </span>
                        <span
                          className={cn(
                            "rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase",
                            PRIORITY_BADGE[item.priority] ??
                              PRIORITY_BADGE.IMPORTANT,
                          )}
                        >
                          {item.priority}
                        </span>
                        <span className="text-xs text-slate-400">
                          {item._count.dismissals} acknowledged • Updated{" "}
                          {new Date(item.updatedAt).toLocaleString()}
                        </span>
                      </div>
                      <h3 className="text-lg font-bold text-slate-900">
                        {item.title}
                      </h3>
                      <p className="whitespace-pre-wrap text-sm text-slate-600">
                        {item.message}
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleTogglePause(item)}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition",
                          item.isActive
                            ? "border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100"
                            : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100",
                        )}
                      >
                        {item.isActive ? (
                          <>
                            <FaPause className="h-3 w-3" /> Pause
                          </>
                        ) : (
                          <>
                            <FaPlay className="h-3 w-3" /> Resume
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => startEdit(item)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                      >
                        <FaPenToSquare className="h-3 w-3" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(item.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
                      >
                        <FaTrash className="h-3 w-3" /> Delete
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })
        )}
      </section>
    </div>
  );
}
