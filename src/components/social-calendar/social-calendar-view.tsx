"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  FaBuilding,
  FaCalendarDays,
  FaCheck,
  FaChevronLeft,
  FaChevronRight,
  FaClock,
  FaFilm,
  FaFilter,
  FaImage,
  FaList,
  FaPlus,
  FaScissors,
  FaShareNodes,
  FaUser,
  FaVideo,
} from "react-icons/fa6";
import { getMonthCalendarDays } from "@/lib/task-views";

export type SocialTaskItem = {
  id: string;
  title: string;
  type: string;
  status: string;
  platform: string | null;
  caption: string | null;
  postApprovalStatus: string;
  mediaUrl: string | null;
  mediaMime: string | null;
  dueAt: string;
  clientId: string | null;
  clientName: string | null;
  assigneeName: string | null;
};

type ClientOption = { id: string; company: string };
type UserOption = { id: string; name: string; jobTitle: string | null };

const PLATFORMS = [
  "Instagram",
  "Facebook",
  "TikTok",
  "LinkedIn",
  "YouTube",
  "X",
];

const APPROVAL_BADGE: Record<string, string> = {
  DRAFT: "bg-slate-100 text-slate-700 border-slate-200",
  PENDING_APPROVAL: "bg-amber-50 text-amber-700 border-amber-200",
  APPROVED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  CHANGES_REQUESTED: "bg-orange-50 text-orange-700 border-orange-200",
  PUBLISHED: "bg-blue-50 text-blue-700 border-blue-200",
};

const TYPE_STYLES: Record<
  string,
  {
    label: string;
    badge: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  POST: {
    label: "Post",
    badge: "bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100",
    icon: FaImage,
  },
  REEL: {
    label: "Reel",
    badge: "bg-purple-50 text-purple-700 border-purple-200 hover:bg-purple-100",
    icon: FaFilm,
  },
  EDIT: {
    label: "Edit",
    badge: "bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100",
    icon: FaScissors,
  },
  SHOOT: {
    label: "Shoot",
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100",
    icon: FaVideo,
  },
};

