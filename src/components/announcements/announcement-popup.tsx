"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { playAnnouncementSound } from "@/lib/notification-sound";
import {
  FaBullhorn,
  FaCircleCheck,
  FaCircleInfo,
  FaTriangleExclamation,
  FaXmark,
} from "react-icons/fa6";
import { cn } from "@/lib/utils";
import {
  DirectionFillButton,
  LetterRoll,
} from "@/components/ui/interactive-effects";

interface ActiveAnnouncement {
  id: string;
  title: string;
  message: string;
  priority: "INFO" | "IMPORTANT" | "URGENT" | string;
  createdAt: string;
  updatedAt: string;
  createdBy: {
    name: string;
    image: string | null;
    role: string;
  };
}

const PRIORITY_UI = {
  URGENT: {
    badge: "bg-rose-100 text-rose-700 border-rose-200",
    headerBg: "from-rose-600 to-red-700",
    icon: FaTriangleExclamation,
    label: "Urgent Notice",
  },
  IMPORTANT: {
    badge: "bg-amber-100 text-amber-800 border-amber-200",
    headerBg: "from-blue-600 to-indigo-700",
    icon: FaBullhorn,
    label: "CEO Announcement",
  },
  INFO: {
    badge: "bg-sky-100 text-sky-700 border-sky-200",
    headerBg: "from-sky-600 to-blue-700",
    icon: FaCircleInfo,
    label: "Announcement",
  },
} as const;

export function AnnouncementPopup() {
  const [queue, setQueue] = useState<ActiveAnnouncement[]>([]);
  const [dismissing, setDismissing] = useState(false);
  const lastSoundIdRef = useRef<string | null>(null);

  const loadActive = useCallback(async () => {
    try {
      const res = await fetch("/api/announcements?active=1", {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        announcements?: ActiveAnnouncement[];
      };
      if (Array.isArray(data.announcements)) {
        setQueue(data.announcements);
      }
    } catch {
      // ignore network blips
    }
  }, []);

  useEffect(() => {
    void loadActive();

    const onUpdate = () => {
      void loadActive();
    };
    window.addEventListener("crm:announcement-updated", onUpdate);
    window.addEventListener("crm:data-updated", onUpdate);
    return () => {
      window.removeEventListener("crm:announcement-updated", onUpdate);
      window.removeEventListener("crm:data-updated", onUpdate);
    };
  }, [loadActive]);

  const current = queue[0];

  useEffect(() => {
    if (current && current.id !== lastSoundIdRef.current) {
      lastSoundIdRef.current = current.id;
      playAnnouncementSound();
    }
  }, [current]);

  if (!current) return null;

  const ui =
    PRIORITY_UI[current.priority as keyof typeof PRIORITY_UI] ??
    PRIORITY_UI.IMPORTANT;
  const Icon = ui.icon;

  async function handleDismiss() {
    if (!current || dismissing) return;
    setDismissing(true);
    try {
      await fetch(`/api/announcements/${current.id}/dismiss`, {
        method: "POST",
      });
    } finally {
      setQueue((prev) => prev.filter((item) => item.id !== current.id));
      setDismissing(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="announcement-popup-title"
    >
      <div className="animate-fade-slide-up w-full max-w-lg overflow-hidden rounded-2xl border border-white/20 bg-white shadow-2xl">
        {/* Colored Header */}
        <div
          className={cn(
            "relative flex items-start justify-between gap-4 bg-gradient-to-r px-6 py-5 text-white",
            ui.headerBg,
          )}
        >
          <div className="flex items-start gap-3.5">
            <span className="mt-0.5 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/20 backdrop-blur-sm">
              <Icon className="h-5 w-5" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider">
                  {ui.label}
                </span>
                {queue.length > 1 && (
                  <span className="rounded-full bg-black/25 px-2 py-0.5 text-[11px] font-semibold">
                    1 of {queue.length}
                  </span>
                )}
              </div>
              <h2
                id="announcement-popup-title"
                className="mt-1.5 text-xl font-bold leading-snug"
              >
                {current.title}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleDismiss()}
            aria-label="Close announcement"
            className="rounded-lg p-1.5 text-white/80 transition hover:bg-white/20 hover:text-white"
          >
            <FaXmark className="h-4 w-4" />
          </button>
        </div>

        {/* Message Body */}
        <div className="px-6 py-5">
          <div className="whitespace-pre-wrap rounded-xl border border-slate-100 bg-slate-50 p-4 text-[15px] leading-relaxed text-slate-800">
            {current.message}
          </div>

          <div className="mt-4 flex items-center justify-between gap-3 text-xs text-slate-500">
            <div className="flex items-center gap-2">
              {current.createdBy.image ? (
                <img
                  src={current.createdBy.image}
                  alt={current.createdBy.name}
                  className="h-6 w-6 rounded-full object-cover"
                />
              ) : (
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-100 text-[11px] font-bold text-blue-700">
                  {current.createdBy.name.charAt(0).toUpperCase()}
                </span>
              )}
              <span>
                Posted by{" "}
                <strong className="text-slate-700">
                  {current.createdBy.name}
                </strong>{" "}
                • {new Date(current.updatedAt).toLocaleString()}
              </span>
            </div>
          </div>

          <div className="mt-5 flex items-center justify-end gap-3">
            <DirectionFillButton
              onClick={() => void handleDismiss()}
              className="inline-flex items-center gap-2 rounded-xl border-2 border-[var(--fx-accent)] bg-white px-5 py-2.5 text-sm font-bold text-[var(--fx-accent)] shadow-sm"
            >
              <FaCircleCheck className="h-4 w-4" />
              <LetterRoll
                text={queue.length > 1 ? "Got it, Next" : "Got it"}
              />
            </DirectionFillButton>
          </div>
        </div>
      </div>
    </div>
  );
}
