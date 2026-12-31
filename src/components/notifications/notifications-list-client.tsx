"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FaBell, FaCheckDouble } from "react-icons/fa6";

export type NotificationListItem = {
  id: string;
  title: string;
  type: string;
  link: string;
  readAt: string | null;
  createdAt: string;
};

export function NotificationsListClient({
  initialItems,
}: {
  initialItems: NotificationListItem[];
}) {
  const router = useRouter();
  const [items, setItems] = useState<NotificationListItem[]>(initialItems);
  // Take over fresh server data after a live refresh.
  const [seenItems, setSeenItems] = useState(initialItems);
  if (seenItems !== initialItems) {
    setSeenItems(initialItems);
    setItems(initialItems);
  }
  const [markingAll, setMarkingAll] = useState(false);

  const unreadCount = items.filter((n) => !n.readAt).length;

  async function handleOpen(item: NotificationListItem) {
    if (!item.readAt) {
      const nowIso = new Date().toISOString();
      setItems((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, readAt: nowIso } : n)),
      );
      try {
        await fetch(`/api/notifications/${item.id}/read`, { method: "POST" });
      } catch {
        // Ignore network error during navigation
      }
    }
    router.push(item.link || "/dashboard");
    router.refresh();
  }

  async function handleMarkAllRead() {
    setMarkingAll(true);
    const nowIso = new Date().toISOString();
    setItems((prev) => prev.map((n) => ({ ...n, readAt: n.readAt ?? nowIso })));
    try {
      await fetch("/api/notifications/read-all", { method: "POST" });
      router.refresh();
    } finally {
      setMarkingAll(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
            <FaBell className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Notifications</h1>
            <p className="text-xs text-slate-500">
              {unreadCount > 0
                ? `${unreadCount} unread notification${unreadCount === 1 ? "" : "s"}`
                : "All caught up"}
            </p>
          </div>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            disabled={markingAll}
            onClick={handleMarkAllRead}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3.5 text-xs font-bold text-blue-700 hover:bg-blue-100 disabled:opacity-50"
          >
            <FaCheckDouble className="h-3.5 w-3.5" />
            Mark all as read
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <p className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          No notifications yet.
        </p>
      ) : (
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {items.map((n) => {
            const isUnread = !n.readAt;
            return (
              <li key={n.id}>
                <button
                  type="button"
                  onClick={() => handleOpen(n)}
                  className={`flex w-full items-center justify-between gap-4 p-4 text-left text-sm transition-colors hover:bg-slate-50 ${
                    isUnread ? "bg-blue-50/70" : "bg-white"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                        isUnread ? "bg-blue-600" : "bg-transparent"
                      }`}
                    />
                    <div className="min-w-0">
                      <div
                        className={`truncate ${
                          isUnread
                            ? "font-bold text-slate-900"
                            : "font-medium text-slate-600"
                        }`}
                      >
                        {n.title}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-400">
                        {n.type.replaceAll("_", " ")}
                      </div>
                    </div>
                  </div>
                  <span className="shrink-0 text-xs tabular-nums text-slate-500">
                    {n.createdAt.slice(0, 16).replace("T", " ")}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
