"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import {
  FaArrowUpRightFromSquare,
  FaCalendarDay,
  FaCheck,
  FaCopy,
  FaDownload,
  FaMagnifyingGlass,
  FaPlus,
  FaTable,
  FaTrash,
} from "react-icons/fa6";
import {
  CREATIVE_ROLE_META,
  SOCIAL_PLATFORMS,
  SOCIAL_STAGE_OPTIONS,
  SOCIAL_TYPES,
  buildSocialSheetCsv,
  classifyCreativeRole,
  groupUsersByCreativeRole,
  type CreativeRoleGroup,
  type SocialContentType,
  type SocialPriority,
  type TeamMemberLite,
} from "@/lib/smm";
import { RoleOptGroups } from "./monthly-calendar-builder";
import type { SocialTaskItem } from "./social-calendar-view";

type ClientOption = { id: string; company: string };

type DraftSheetRow = {
  tempId: string;
  dueDate: string;
  clientId: string;
  title: string;
  type: SocialContentType;
  platform: string;
  assigneeId: string;
  priority: SocialPriority;
  description: string;
};

const STAGE_CLASS: Record<string, string> = {
  POST_TASK: "bg-slate-100 text-slate-700 border-slate-200",
  EDITING: "bg-amber-50 text-amber-800 border-amber-200",
  PENDING_APPROVAL: "bg-amber-50 text-amber-700 border-amber-200",
  REVIEW: "bg-purple-50 text-purple-700 border-purple-200",
  REVISION: "bg-orange-50 text-orange-700 border-orange-200",
  CHANGES_REQUESTED: "bg-orange-50 text-orange-700 border-orange-200",
  APPROVED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  PUBLISHED: "bg-blue-50 text-blue-700 border-blue-200",
  DRAFT: "bg-slate-100 text-slate-600 border-slate-200",
};

const PRIORITY_CLASS: Record<string, string> = {
  LOW: "text-slate-500",
  NORMAL: "text-blue-700",
  HIGH: "text-orange-700 font-bold",
  URGENT: "text-red-700 font-bold",
};

