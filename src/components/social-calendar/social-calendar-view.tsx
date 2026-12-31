"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  FaBuilding,
  FaCalendarDays,
  FaCalendarPlus,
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
  FaTable,
  FaUser,
  FaVideo,
  FaXmark,
} from "react-icons/fa6";
import { getMonthCalendarDays } from "@/lib/task-views";
import {
  SOCIAL_PLATFORMS,
  SOCIAL_TYPES,
  formatMonthKey,
  getMonthLabel,
  groupUsersByCreativeRole,
  parseMonthKey,
  shiftMonthKey,
  stageLabel,
  type SocialContentType,
  type SocialPriority,
  type TeamMemberLite,
} from "@/lib/smm";
import {
  MonthlyCalendarBuilderModal,
  RoleOptGroups,
} from "./monthly-calendar-builder";
import { SocialTaskSheet } from "./social-task-sheet";

export type SocialTaskItem = {
  id: string;
  title: string;
  type: string;
  status: string;
  priority: string;
  platform: string | null;
  caption: string | null;
  description: string | null;
  groupName: string | null;
  postApprovalStatus: string;
  mediaUrl: string | null;
  mediaMime: string | null;
  dueAt: string;
  clientId: string | null;
  clientName: string | null;
  assigneeId: string | null;
  assigneeName: string | null;
  assigneeJobTitle: string | null;
};

type ClientOption = { id: string; company: string };