export function SocialCalendarView({
  tasks,
  clients,
  users,
  currentUserId,
  canApprove,
  scheduleAction,
  updateApprovalAction,
}: {
  tasks: SocialTaskItem[];
  clients: ClientOption[];
  users: UserOption[];
  currentUserId: string;
  canApprove: boolean;
  scheduleAction: (formData: FormData) => Promise<void>;
  updateApprovalAction: (formData: FormData) => Promise<void>;
}) {
  const today = useMemo(() => new Date(), []);
  const [year, setYear] = useState(today.getUTCFullYear());
  const [month, setMonth] = useState(today.getUTCMonth());
  const [viewMode, setViewMode] = useState<"calendar" | "planner">("calendar");
  const [typeFilter, setTypeFilter] = useState<string>("ALL");
  const [platformFilter, setPlatformFilter] = useState<string>("ALL");
  const [clientFilter, setClientFilter] = useState<string>("ALL");
  const [dueAtValue, setDueAtValue] = useState<string>("");

  const days = useMemo(() => getMonthCalendarDays(year, month), [year, month]);
  const todayIso = today.toISOString().slice(0, 10);

  const monthLabel = useMemo(
    () =>
      new Date(Date.UTC(year, month, 1)).toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }),
    [year, month],
  );

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (typeFilter !== "ALL" && t.type !== typeFilter) return false;
      if (platformFilter !== "ALL" && t.platform !== platformFilter) return false;
      if (clientFilter !== "ALL" && t.clientId !== clientFilter) return false;
      return true;
    });
  }, [tasks, typeFilter, platformFilter, clientFilter]);

  const counts = useMemo(
    () => ({
      total: filteredTasks.length,
      POST: filteredTasks.filter((t) => t.type === "POST").length,
      REEL: filteredTasks.filter((t) => t.type === "REEL").length,
      PENDING: filteredTasks.filter(
        (t) => t.postApprovalStatus === "PENDING_APPROVAL",
      ).length,
      APPROVED: filteredTasks.filter(
        (t) =>
          t.postApprovalStatus === "APPROVED" ||
          t.postApprovalStatus === "PUBLISHED",
      ).length,
    }),
    [filteredTasks],
  );

  function prefillDay(isoDay: string) {
    setDueAtValue(`${isoDay}T10:00`);
    document
      .getElementById("add-social")
      ?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-3 text-3xl font-bold text-slate-900 dark:text-white">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-white shadow-md">
              <FaCalendarDays className="h-5 w-5" />
            </span>
            Social Media Calendar
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            Plan posts with platform, caption, media, schedule &amp; approval status
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-center shadow-sm">
            <div className="text-[11px] font-semibold uppercase text-slate-500">
              Total
            </div>
            <div className="text-lg font-bold tabular-nums">{counts.total}</div>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-center shadow-sm">
            <div className="text-[11px] font-semibold uppercase text-amber-700">
              Pending
            </div>
            <div className="text-lg font-bold tabular-nums text-amber-700">
              {counts.PENDING}
            </div>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-center shadow-sm">
            <div className="text-[11px] font-semibold uppercase text-emerald-700">
              Approved
            </div>
            <div className="text-lg font-bold tabular-nums text-emerald-700">
              {counts.APPROVED}
            </div>
          </div>
          <Link
            href="/smm"
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 text-xs font-bold text-blue-700 hover:bg-blue-100"
          >
            <FaShareNodes className="h-3.5 w-3.5" />
            SMM Dashboard
          </Link>
        </div>
      </div>

      {/* Full Post Planner Form */}
      <form
        id="add-social"
        action={scheduleAction}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-100 text-blue-600">
            <FaPlus className="h-4 w-4" />
          </span>
          <h2 className="text-lg font-bold text-slate-900">
            Plan &amp; Schedule Post
          </h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Post / Reel Title *
            </label>
            <input
              name="title"
              required
              placeholder="e.g. Eid Campaign Launch Reel"
              className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Content Type
            </label>
            <select
              name="type"
              defaultValue="POST"
              className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
            >
              <option value="POST">Post</option>
              <option value="REEL">Reel</option>
              <option value="EDIT">Edit</option>
              <option value="SHOOT">Shoot</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Platform
            </label>
            <select
              name="platform"
              defaultValue="Instagram"
              className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
            >
              {PLATFORMS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-slate-600">
              <FaBuilding className="h-3 w-3 text-slate-400" />
              Client
            </label>
            <select
              name="clientId"
              defaultValue=""
              className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
            >
              <option value="">General / Internal</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.company}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-slate-600">
              <FaUser className="h-3 w-3 text-slate-400" />
              Assignee
            </label>
            <select
              name="assigneeId"
              defaultValue={currentUserId}
              className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
            >
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} {u.jobTitle ? `(${u.jobTitle})` : ""}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-slate-600">
              <FaClock className="h-3 w-3 text-slate-400" />
              Schedule Date &amp; Time *
            </label>
            <input
              name="dueAt"
              type="datetime-local"
              required
              value={dueAtValue}
              onChange={(e) => setDueAtValue(e.target.value)}
              className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Approval Status
            </label>
            <select
              name="postApprovalStatus"
              defaultValue="DRAFT"
              className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
            >
              <option value="DRAFT">Draft</option>
              <option value="PENDING_APPROVAL">Pending Approval</option>
              {canApprove && <option value="APPROVED">Approved</option>}
              {canApprove && <option value="PUBLISHED">Published</option>}
            </select>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Caption / Copy
            </label>
            <textarea
              name="caption"
              rows={2}
              placeholder="Write post caption, hashtags, and CTA..."
              className="w-full rounded-xl border border-slate-200 p-3 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Upload Media (Image / Video)
            </label>
            <input
              name="mediaFile"
              type="file"
              accept="image/png,image/jpeg,image/webp,video/mp4"
              className="h-10 w-full rounded-xl border border-slate-200 bg-white px-2 text-xs file:mr-2 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-1 file:text-xs file:font-semibold file:text-blue-700"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-bold text-white shadow-md hover:bg-blue-700"
          >
            <FaPlus className="h-3.5 w-3.5" />
            Schedule Post
          </button>
        </div>
      </form>

      {/* Controls & Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("calendar")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-bold ${
                viewMode === "calendar"
                  ? "bg-white text-blue-600 shadow-sm"
                  : "text-slate-600"
              }`}
            >
              <FaCalendarDays className="h-3 w-3" />
              Calendar
            </button>
            <button
              type="button"
              onClick={() => setViewMode("planner")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-bold ${
                viewMode === "planner"
                  ? "bg-white text-blue-600 shadow-sm"
                  : "text-slate-600"
              }`}
            >
              <FaList className="h-3 w-3" />
              Post Planner
            </button>
          </div>

          {viewMode === "calendar" && (
            <>
              <button
                type="button"
                onClick={() => {
                  if (month === 0) {
                    setYear((y) => y - 1);
                    setMonth(11);
                  } else setMonth((m) => m - 1);
                }}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 hover:bg-slate-100"
              >
                <FaChevronLeft className="h-3 w-3" />
              </button>
              <span className="min-w-[130px] text-center text-sm font-bold">
                {monthLabel}
              </span>
              <button
                type="button"
                onClick={() => {
                  if (month === 11) {
                    setYear((y) => y + 1);
                    setMonth(0);
                  } else setMonth((m) => m + 1);
                }}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 hover:bg-slate-100"
              >
                <FaChevronRight className="h-3 w-3" />
              </button>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <FaFilter className="h-3 w-3 text-slate-400" />
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium"
          >
            <option value="ALL">All Types</option>
            <option value="POST">Post</option>
            <option value="REEL">Reel</option>
            <option value="EDIT">Edit</option>
            <option value="SHOOT">Shoot</option>
          </select>
          <select
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value)}
            className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium"
          >
            <option value="ALL">All Platforms</option>
            {PLATFORMS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <select
            value={clientFilter}
            onChange={(e) => setClientFilter(e.target.value)}
            className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium"
          >
            <option value="ALL">All Clients</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.company}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* PLANNER LIST VIEW */}
      {viewMode === "planner" && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredTasks.length === 0 ? (
            <div className="col-span-full rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
              No social posts match your filters.
            </div>
          ) : (
            filteredTasks.map((t) => {
              const isImage =
                (t.mediaMime ?? "").startsWith("image/") ||
                /\.(png|jpe?g|webp)$/i.test(t.mediaUrl ?? "");
              const isVideo =
                (t.mediaMime ?? "").startsWith("video/") ||
                /\.mp4$/i.test(t.mediaUrl ?? "");
              return (
                <div
                  key={t.id}
                  className="flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
                >
                  <div className="flex h-40 items-center justify-center bg-slate-50 p-2">
                    {t.mediaUrl && isImage ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={t.mediaUrl}
                        alt={t.title}
                        className="h-full w-full object-contain"
                      />
                    ) : t.mediaUrl && isVideo ? (
                      <video
                        src={t.mediaUrl}
                        controls
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      <FaImage className="h-10 w-10 text-slate-300" />
                    )}
                  </div>
                  <div className="flex-1 space-y-2 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-blue-700">
                        {t.platform ?? t.type}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                          APPROVAL_BADGE[t.postApprovalStatus] ??
                          APPROVAL_BADGE.DRAFT
                        }`}
                      >
                        {t.postApprovalStatus.replace("_", " ")}
                      </span>
                    </div>
                    <Link
                      href={`/tasks/${t.id}`}
                      className="block text-sm font-bold text-slate-900 hover:text-blue-600 hover:underline"
                    >
                      {t.title}
                    </Link>
                    {t.caption && (
                      <p className="line-clamp-2 text-xs text-slate-600">
                        {t.caption}
                      </p>
                    )}
                    <div className="text-[11px] text-slate-500">
                      {t.clientName ?? "Internal"} ·{" "}
                      {t.dueAt.slice(0, 16).replace("T", " ")}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 bg-slate-50 px-4 py-2.5">
                    {t.postApprovalStatus !== "PENDING_APPROVAL" &&
                      t.postApprovalStatus !== "APPROVED" &&
                      t.postApprovalStatus !== "PUBLISHED" && (
                        <form action={updateApprovalAction}>
                          <input type="hidden" name="taskId" value={t.id} />
                          <input
                            type="hidden"
                            name="postApprovalStatus"
                            value="PENDING_APPROVAL"
                          />
                          <button
                            type="submit"
                            className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-700 hover:bg-amber-100"
                          >
                            Submit for Approval
                          </button>
                        </form>
                      )}
                    {canApprove && t.postApprovalStatus !== "APPROVED" && (
                      <form action={updateApprovalAction}>
                        <input type="hidden" name="taskId" value={t.id} />
                        <input
                          type="hidden"
                          name="postApprovalStatus"
                          value="APPROVED"
                        />
                        <button
                          type="submit"
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
                        >
                          <FaCheck className="h-2.5 w-2.5" />
                          Approve
                        </button>
                      </form>
                    )}
                    {canApprove && t.postApprovalStatus === "APPROVED" && (
                      <form action={updateApprovalAction}>
                        <input type="hidden" name="taskId" value={t.id} />
                        <input
                          type="hidden"
                          name="postApprovalStatus"
                          value="PUBLISHED"
                        />
                        <button
                          type="submit"
                          className="rounded-lg bg-blue-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-blue-700"
                        >
                          Mark Published
                        </button>
                      </form>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* CALENDAR GRID VIEW */}
      {viewMode === "calendar" && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
              <div
                key={day}
                className="px-3 py-2.5 text-xs font-bold uppercase tracking-wider text-slate-500"
              >
                {day}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 divide-x divide-y divide-slate-200">
            {days.map((day) => {
              const isoDay = day.toISOString().slice(0, 10);
              const isCurrentMonth = day.getUTCMonth() === month;
              const isToday = isoDay === todayIso;
              const dayTasks = filteredTasks.filter(
                (t) => t.dueAt.slice(0, 10) === isoDay,
              );
              return (
                <div
                  key={isoDay}
                  className={`group relative min-h-[120px] p-2 ${
                    isCurrentMonth ? "bg-white" : "bg-slate-50/70"
                  } ${isToday ? "ring-2 ring-inset ring-blue-500 bg-blue-50/20" : ""}`}
                >
                  <div className="mb-1.5 flex items-center justify-between">
                    <span
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums ${
                        isToday
                          ? "bg-blue-600 text-white"
                          : isCurrentMonth
                            ? "text-slate-700"
                            : "text-slate-400"
                      }`}
                    >
                      {day.getUTCDate()}
                    </span>
                    <button
                      type="button"
                      onClick={() => prefillDay(isoDay)}
                      title={`Schedule on ${isoDay}`}
                      className="inline-flex h-6 w-6 items-center justify-center rounded-md text-slate-400 opacity-0 hover:bg-blue-50 hover:text-blue-600 group-hover:opacity-100"
                    >
                      <FaPlus className="h-3 w-3" />
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {dayTasks.map((t) => {
                      const meta = TYPE_STYLES[t.type] ?? TYPE_STYLES.POST;
                      const Icon = meta.icon;
                      return (
                        <Link
                          key={t.id}
                          href={`/tasks/${t.id}`}
                          className={`block rounded-lg border px-2 py-1 text-xs ${meta.badge}`}
                        >
                          <div className="flex items-center gap-1 font-semibold">
                            <Icon className="h-2.5 w-2.5 shrink-0" />
                            <span className="truncate">{t.title}</span>
                          </div>
                          <div className="truncate text-[10px] opacity-80">
                            {[t.platform ?? t.type, t.clientName]
                              .filter(Boolean)
                              .join(" · ")}
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