export function SocialTaskSheet({
  tasks,
  clients,
  users,
  selectedClientId,
  monthKey,
  monthLabel,
  canApprove,
  canManageSheet,
  onQuickAdd,
  onBulkAdd,
  onUpdateRow,
  onCancelRow,
  onFeedback,
}: {
  tasks: SocialTaskItem[];
  clients: ClientOption[];
  users: TeamMemberLite[];
  selectedClientId: string;
  monthKey: string;
  monthLabel: string;
  canApprove: boolean;
  canManageSheet: boolean;
  onQuickAdd: (input: {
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
  onBulkAdd: (input: {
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
  onUpdateRow: (input: {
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
  onCancelRow: (taskId: string) => Promise<void>;
  onFeedback: (msg: string, isError?: boolean) => void;
}) {
  const roleGroups = useMemo(() => groupUsersByCreativeRole(users), [users]);
  const userMap = useMemo(
    () => new Map(users.map((u) => [u.id, u])),
    [users],
  );
  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const defaultNewDate = todayIso.startsWith(monthKey)
    ? todayIso
    : `${monthKey}-01`;

  const [roleFilter, setRoleFilter] = useState<
    "all" | CreativeRoleGroup | "unassigned"
  >("all");
  const [todayOnly, setTodayOnly] = useState(false);
  const [search, setSearch] = useState("");
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [batchRows, setBatchRows] = useState<DraftSheetRow[]>([]);
  const [isPending, startTransition] = useTransition();

  // Single Quick-Add Row State
  const [newDate, setNewDate] = useState(defaultNewDate);
  const [newClientId, setNewClientId] = useState(
    selectedClientId !== "ALL" ? selectedClientId : clients[0]?.id ?? "",
  );
  const [newTitle, setNewTitle] = useState("");
  const [newType, setNewType] = useState<SocialContentType>("POST");
  const [newPlatform, setNewPlatform] = useState<string>("Instagram");
  const [newAssigneeId, setNewAssigneeId] = useState<string>(
    roleGroups.designer[0]?.id ?? "",
  );
  const [newPriority, setNewPriority] = useState<SocialPriority>("NORMAL");
  const [newBrief, setNewBrief] = useState("");

  // Derived values stay automatically synced without cascading setState effects
  const effectiveNewDate = newDate.startsWith(monthKey) ? newDate : defaultNewDate;
  const effectiveNewClient =
    selectedClientId !== "ALL" ? selectedClientId : newClientId;

  const sheetTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks
      .filter((t) => {
        if (todayOnly && t.dueAt.slice(0, 10) !== todayIso) return false;
        if (roleFilter === "unassigned" && t.assigneeId) return false;
        if (roleFilter !== "all" && roleFilter !== "unassigned") {
          const member = t.assigneeId ? userMap.get(t.assigneeId) : null;
          if (!member || classifyCreativeRole(member.jobTitle) !== roleFilter) {
            return false;
          }
        }
        if (q) {
          const hay =
            `${t.title} ${t.clientName ?? ""} ${t.assigneeName ?? ""} ${t.platform ?? ""} ${t.description ?? ""}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => a.dueAt.localeCompare(b.dueAt));
  }, [tasks, todayOnly, todayIso, roleFilter, userMap, search]);

  const roleCounts = useMemo(() => {
    const c = {
      all: tasks.length,
      designer: 0,
      editor: 0,
      videographer: 0,
      smm: 0,
      other: 0,
      unassigned: 0,
    };
    for (const t of tasks) {
      if (!t.assigneeId) {
        c.unassigned++;
      } else {
        const m = userMap.get(t.assigneeId);
        const grp = classifyCreativeRole(m?.jobTitle);
        c[grp]++;
      }
    }
    return c;
  }, [tasks, userMap]);

  function markSaved(taskId: string) {
    setSavedId(taskId);
    setTimeout(() => {
      setSavedId((curr) => (curr === taskId ? null : curr));
    }, 1500);
  }

  function handlePatch(
    taskId: string,
    patch: Parameters<typeof onUpdateRow>[0] extends infer P
      ? Omit<P, "taskId">
      : never,
  ) {
    setSavingId(taskId);
    startTransition(async () => {
      try {
        await onUpdateRow({ taskId, ...patch });
        markSaved(taskId);
      } catch (e) {
        onFeedback(
          e instanceof Error ? e.message : "Could not save sheet row.",
          true,
        );
      } finally {
        setSavingId(null);
      }
    });
  }

  function handleQuickAddSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim()) return;
    startTransition(async () => {
      try {
        await onQuickAdd({
          title: newTitle.trim(),
          type: newType,
          platform: newPlatform,
          clientId: effectiveNewClient || null,
          assigneeId: newAssigneeId || null,
          dueDate: effectiveNewDate,
          priority: newPriority,
          postApprovalStatus: "POST_TASK",
          description: newBrief.trim() || null,
          groupName: monthLabel,
        });
        setNewTitle("");
        setNewBrief("");
        onFeedback(`Added "${newTitle.trim()}" to task sheet!`);
      } catch (err) {
        onFeedback(
          err instanceof Error ? err.message : "Failed to add row.",
          true,
        );
      }
    });
  }

  function handleDuplicate(t: SocialTaskItem) {
    const dt = new Date(t.dueAt);
    dt.setUTCDate(dt.getUTCDate() + 1);
    const nextDate = dt.toISOString().slice(0, 10);
    startTransition(async () => {
      try {
        await onQuickAdd({
          title: `${t.title} (Copy)`,
          type: (["POST", "REEL", "EDIT", "SHOOT"].includes(t.type)
            ? t.type
            : "POST") as SocialContentType,
          platform: t.platform,
          clientId: t.clientId,
          assigneeId: t.assigneeId,
          dueDate: nextDate,
          priority: (["LOW", "NORMAL", "HIGH", "URGENT"].includes(t.priority)
            ? t.priority
            : "NORMAL") as SocialPriority,
          postApprovalStatus: "POST_TASK",
          description: t.description,
          groupName: monthLabel,
        });
        onFeedback(`Duplicated "${t.title}" to ${nextDate}`);
      } catch (err) {
        onFeedback(
          err instanceof Error ? err.message : "Failed to duplicate row.",
          true,
        );
      }
    });
  }

  function handleRemove(t: SocialTaskItem) {
    startTransition(async () => {
      try {
        await onCancelRow(t.id);
        onFeedback(`Removed "${t.title}" from sheet.`);
      } catch (err) {
        onFeedback(
          err instanceof Error ? err.message : "Failed to remove row.",
          true,
        );
      }
    });
  }

  function addBatchBlankRows(count = 5) {
    const baseClient =
      selectedClientId !== "ALL" ? selectedClientId : clients[0]?.id ?? "";
    const fresh: DraftSheetRow[] = Array.from({ length: count }, (_, i) => {
      const isReel = i % 2 === 1;
      return {
        tempId: `batch-${Date.now()}-${i}`,
        dueDate: defaultNewDate,
        clientId: baseClient,
        title: "",
        type: isReel ? "REEL" : "POST",
        platform: "Instagram",
        assigneeId: isReel
          ? roleGroups.editor[0]?.id ?? ""
          : roleGroups.designer[0]?.id ?? "",
        priority: "NORMAL",
        description: "",
      };
    });
    setBatchRows((prev) => [...prev, ...fresh]);
  }

  function saveBatchRows() {
    const ready = batchRows.filter((r) => r.title.trim());
    if (ready.length === 0) {
      onFeedback("Fill at least one row title before saving.", true);
      return;
    }
    startTransition(async () => {
      try {
        const res = await onBulkAdd({
          clientId: selectedClientId !== "ALL" ? selectedClientId : null,
          groupName: monthLabel,
          defaultTime: "10:00",
          rows: ready.map((r) => ({
            title: r.title.trim(),
            type: r.type,
            platform: r.platform || null,
            clientId: r.clientId || null,
            assigneeId: r.assigneeId || null,
            dueDate: r.dueDate || defaultNewDate,
            priority: r.priority,
            postApprovalStatus: "POST_TASK",
            description: r.description.trim() || null,
            groupName: monthLabel,
          })),
        });
        setBatchRows([]);
        onFeedback(`Saved ${res.count} daily tasks to the sheet!`);
      } catch (err) {
        onFeedback(
          err instanceof Error ? err.message : "Failed to save batch rows.",
          true,
        );
      }
    });
  }

  function handleExportCsv() {
    const csv = buildSocialSheetCsv(sheetTasks);
    const blob = new Blob([`\uFEFF${csv}`], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const clientSlug =
      selectedClientId === "ALL"
        ? "all-clients"
        : (clients.find((c) => c.id === selectedClientId)?.company ?? "client")
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-");
    a.href = url;
    a.download = `content-sheet-${clientSlug}-${monthKey}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const stageChoices = canApprove
    ? SOCIAL_STAGE_OPTIONS
    : SOCIAL_STAGE_OPTIONS.filter(
        (s) => s.value !== "APPROVED" && s.value !== "PUBLISHED",
      );

  return (
    <div className="space-y-4">
      {/* Sheet Toolbar: Role Filters + Search + Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { key: "all", label: `All (${roleCounts.all})` },
              {
                key: "designer",
                label: `Designers (${roleCounts.designer})`,
              },
              { key: "editor", label: `Editors (${roleCounts.editor})` },
              {
                key: "videographer",
                label: `Shoots (${roleCounts.videographer})`,
              },
              {
                key: "unassigned",
                label: `Unassigned (${roleCounts.unassigned})`,
              },
            ] as const
          ).map((chip) => {
            const active = roleFilter === chip.key;
            return (
              <button
                key={chip.key}
                type="button"
                onClick={() => setRoleFilter(chip.key)}
                className={`rounded-full border px-3 py-1 text-xs font-bold transition ${
                  active
                    ? "border-blue-600 bg-blue-600 text-white"
                    : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                }`}
              >
                {chip.label}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setTodayOnly((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-bold transition ${
              todayOnly
                ? "border-amber-500 bg-amber-500 text-white"
                : "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
            }`}
          >
            <FaCalendarDay className="h-3 w-3" />
            Today Only
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <FaMagnifyingGlass className="pointer-events-none absolute left-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search sheet..."
              className="h-8 w-44 rounded-lg border border-slate-200 bg-slate-50 pl-7 pr-2 text-xs"
            />
          </div>

          {canManageSheet && (
            <button
              type="button"
              onClick={() => addBatchBlankRows(5)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 text-xs font-bold text-blue-700 hover:bg-blue-100"
            >
              <FaPlus className="h-3 w-3" />
              Add 5 Rows
            </button>
          )}

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-bold text-emerald-700 hover:bg-emerald-100"
          >
            <FaDownload className="h-3 w-3" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Main Spreadsheet Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2.5">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
            <FaTable className="h-3.5 w-3.5 text-blue-600" />
            Daily Production &amp; Content Sheet — {monthLabel}
          </div>
          <span className="text-[11px] font-medium text-slate-500">
            Edit any cell directly — auto-saves to Graphic Designers&apos; &amp; Video Editors&apos; My Tasks
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1180px] border-collapse text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-100/80 text-[11px] font-bold uppercase tracking-wide text-slate-600">
              <tr className="h-9">
                <th className="w-8 border-r border-slate-200 px-2 text-center">#</th>
                <th className="w-[128px] border-r border-slate-200 px-2">Date</th>
                {selectedClientId === "ALL" && (
                  <th className="w-[140px] border-r border-slate-200 px-2">
                    Client
                  </th>
                )}
                <th className="min-w-[210px] border-r border-slate-200 px-2">
                  Daily Task / Deliverable
                </th>
                <th className="w-[100px] border-r border-slate-200 px-2">
                  Type
                </th>
                <th className="w-[110px] border-r border-slate-200 px-2">
                  Platform
                </th>
                <th className="w-[180px] border-r border-slate-200 px-2">
                  Designer / Editor
                </th>
                <th className="w-[90px] border-r border-slate-200 px-2">
                  Priority
                </th>
                <th className="w-[138px] border-r border-slate-200 px-2">
                  Stage
                </th>
                <th className="min-w-[190px] border-r border-slate-200 px-2">
                  Brief / Instructions
                </th>
                <th className="w-[96px] px-2 text-center">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-200">
              {/* Quick-Add Row at Top */}
              <tr className="bg-blue-50/50">
                <td className="border-r border-slate-200 px-2 text-center font-bold text-blue-600">
                  +
                </td>
                <td className="border-r border-slate-200 p-1">
                  <input
                    type="date"
                    form="sheet-quick-add"
                    value={effectiveNewDate}
                    onChange={(e) => setNewDate(e.target.value)}
                    aria-label="New task date"
                    className="h-8 w-full rounded-md border border-blue-200 bg-white px-1.5 text-xs"
                  />
                </td>
                {selectedClientId === "ALL" && (
                  <td className="border-r border-slate-200 p-1">
                    <select
                      form="sheet-quick-add"
                      value={newClientId}
                      onChange={(e) => setNewClientId(e.target.value)}
                      aria-label="New task client"
                      className="h-8 w-full rounded-md border border-blue-200 bg-white px-1.5 text-xs"
                    >
                      <option value="">General</option>
                      {clients.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.company}
                        </option>
                      ))}
                    </select>
                  </td>
                )}
                <td className="border-r border-slate-200 p-1">
                  <form id="sheet-quick-add" onSubmit={handleQuickAddSubmit}>
                    <input
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      placeholder="Type daily task & press Enter (e.g. Promo Reel 30s)"
                      aria-label="New daily task title"
                      className="h-8 w-full rounded-md border border-blue-300 bg-white px-2 text-xs font-medium placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
                    />
                  </form>
                </td>
                <td className="border-r border-slate-200 p-1">
                  <select
                    form="sheet-quick-add"
                    value={newType}
                    onChange={(e) => {
                      const next = e.target.value as SocialContentType;
                      setNewType(next);
                      if (next === "POST" && roleGroups.designer[0]) {
                        setNewAssigneeId(roleGroups.designer[0].id);
                      } else if (
                        (next === "REEL" || next === "EDIT") &&
                        roleGroups.editor[0]
                      ) {
                        setNewAssigneeId(roleGroups.editor[0].id);
                      } else if (
                        next === "SHOOT" &&
                        roleGroups.videographer[0]
                      ) {
                        setNewAssigneeId(roleGroups.videographer[0].id);
                      }
                    }}
                    aria-label="New task type"
                    className="h-8 w-full rounded-md border border-blue-200 bg-white px-1 text-xs"
                  >
                    {SOCIAL_TYPES.map((st) => (
                      <option key={st.value} value={st.value}>
                        {st.shortLabel}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="border-r border-slate-200 p-1">
                  <select
                    form="sheet-quick-add"
                    value={newPlatform}
                    onChange={(e) => setNewPlatform(e.target.value)}
                    aria-label="New task platform"
                    className="h-8 w-full rounded-md border border-blue-200 bg-white px-1 text-xs"
                  >
                    {SOCIAL_PLATFORMS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="border-r border-slate-200 p-1">
                  <select
                    form="sheet-quick-add"
                    value={newAssigneeId}
                    onChange={(e) => setNewAssigneeId(e.target.value)}
                    aria-label="Assign new task to designer or editor"
                    className="h-8 w-full rounded-md border border-blue-200 bg-white px-1 text-xs"
                  >
                    <option value="">Unassigned</option>
                    <RoleOptGroups roleGroups={roleGroups} />
                  </select>
                </td>
                <td className="border-r border-slate-200 p-1">
                  <select
                    form="sheet-quick-add"
                    value={newPriority}
                    onChange={(e) =>
                      setNewPriority(e.target.value as SocialPriority)
                    }
                    aria-label="New task priority"
                    className="h-8 w-full rounded-md border border-blue-200 bg-white px-1 text-xs"
                  >
                    <option value="LOW">Low</option>
                    <option value="NORMAL">Normal</option>
                    <option value="HIGH">High</option>
                    <option value="URGENT">Urgent</option>
                  </select>
                </td>
                <td className="border-r border-slate-200 px-2 text-[11px] font-semibold text-blue-700">
                  Post Task
                </td>
                <td className="border-r border-slate-200 p-1">
                  <input
                    form="sheet-quick-add"
                    value={newBrief}
                    onChange={(e) => setNewBrief(e.target.value)}
                    placeholder="Size, hook, reference link..."
                    aria-label="New task brief"
                    className="h-8 w-full rounded-md border border-blue-200 bg-white px-2 text-xs"
                  />
                </td>
                <td className="p-1 text-center">
                  <button
                    type="submit"
                    form="sheet-quick-add"
                    disabled={isPending || !newTitle.trim()}
                    className="inline-flex h-8 w-full items-center justify-center gap-1 rounded-md bg-blue-600 px-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-40"
                  >
                    <FaPlus className="h-3 w-3" />
                    Add
                  </button>
                </td>
              </tr>

              {/* Existing Rows */}
              {sheetTasks.length === 0 ? (
                <tr>
                  <td
                    colSpan={selectedClientId === "ALL" ? 11 : 10}
                    className="px-4 py-10 text-center text-sm text-slate-500"
                  >
                    No tasks in this sheet yet. Use the blue row above to add a daily task, or click{" "}
                    <strong>Build Monthly Calendar</strong> to generate the whole month at once.
                  </td>
                </tr>
              ) : (
                sheetTasks.map((t, idx) => {
                  const member = t.assigneeId ? userMap.get(t.assigneeId) : null;
                  const roleGroup = member
                    ? classifyCreativeRole(member.jobTitle)
                    : null;
                  const isToday = t.dueAt.slice(0, 10) === todayIso;
                  const isLocked = t.status === "LOCKED";
                  const stageCls =
                    STAGE_CLASS[t.postApprovalStatus] ?? STAGE_CLASS.DRAFT;

                  return (
                    <tr
                      key={t.id}
                      className={`group transition-colors hover:bg-slate-50 ${
                        isToday ? "bg-amber-50/30" : ""
                      }`}
                    >
                      <td className="border-r border-slate-200 px-2 text-center tabular-nums text-slate-400">
                        {savingId === t.id ? (
                          <span className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-blue-500 border-t-transparent" />
                        ) : savedId === t.id ? (
                          <FaCheck className="mx-auto h-3 w-3 text-emerald-600" />
                        ) : (
                          idx + 1
                        )}
                      </td>

                      <td className="border-r border-slate-200 p-1">
                        <input
                          type="date"
                          disabled={isLocked}
                          defaultValue={t.dueAt.slice(0, 10)}
                          key={`date-${t.id}-${t.dueAt.slice(0, 10)}`}
                          onBlur={(e) => {
                            if (
                              e.target.value &&
                              e.target.value !== t.dueAt.slice(0, 10)
                            ) {
                              handlePatch(t.id, { dueDate: e.target.value });
                            }
                          }}
                          className="h-8 w-full rounded border border-transparent bg-transparent px-1 tabular-nums text-xs hover:border-slate-200 focus:border-blue-400 focus:bg-white focus:outline-none"
                        />
                      </td>

                      {selectedClientId === "ALL" && (
                        <td className="border-r border-slate-200 p-1">
                          <select
                            disabled={isLocked}
                            defaultValue={t.clientId ?? ""}
                            key={`client-${t.id}-${t.clientId ?? ""}`}
                            onChange={(e) =>
                              handlePatch(t.id, {
                                clientId: e.target.value || null,
                              })
                            }
                            className="h-8 w-full rounded border border-transparent bg-transparent px-1 text-xs font-medium hover:border-slate-200 focus:border-blue-400 focus:bg-white focus:outline-none"
                          >
                            <option value="">General</option>
                            {clients.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.company}
                              </option>
                            ))}
                          </select>
                        </td>
                      )}

                      <td className="border-r border-slate-200 p-1">
                        <input
                          disabled={isLocked}
                          defaultValue={t.title}
                          key={`title-${t.id}-${t.title}`}
                          onBlur={(e) => {
                            const val = e.target.value.trim();
                            if (val && val !== t.title) {
                              handlePatch(t.id, { title: val });
                            }
                          }}
                          className="h-8 w-full rounded border border-transparent bg-transparent px-2 text-xs font-semibold text-slate-900 hover:border-slate-200 focus:border-blue-400 focus:bg-white focus:outline-none"
                        />
                      </td>

                      <td className="border-r border-slate-200 p-1">
                        <select
                          disabled={isLocked}
                          defaultValue={t.type}
                          key={`type-${t.id}-${t.type}`}
                          onChange={(e) =>
                            handlePatch(t.id, {
                              type: e.target.value as SocialContentType,
                            })
                          }
                          className="h-8 w-full rounded border border-transparent bg-transparent px-1 text-xs font-medium hover:border-slate-200 focus:border-blue-400 focus:bg-white focus:outline-none"
                        >
                          {SOCIAL_TYPES.map((st) => (
                            <option key={st.value} value={st.value}>
                              {st.shortLabel}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="border-r border-slate-200 p-1">
                        <select
                          disabled={isLocked}
                          defaultValue={t.platform ?? ""}
                          key={`plat-${t.id}-${t.platform ?? ""}`}
                          onChange={(e) =>
                            handlePatch(t.id, {
                              platform: e.target.value || null,
                            })
                          }
                          className="h-8 w-full rounded border border-transparent bg-transparent px-1 text-xs hover:border-slate-200 focus:border-blue-400 focus:bg-white focus:outline-none"
                        >
                          <option value="">—</option>
                          {SOCIAL_PLATFORMS.map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="border-r border-slate-200 p-1">
                        <div className="flex flex-col gap-0.5">
                          <select
                            disabled={isLocked}
                            defaultValue={t.assigneeId ?? ""}
                            key={`ass-${t.id}-${t.assigneeId ?? ""}`}
                            onChange={(e) =>
                              handlePatch(t.id, {
                                assigneeId: e.target.value || null,
                              })
                            }
                            className="h-7 w-full rounded border border-transparent bg-transparent px-1 text-xs font-medium hover:border-slate-200 focus:border-blue-400 focus:bg-white focus:outline-none"
                          >
                            <option value="">Unassigned</option>
                            <RoleOptGroups roleGroups={roleGroups} />
                          </select>
                          {roleGroup && (
                            <span
                              className={`mx-1 w-fit rounded border px-1.5 py-0 text-[9px] font-bold ${CREATIVE_ROLE_META[roleGroup].chipClass}`}
                            >
                              {CREATIVE_ROLE_META[roleGroup].shortLabel}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="border-r border-slate-200 p-1">
                        <select
                          disabled={isLocked}
                          defaultValue={t.priority}
                          key={`prio-${t.id}-${t.priority}`}
                          onChange={(e) =>
                            handlePatch(t.id, {
                              priority: e.target.value as SocialPriority,
                            })
                          }
                          className={`h-8 w-full rounded border border-transparent bg-transparent px-1 text-xs hover:border-slate-200 focus:border-blue-400 focus:bg-white focus:outline-none ${PRIORITY_CLASS[t.priority] ?? ""}`}
                        >
                          <option value="LOW">Low</option>
                          <option value="NORMAL">Normal</option>
                          <option value="HIGH">High</option>
                          <option value="URGENT">Urgent</option>
                        </select>
                      </td>

                      <td className="border-r border-slate-200 p-1">
                        <select
                          disabled={isLocked}
                          defaultValue={t.postApprovalStatus}
                          key={`stage-${t.id}-${t.postApprovalStatus}`}
                          onChange={(e) =>
                            handlePatch(t.id, {
                              postApprovalStatus: e.target.value,
                            })
                          }
                          className={`h-8 w-full rounded-md border px-1.5 text-[11px] font-bold ${stageCls}`}
                        >
                          {!stageChoices.some(
                            (o) => o.value === t.postApprovalStatus,
                          ) && (
                            <option value={t.postApprovalStatus}>
                              {t.postApprovalStatus.replaceAll("_", " ")}
                            </option>
                          )}
                          {stageChoices.map((s) => (
                            <option key={s.value} value={s.value}>
                              {s.label}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="border-r border-slate-200 p-1">
                        <input
                          disabled={isLocked}
                          defaultValue={t.description ?? ""}
                          key={`desc-${t.id}-${t.description ?? ""}`}
                          placeholder="Add brief / ref..."
                          onBlur={(e) => {
                            const val = e.target.value.trim();
                            if (val !== (t.description ?? "")) {
                              handlePatch(t.id, { description: val || null });
                            }
                          }}
                          className="h-8 w-full rounded border border-transparent bg-transparent px-2 text-xs text-slate-600 hover:border-slate-200 focus:border-blue-400 focus:bg-white focus:outline-none"
                        />
                      </td>

                      <td className="p-1">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleDuplicate(t)}
                            title="Duplicate to next day"
                            className="inline-flex h-7 w-7 items-center justify-center rounded text-slate-500 hover:bg-blue-50 hover:text-blue-600"
                          >
                            <FaCopy className="h-3 w-3" />
                          </button>
                          <Link
                            href={`/tasks/${t.id}`}
                            title="Open full task"
                            className="inline-flex h-7 w-7 items-center justify-center rounded text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          >
                            <FaArrowUpRightFromSquare className="h-3 w-3" />
                          </Link>
                          {canManageSheet && !isLocked && (
                            <button
                              type="button"
                              onClick={() => handleRemove(t)}
                              title="Remove from sheet"
                              className="inline-flex h-7 w-7 items-center justify-center rounded text-slate-400 hover:bg-red-50 hover:text-red-600"
                            >
                              <FaTrash className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}

              {/* Optional Multi-Row Batch Entry */}
              {batchRows.map((row, idx) => (
                <tr key={row.tempId} className="bg-emerald-50/40">
                  <td className="border-r border-slate-200 px-2 text-center text-[10px] font-bold text-emerald-700">
                    N{idx + 1}
                  </td>
                  <td className="border-r border-slate-200 p-1">
                    <input
                      type="date"
                      value={row.dueDate}
                      onChange={(e) =>
                        setBatchRows((prev) =>
                          prev.map((r) =>
                            r.tempId === row.tempId
                              ? { ...r, dueDate: e.target.value }
                              : r,
                          ),
                        )
                      }
                      className="h-8 w-full rounded border border-emerald-200 bg-white px-1 text-xs"
                    />
                  </td>
                  {selectedClientId === "ALL" && (
                    <td className="border-r border-slate-200 p-1">
                      <select
                        value={row.clientId}
                        onChange={(e) =>
                          setBatchRows((prev) =>
                            prev.map((r) =>
                              r.tempId === row.tempId
                                ? { ...r, clientId: e.target.value }
                                : r,
                            ),
                          )
                        }
                        className="h-8 w-full rounded border border-emerald-200 bg-white px-1 text-xs"
                      >
                        <option value="">General</option>
                        {clients.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.company}
                          </option>
                        ))}
                      </select>
                    </td>
                  )}
                  <td className="border-r border-slate-200 p-1">
                    <input
                      value={row.title}
                      onChange={(e) =>
                        setBatchRows((prev) =>
                          prev.map((r) =>
                            r.tempId === row.tempId
                              ? { ...r, title: e.target.value }
                              : r,
                          ),
                        )
                      }
                      placeholder="New deliverable title..."
                      className="h-8 w-full rounded border border-emerald-300 bg-white px-2 text-xs font-medium"
                    />
                  </td>
                  <td className="border-r border-slate-200 p-1">
                    <select
                      value={row.type}
                      onChange={(e) =>
                        setBatchRows((prev) =>
                          prev.map((r) =>
                            r.tempId === row.tempId
                              ? {
                                  ...r,
                                  type: e.target.value as SocialContentType,
                                }
                              : r,
                          ),
                        )
                      }
                      className="h-8 w-full rounded border border-emerald-200 bg-white px-1 text-xs"
                    >
                      {SOCIAL_TYPES.map((st) => (
                        <option key={st.value} value={st.value}>
                          {st.shortLabel}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="border-r border-slate-200 p-1">
                    <select
                      value={row.platform}
                      onChange={(e) =>
                        setBatchRows((prev) =>
                          prev.map((r) =>
                            r.tempId === row.tempId
                              ? { ...r, platform: e.target.value }
                              : r,
                          ),
                        )
                      }
                      className="h-8 w-full rounded border border-emerald-200 bg-white px-1 text-xs"
                    >
                      {SOCIAL_PLATFORMS.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="border-r border-slate-200 p-1">
                    <select
                      value={row.assigneeId}
                      onChange={(e) =>
                        setBatchRows((prev) =>
                          prev.map((r) =>
                            r.tempId === row.tempId
                              ? { ...r, assigneeId: e.target.value }
                              : r,
                          ),
                        )
                      }
                      className="h-8 w-full rounded border border-emerald-200 bg-white px-1 text-xs"
                    >
                      <option value="">Unassigned</option>
                      <RoleOptGroups roleGroups={roleGroups} />
                    </select>
                  </td>
                  <td className="border-r border-slate-200 p-1">
                    <select
                      value={row.priority}
                      onChange={(e) =>
                        setBatchRows((prev) =>
                          prev.map((r) =>
                            r.tempId === row.tempId
                              ? {
                                  ...r,
                                  priority: e.target.value as SocialPriority,
                                }
                              : r,
                          ),
                        )
                      }
                      className="h-8 w-full rounded border border-emerald-200 bg-white px-1 text-xs"
                    >
                      <option value="LOW">Low</option>
                      <option value="NORMAL">Normal</option>
                      <option value="HIGH">High</option>
                      <option value="URGENT">Urgent</option>
                    </select>
                  </td>
                  <td className="border-r border-slate-200 px-2 text-[11px] font-semibold text-emerald-700">
                    New Draft
                  </td>
                  <td className="border-r border-slate-200 p-1">
                    <input
                      value={row.description}
                      onChange={(e) =>
                        setBatchRows((prev) =>
                          prev.map((r) =>
                            r.tempId === row.tempId
                              ? { ...r, description: e.target.value }
                              : r,
                          ),
                        )
                      }
                      placeholder="Brief / notes..."
                      className="h-8 w-full rounded border border-emerald-200 bg-white px-2 text-xs"
                    />
                  </td>
                  <td className="p-1 text-center">
                    <button
                      type="button"
                      onClick={() =>
                        setBatchRows((prev) =>
                          prev.filter((r) => r.tempId !== row.tempId),
                        )
                      }
                      className="inline-flex h-7 w-7 items-center justify-center rounded text-red-500 hover:bg-red-50"
                      title="Discard draft row"
                    >
                      <FaTrash className="h-3 w-3" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Batch Save Bar */}
        {batchRows.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-emerald-200 bg-emerald-50 px-4 py-3">
            <span className="text-xs font-bold text-emerald-800">
              {batchRows.filter((r) => r.title.trim()).length} of{" "}
              {batchRows.length} draft rows ready to save
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setBatchRows([])}
                className="h-8 rounded-lg border border-slate-300 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Discard
              </button>
              <button
                type="button"
                onClick={saveBatchRows}
                disabled={isPending}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-emerald-600 px-4 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                <FaCheck className="h-3 w-3" />
                {isPending ? "Saving..." : "Save All New Rows"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