const APPROVAL_BADGE: Record<string, string> = {
  DRAFT: "bg-slate-100 text-slate-700 border-slate-200",
  POST_TASK: "bg-slate-100 text-slate-700 border-slate-200",
  EDITING: "bg-amber-50 text-amber-800 border-amber-200",
  PENDING_APPROVAL: "bg-amber-50 text-amber-700 border-amber-200",
  REVIEW: "bg-purple-50 text-purple-700 border-purple-200",
  REVISION: "bg-orange-50 text-orange-700 border-orange-200",
  CHANGES_REQUESTED: "bg-orange-50 text-orange-700 border-orange-200",
  APPROVED: "bg-emerald-50 text-emerald-700 border-emerald-200",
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
  canManageSheet,
  initialClientId = "ALL",
  initialMonthKey,
  initialViewMode = "calendar",
  initialOpenBuilder = false,
  scheduleAction,
  updateApprovalAction,
  quickAddAction,
  bulkCreateAction,
  updateRowAction,
  cancelRowAction,
}: {
  tasks: SocialTaskItem[];
  clients: ClientOption[];
  users: TeamMemberLite[];
  currentUserId: string;
  canApprove: boolean;
  canManageSheet: boolean;
  initialClientId?: string;
  initialMonthKey?: string;
  initialViewMode?: "calendar" | "sheet" | "planner";
  initialOpenBuilder?: boolean;
  scheduleAction: (formData: FormData) => Promise<void>;
  updateApprovalAction: (formData: FormData) => Promise<void>;
  quickAddAction: (input: {
    title: string;
    type: SocialContentType;
    platform: string | null;
    clientId: string | null;
    assigneeId: string | null;
    dueDate: string;
    priority: SocialPriority;
    postApprovalStatus: "POST_TASK";
    description: string | null;
    groupName: string;
  }) => Promise<SocialTaskItem>;
  bulkCreateAction: (input: {
    clientId: string | null;
    groupName: string;
    defaultTime: string;
    rows: {
      title: string;
      type: SocialContentType;
      platform: string | null;
      clientId: string | null;
      assigneeId: string | null;
      dueDate: string;
      priority: SocialPriority;
      postApprovalStatus: "POST_TASK";
      description: string | null;
      groupName: string;
    }[];
  }) => Promise<{ count: number }>;
  updateRowAction: (input: {
    taskId: string;
    title?: string;
    type?: SocialContentType;
    platform?: string | null;
    clientId?: string | null;
    assigneeId?: string | null;
    dueDate?: string;
    priority?: SocialPriority;
    postApprovalStatus?: string;
    description?: string | null;
  }) => Promise<void>;
  cancelRowAction: (taskId: string) => Promise<void>;
}) {
  const router = useRouter();
  const today = useMemo(() => new Date(), []);
  const initialYM = useMemo(
    () => parseMonthKey(initialMonthKey, today),
    [initialMonthKey, today],
  );
  const roleGroups = useMemo(() => groupUsersByCreativeRole(users), [users]);

  const [year, setYear] = useState(initialYM.year);
  const [month, setMonth] = useState(initialYM.month);
  const [viewMode, setViewMode] = useState<"calendar" | "sheet" | "planner">(
    initialViewMode,
  );
  const [typeFilter, setTypeFilter] = useState<string>("ALL");
  const [platformFilter, setPlatformFilter] = useState<string>("ALL");
  const [clientFilter, setClientFilter] = useState<string>(initialClientId);
  const [showFullForm, setShowFullForm] = useState(false);
  const [builderOpen, setBuilderOpen] = useState(initialOpenBuilder);
  const [dueAtValue, setDueAtValue] = useState<string>("");
  const [toast, setToast] = useState<{ msg: string; isError?: boolean } | null>(
    null,
  );

  // Quick-add day modal state (when clicking + on a calendar cell)
  const [quickDay, setQuickDay] = useState<string | null>(null);
  const [qTitle, setQTitle] = useState("");
  const [qType, setQType] = useState<SocialContentType>("POST");
  const [qPlatform, setQPlatform] = useState("Instagram");
  const [qAssigneeId, setQAssigneeId] = useState(
    roleGroups.designer[0]?.id ?? "",
  );
  const [qClientId, setQClientId] = useState(
    initialClientId !== "ALL" ? initialClientId : clients[0]?.id ?? "",
  );
  const [qPriority, setQPriority] = useState<SocialPriority>("NORMAL");
  const [qBrief, setQBrief] = useState("");
  const [isPending, startTransition] = useTransition();

  const monthKey = formatMonthKey(year, month);
  const monthLabel = useMemo(() => getMonthLabel(year, month), [year, month]);
  const days = useMemo(() => getMonthCalendarDays(year, month), [year, month]);
  const todayIso = today.toISOString().slice(0, 10);

  function showFeedback(msg: string, isError = false) {
    setToast({ msg, isError });
    setTimeout(() => {
      setToast((curr) => (curr?.msg === msg ? null : curr));
    }, 3500);
  }

  function syncUrl(next: {
    clientId?: string;
    monthKey?: string;
    view?: "calendar" | "sheet" | "planner";
  }) {
    const cid = next.clientId ?? clientFilter;
    const mk = next.monthKey ?? monthKey;
    const vw = next.view ?? viewMode;
    const sp = new URLSearchParams();
    if (cid && cid !== "ALL") sp.set("clientId", cid);
    sp.set("month", mk);
    sp.set("view", vw);
    window.history.replaceState(null, "", `/social-calendar?${sp.toString()}`);
  }

  function selectClient(cid: string) {
    setClientFilter(cid);
    if (cid !== "ALL") setQClientId(cid);
    syncUrl({ clientId: cid });
  }

  function selectMonth(y: number, m: number) {
    setYear(y);
    setMonth(m);
    syncUrl({ monthKey: formatMonthKey(y, m) });
  }

  function selectView(v: "calendar" | "sheet" | "planner") {
    setViewMode(v);
    syncUrl({ view: v });
  }

  const monthCountsByClient = useMemo(() => {
    const map = new Map<string, number>();
    let total = 0;
    for (const t of tasks) {
      if (t.dueAt.slice(0, 7) !== monthKey) continue;
      total++;
      if (t.clientId) {
        map.set(t.clientId, (map.get(t.clientId) ?? 0) + 1);
      }
    }
    return { map, total };
  }, [tasks, monthKey]);

  const monthFilteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (t.dueAt.slice(0, 7) !== monthKey) return false;
      if (clientFilter !== "ALL" && t.clientId !== clientFilter) return false;
      return true;
    });
  }, [tasks, monthKey, clientFilter]);

  const filteredTasks = useMemo(() => {
    return monthFilteredTasks.filter((t) => {
      if (typeFilter !== "ALL" && t.type !== typeFilter) return false;
      if (platformFilter !== "ALL" && t.platform !== platformFilter)
        return false;
      return true;
    });
  }, [monthFilteredTasks, typeFilter, platformFilter]);

  const counts = useMemo(
    () => ({
      total: filteredTasks.length,
      POST: filteredTasks.filter((t) => t.type === "POST").length,
      REEL: filteredTasks.filter((t) => t.type === "REEL" || t.type === "EDIT")
        .length,
      PENDING: filteredTasks.filter(
        (t) =>
          t.postApprovalStatus === "PENDING_APPROVAL" ||
          t.postApprovalStatus === "REVIEW",
      ).length,
      APPROVED: filteredTasks.filter(
        (t) =>
          t.postApprovalStatus === "APPROVED" ||
          t.postApprovalStatus === "PUBLISHED",
      ).length,
    }),
    [filteredTasks],
  );

  const selectedClientName =
    clientFilter === "ALL"
      ? "All Clients"
      : clients.find((c) => c.id === clientFilter)?.company ?? "Client";

  function openQuickAddForDay(isoDay: string) {
    setQuickDay(isoDay);
    setQTitle("");
    setQBrief("");
    setQClientId(
      clientFilter !== "ALL" ? clientFilter : clients[0]?.id ?? "",
    );
    setDueAtValue(`${isoDay}T10:00`);
  }

  function handleQuickDaySubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!quickDay || !qTitle.trim()) return;
    startTransition(async () => {
      try {
        await quickAddAction({
          title: qTitle.trim(),
          type: qType,
          platform: qPlatform,
          clientId: qClientId || null,
          assigneeId: qAssigneeId || null,
          dueDate: quickDay,
          priority: qPriority,
          postApprovalStatus: "POST_TASK",
          description: qBrief.trim() || null,
          groupName: monthLabel,
        });
        setQuickDay(null);
        showFeedback(`Scheduled "${qTitle.trim()}" on ${quickDay}`);
        router.refresh();
      } catch (err) {
        showFeedback(
          err instanceof Error ? err.message : "Failed to schedule task.",
          true,
        );
      }
    });
  }

  return (
    <div className="space-y-5">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 rounded-xl border px-4 py-3 text-xs font-bold shadow-xl ${
            toast.isError
              ? "border-red-200 bg-red-50 text-red-700"
              : "border-emerald-200 bg-emerald-600 text-white"
          }`}
        >
          {toast.msg}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-3 text-3xl font-bold text-slate-900 dark:text-white">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-white shadow-md">
              <FaCalendarDays className="h-5 w-5" />
            </span>
            {clientFilter === "ALL"
              ? "Social Media Calendar & Task Sheet"
              : `${selectedClientName} — ${monthLabel}`}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Separate monthly calendar for every client + live daily task sheet for Graphic Designers &amp; Video Editors
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canManageSheet && (
            <button
              type="button"
              onClick={() => setBuilderOpen(true)}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-blue-600 px-4 text-xs font-bold text-white shadow-md hover:bg-blue-700"
            >
              <FaCalendarPlus className="h-4 w-4" />
              Build Monthly Calendar
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowFullForm((v) => !v)}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-slate-700 shadow-sm hover:bg-slate-50"
          >
            <FaPlus className="h-3.5 w-3.5" />
            {showFullForm ? "Hide Post Form" : "Post w/ Media"}
          </button>
          <Link
            href="/smm"
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 text-xs font-bold text-blue-700 hover:bg-blue-100"
          >
            <FaShareNodes className="h-3.5 w-3.5" />
            SMM Pipeline
          </Link>
        </div>
      </div>

      {/* Per-Client Separate Calendar Switcher */}
      <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">
            <FaBuilding className="h-3 w-3 text-blue-600" />
            Client Calendars ({clients.length})
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700">
              {counts.total} Total
            </span>
            <span className="rounded-lg bg-pink-50 px-2.5 py-1 text-[11px] font-bold text-pink-700">
              {counts.POST} Posts
            </span>
            <span className="rounded-lg bg-purple-50 px-2.5 py-1 text-[11px] font-bold text-purple-700">
              {counts.REEL} Reels/Edits
            </span>
            <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
              {counts.APPROVED} Approved
            </span>
          </div>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => selectClient("ALL")}
            className={`inline-flex shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
              clientFilter === "ALL"
                ? "border-blue-600 bg-blue-600 text-white shadow-sm"
                : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
            }`}
          >
            All Clients
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                clientFilter === "ALL"
                  ? "bg-white/25 text-white"
                  : "bg-slate-200 text-slate-700"
              }`}
            >
              {monthCountsByClient.total}
            </span>
          </button>

          {clients.map((c) => {
            const active = clientFilter === c.id;
            const cnt = monthCountsByClient.map.get(c.id) ?? 0;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => selectClient(c.id)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                  active
                    ? "border-blue-600 bg-blue-600 text-white shadow-sm"
                    : "border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50/40"
                }`}
              >
                <span>{c.company}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                    active
                      ? "bg-white/25 text-white"
                      : cnt > 0
                        ? "bg-blue-100 text-blue-700"
                        : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {cnt}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Collapsible Full Post Form (with Media Upload & Caption) */}
      {showFullForm && (
        <form
          id="add-social"
          action={scheduleAction}
          className="space-y-4 rounded-2xl border border-blue-200 bg-white p-6 shadow-sm"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-100 text-blue-600">
                <FaPlus className="h-4 w-4" />
              </span>
              <h2 className="text-lg font-bold text-slate-900">
                Plan &amp; Schedule Post with Media / Caption
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setShowFullForm(false)}
              className="text-xs font-bold text-slate-500 hover:text-slate-800"
            >
              Close
            </button>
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
                {SOCIAL_TYPES.map((st) => (
                  <option key={st.value} value={st.value}>
                    {st.label}
                  </option>
                ))}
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
                {SOCIAL_PLATFORMS.map((p) => (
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
                defaultValue={clientFilter !== "ALL" ? clientFilter : ""}
                key={`form-client-${clientFilter}`}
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
                Assign To (Designer / Editor)
              </label>
              <select
                name="assigneeId"
                defaultValue={roleGroups.designer[0]?.id ?? currentUserId}
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
              >
                <option value="">Unassigned (Draft)</option>
                <RoleOptGroups roleGroups={roleGroups} />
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
                Priority / Stage
              </label>
              <div className="flex gap-2">
                <select
                  name="priority"
                  defaultValue="NORMAL"
                  className="h-10 w-1/2 rounded-xl border border-slate-200 bg-white px-2 text-xs"
                >
                  <option value="LOW">Low</option>
                  <option value="NORMAL">Normal</option>
                  <option value="HIGH">High</option>
                  <option value="URGENT">Urgent</option>
                </select>
                <select
                  name="postApprovalStatus"
                  defaultValue="POST_TASK"
                  className="h-10 w-1/2 rounded-xl border border-slate-200 bg-white px-2 text-xs"
                >
                  <option value="POST_TASK">Post Task</option>
                  <option value="EDITING">Editing</option>
                  <option value="PENDING_APPROVAL">Pending</option>
                  {canApprove && <option value="APPROVED">Approved</option>}
                </select>
              </div>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Designer / Editor Brief
              </label>
              <textarea
                name="description"
                rows={2}
                placeholder="Instructions, sizes, reference links..."
                className="w-full rounded-xl border border-slate-200 p-3 text-sm"
              />
            </div>
            <div>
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
      )}

      {/* View Mode Switcher, Month Picker & Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center rounded-xl border border-slate-200 bg-slate-100 p-0.5">
            <button
              type="button"
              onClick={() => selectView("sheet")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                viewMode === "sheet"
                  ? "bg-white text-blue-600 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <FaTable className="h-3 w-3" />
              Task Sheet
            </button>
            <button
              type="button"
              onClick={() => selectView("calendar")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                viewMode === "calendar"
                  ? "bg-white text-blue-600 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <FaCalendarDays className="h-3 w-3" />
              Monthly Calendar
            </button>
            <button
              type="button"
              onClick={() => selectView("planner")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                viewMode === "planner"
                  ? "bg-white text-blue-600 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <FaList className="h-3 w-3" />
              Post Planner
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                const prev = shiftMonthKey(year, month, -1);
                selectMonth(prev.year, prev.month);
              }}
              aria-label="Previous month"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 hover:bg-slate-100"
            >
              <FaChevronLeft className="h-3 w-3" />
            </button>
            <input
              type="month"
              value={monthKey}
              onChange={(e) => {
                const parsed = parseMonthKey(e.target.value, today);
                selectMonth(parsed.year, parsed.month);
              }}
              aria-label="Select month"
              className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-bold text-slate-800"
            />
            <button
              type="button"
              onClick={() => {
                const next = shiftMonthKey(year, month, 1);
                selectMonth(next.year, next.month);
              }}
              aria-label="Next month"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 hover:bg-slate-100"
            >
              <FaChevronRight className="h-3 w-3" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <FaFilter className="h-3 w-3 text-slate-400" />
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            aria-label="Filter by type"
            className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium"
          >
            <option value="ALL">All Types</option>
            <option value="POST">Post / Graphic</option>
            <option value="REEL">Reel</option>
            <option value="EDIT">Video Edit</option>
            <option value="SHOOT">Shoot</option>
          </select>
          <select
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value)}
            aria-label="Filter by platform"
            className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium"
          >
            <option value="ALL">All Platforms</option>
            {SOCIAL_PLATFORMS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* TASK SHEET VIEW */}
      {viewMode === "sheet" && (
        <SocialTaskSheet
          tasks={filteredTasks}
          clients={clients}
          users={users}
          selectedClientId={clientFilter}
          monthKey={monthKey}
          monthLabel={monthLabel}
          canApprove={canApprove}
          canManageSheet={canManageSheet}
          onQuickAdd={async (input) => {
            const created = await quickAddAction(input);
            router.refresh();
            return created;
          }}
          onBulkAdd={async (input) => {
            const res = await bulkCreateAction(input);
            router.refresh();
            return res;
          }}
          onUpdateRow={async (input) => {
            await updateRowAction(input);
            router.refresh();
          }}
          onCancelRow={async (taskId) => {
            await cancelRowAction(taskId);
            router.refresh();
          }}
          onFeedback={showFeedback}
        />
      )}

      {/* PLANNER LIST VIEW */}
      {viewMode === "planner" && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredTasks.length === 0 ? (
            <div className="col-span-full rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
              No social posts for {selectedClientName} in {monthLabel}.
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
                        {stageLabel(t.postApprovalStatus)}
                      </span>
                    </div>
                    <Link
                      href={`/tasks/${t.id}`}
                      className="block text-sm font-bold text-slate-900 hover:text-blue-600 hover:underline"
                    >
                      {t.title}
                    </Link>
                    {(t.caption || t.description) && (
                      <p className="line-clamp-2 text-xs text-slate-600">
                        {t.caption ?? t.description}
                      </p>
                    )}
                    <div className="text-[11px] text-slate-500">
                      {t.clientName ?? "Internal"} ·{" "}
                      {t.assigneeName ?? "Unassigned"} · {t.dueAt.slice(0, 10)}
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
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5">
            <span className="text-sm font-bold text-slate-900">
              {selectedClientName} — {monthLabel}
            </span>
            <span className="text-[11px] text-slate-500">
              Hover any day and click <strong>+</strong> to quickly assign a post/reel to a Designer or Editor
            </span>
          </div>
          <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50/60">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
              <div
                key={day}
                className="px-3 py-2 text-xs font-bold uppercase tracking-wider text-slate-500"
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
                  className={`group relative min-h-[124px] p-2 ${
                    isCurrentMonth ? "bg-white" : "bg-slate-50/70"
                  } ${isToday ? "bg-blue-50/20 ring-2 ring-inset ring-blue-500" : ""}`}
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
                      onClick={() => openQuickAddForDay(isoDay)}
                      title={`Add deliverable on ${isoDay}`}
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
                            {[
                              clientFilter === "ALL" ? t.clientName : null,
                              t.platform ?? t.type,
                              t.assigneeName,
                            ]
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

      {/* Quick-Add Day Modal */}
      {quickDay && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Quick Add Daily Deliverable"
        >
          <form
            onSubmit={handleQuickDaySubmit}
            className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Add Task for {quickDay}
                </h3>
                <p className="text-xs text-slate-500">
                  Instantly adds to the calendar &amp; Designer/Editor sheet
                </p>
              </div>
              <button
                type="button"
                onClick={() => setQuickDay(null)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100"
              >
                <FaXmark className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Title / Deliverable *
                </label>
                <input
                  required
                  autoFocus
                  value={qTitle}
                  onChange={(e) => setQTitle(e.target.value)}
                  placeholder="e.g. Friday Reel 30s / Carousel Post"
                  className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Client
                  </label>
                  <select
                    value={qClientId}
                    onChange={(e) => setQClientId(e.target.value)}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs"
                  >
                    <option value="">General</option>
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.company}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Type
                  </label>
                  <select
                    value={qType}
                    onChange={(e) => {
                      const next = e.target.value as SocialContentType;
                      setQType(next);
                      if (next === "POST" && roleGroups.designer[0]) {
                        setQAssigneeId(roleGroups.designer[0].id);
                      } else if (
                        (next === "REEL" || next === "EDIT") &&
                        roleGroups.editor[0]
                      ) {
                        setQAssigneeId(roleGroups.editor[0].id);
                      } else if (
                        next === "SHOOT" &&
                        roleGroups.videographer[0]
                      ) {
                        setQAssigneeId(roleGroups.videographer[0].id);
                      }
                    }}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs"
                  >
                    {SOCIAL_TYPES.map((st) => (
                      <option key={st.value} value={st.value}>
                        {st.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Platform
                  </label>
                  <select
                    value={qPlatform}
                    onChange={(e) => setQPlatform(e.target.value)}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs"
                  >
                    {SOCIAL_PLATFORMS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Priority
                  </label>
                  <select
                    value={qPriority}
                    onChange={(e) =>
                      setQPriority(e.target.value as SocialPriority)
                    }
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs"
                  >
                    <option value="LOW">Low</option>
                    <option value="NORMAL">Normal</option>
                    <option value="HIGH">High</option>
                    <option value="URGENT">Urgent</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Assign To (Graphic Designer / Editor / Shoot)
                </label>
                <select
                  value={qAssigneeId}
                  onChange={(e) => setQAssigneeId(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs"
                >
                  <option value="">Unassigned (Draft)</option>
                  <RoleOptGroups roleGroups={roleGroups} />
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Brief / Instructions
                </label>
                <textarea
                  rows={2}
                  value={qBrief}
                  onChange={(e) => setQBrief(e.target.value)}
                  placeholder="Design size, video duration, hook, reference..."
                  className="w-full rounded-xl border border-slate-200 p-2.5 text-xs"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setQuickDay(null)}
                className="h-9 rounded-xl border border-slate-200 px-4 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isPending || !qTitle.trim()}
                className="h-9 rounded-xl bg-blue-600 px-5 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {isPending ? "Saving..." : "Add to Day"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Monthly Calendar Builder Modal */}
      {builderOpen && (
        <MonthlyCalendarBuilderModal
          key={`${clientFilter}-${year}-${month}`}
          open={builderOpen}
          onClose={() => setBuilderOpen(false)}
          clients={clients}
          users={users}
          allTasks={tasks}
          initialClientId={clientFilter}
          initialYear={year}
          initialMonth={month}
          onBulkCreate={bulkCreateAction}
          onCreated={(cid, y, m, count) => {
            setClientFilter(cid);
            setYear(y);
            setMonth(m);
            syncUrl({ clientId: cid, monthKey: formatMonthKey(y, m) });
            showFeedback(
              `Created ${count} tasks for ${getMonthLabel(y, m)}!`,
            );
            router.refresh();
          }}
        />
      )}
    </div>
  );
}
