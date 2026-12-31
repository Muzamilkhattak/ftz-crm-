"use client";

import { useMemo, useState, useTransition } from "react";
import {
  FaCalendarPlus,
  FaCopy,
  FaPlus,
  FaTrash,
  FaWandMagicSparkles,
  FaXmark,
} from "react-icons/fa6";
import {
  CREATIVE_ROLE_META,
  MONTHLY_TEMPLATES,
  SOCIAL_PLATFORMS,
  SOCIAL_TYPES,
  daysInMonthUTC,
  formatMonthKey,
  generateMonthlyPlanRows,
  getMonthLabel,
  groupUsersByCreativeRole,
  parseMonthKey,
  shiftMonthKey,
  type GeneratedCalendarRow,
  type MonthlyTemplateId,
  type SocialContentType,
  type SocialPriority,
  type TeamMemberLite,
} from "@/lib/smm";
import type { SocialTaskItem } from "./social-calendar-view";

type ClientOption = { id: string; company: string };

export function MonthlyCalendarBuilderModal({
  open,
  onClose,
  clients,
  users,
  allTasks,
  initialClientId,
  initialYear,
  initialMonth,
  onBulkCreate,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  clients: ClientOption[];
  users: TeamMemberLite[];
  allTasks: SocialTaskItem[];
  initialClientId: string;
  initialYear: number;
  initialMonth: number;
  onBulkCreate: (input: {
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
  onCreated: (clientId: string, year: number, month: number, count: number) => void;
}) {
  const roleGroups = useMemo(() => groupUsersByCreativeRole(users), [users]);

  const [clientId, setClientId] = useState<string>(
    initialClientId !== "ALL" ? initialClientId : clients[0]?.id ?? "",
  );
  const [monthKey, setMonthKey] = useState<string>(
    formatMonthKey(initialYear, initialMonth),
  );
  const [templateId, setTemplateId] =
    useState<MonthlyTemplateId>("standard_12_8");
  const [theme, setTheme] = useState<string>("");
  const [defaultTime, setDefaultTime] = useState<string>("10:00");
  const [platforms, setPlatforms] = useState<string[]>(["Instagram", "Facebook"]);
  const [designerId, setDesignerId] = useState<string>(
    roleGroups.designer[0]?.id ?? "",
  );
  const [editorId, setEditorId] = useState<string>(
    roleGroups.editor[0]?.id ?? "",
  );
  const [videographerId, setVideographerId] = useState<string>(
    roleGroups.videographer[0]?.id ?? "",
  );
  const [rows, setRows] = useState<GeneratedCalendarRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const { year, month } = parseMonthKey(monthKey);
  const monthLabel = getMonthLabel(year, month);
  const selectedClientName =
    clients.find((c) => c.id === clientId)?.company ?? "General";

  const prevMonthInfo = shiftMonthKey(year, month, -1);
  const prevMonthKey = formatMonthKey(prevMonthInfo.year, prevMonthInfo.month);
  const prevMonthTasks = allTasks.filter(
    (t) =>
      (clientId ? t.clientId === clientId : true) &&
      t.dueAt.slice(0, 7) === prevMonthKey,
  );

  function handleGenerate() {
    const generated = generateMonthlyPlanRows({
      year,
      month,
      templateId,
      clientName: selectedClientName,
      theme,
      platforms: platforms.length > 0 ? platforms : ["Instagram"],
      designerId,
      editorId,
      videographerId,
    });
    setRows(generated);
    setError(null);
  }

  function handleCopyFromPrevMonth() {
    if (prevMonthTasks.length === 0) {
      setError(
        `No tasks found for ${selectedClientName} in ${getMonthLabel(prevMonthInfo.year, prevMonthInfo.month)}.`,
      );
      return;
    }
    const maxDay = daysInMonthUTC(year, month);
    const copied: GeneratedCalendarRow[] = prevMonthTasks.map((t, i) => {
      const oldDay = Number(t.dueAt.slice(8, 10)) || 1;
      const clamped = Math.min(oldDay, maxDay);
      const date = `${formatMonthKey(year, month)}-${String(clamped).padStart(2, "0")}`;
      const type = (["POST", "REEL", "EDIT", "SHOOT"].includes(t.type)
        ? t.type
        : "POST") as SocialContentType;
      return {
        tempId: `copy-${i}-${t.id}`,
        date,
        title: t.title,
        type,
        platform: t.platform ?? "Instagram",
        assigneeId:
          t.assigneeId ??
          (type === "POST"
            ? designerId
            : type === "SHOOT"
              ? videographerId
              : editorId),
        priority: (["LOW", "NORMAL", "HIGH", "URGENT"].includes(t.priority)
          ? t.priority
          : "NORMAL") as SocialPriority,
        brief: t.description ?? "",
      };
    });
    setRows(copied.sort((a, b) => a.date.localeCompare(b.date)));
    setError(null);
  }

  function togglePlatform(p: string) {
    setPlatforms((prev) =>
      prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p],
    );
  }

  function addBlankRow() {
    setRows((prev) => [
      ...prev,
      {
        tempId: `manual-${Date.now()}-${prev.length}`,
        date: `${formatMonthKey(year, month)}-01`,
        title: `${selectedClientName} New Post`,
        type: "POST",
        platform: platforms[0] ?? "Instagram",
        assigneeId: designerId,
        priority: "NORMAL",
        brief: "",
      },
    ]);
  }

  function updateRow(
    tempId: string,
    patch: Partial<GeneratedCalendarRow>,
  ) {
    setRows((prev) =>
      prev.map((r) => (r.tempId === tempId ? { ...r, ...patch } : r)),
    );
  }

  function removeRow(tempId: string) {
    setRows((prev) => prev.filter((r) => r.tempId !== tempId));
  }

  function handleSubmit() {
    const validRows = rows.filter((r) => r.title.trim() && r.date.trim());
    if (validRows.length === 0) {
      setError("Generate a template or add at least one row with a title and date.");
      return;
    }
    setError(null);
    startTransition(async () => {
      try {
        const res = await onBulkCreate({
          clientId: clientId || null,
          groupName: monthLabel,
          defaultTime,
          rows: validRows.map((r) => ({
            title: r.title.trim(),
            type: r.type,
            platform: r.platform || null,
            clientId: clientId || null,
            assigneeId: r.assigneeId || null,
            dueDate: r.date,
            priority: r.priority,
            postApprovalStatus: "POST_TASK",
            description: r.brief.trim() || null,
            groupName: monthLabel,
          })),
        });
        setRows([]);
        onCreated(clientId || "ALL", year, month, res.count);
        onClose();
      } catch (e) {
        setError(
          e instanceof Error ? e.message : "Failed to create monthly calendar.",
        );
      }
    });
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Monthly Calendar Builder"
    >
      <div className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
              <FaCalendarPlus className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Monthly Calendar Builder
              </h2>
              <p className="text-xs text-slate-500">
                Create a separate monthly content plan for any client and auto-assign Graphic Designers &amp; Video Editors
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close builder"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-100"
          >
            <FaXmark className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          {/* Step 1: Client, Month, Template */}
          <div className="grid gap-4 rounded-2xl border border-slate-200 bg-slate-50/60 p-4 md:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Client *
              </label>
              <select
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold"
              >
                <option value="">General / Agency</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.company}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Month *
              </label>
              <input
                type="month"
                value={monthKey}
                onChange={(e) => setMonthKey(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Campaign / Prefix (Optional)
              </label>
              <input
                value={theme}
                onChange={(e) => setTheme(e.target.value)}
                placeholder={`e.g. ${selectedClientName} Winter`}
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Default Post Time
              </label>
              <input
                type="time"
                value={defaultTime}
                onChange={(e) => setDefaultTime(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
              />
            </div>
          </div>

          {/* Step 2: Team Defaults */}
          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-xl border border-pink-200 bg-pink-50/50 p-3">
              <label className="mb-1 block text-xs font-bold text-pink-800">
                Default Graphic Designer (Posts)
              </label>
              <select
                value={designerId}
                onChange={(e) => setDesignerId(e.target.value)}
                className="h-9 w-full rounded-lg border border-pink-200 bg-white px-2.5 text-xs font-medium"
              >
                <option value="">Unassigned (Draft)</option>
                <RoleOptGroups roleGroups={roleGroups} />
              </select>
            </div>
            <div className="rounded-xl border border-purple-200 bg-purple-50/50 p-3">
              <label className="mb-1 block text-xs font-bold text-purple-800">
                Default Video Editor (Reels &amp; Edits)
              </label>
              <select
                value={editorId}
                onChange={(e) => setEditorId(e.target.value)}
                className="h-9 w-full rounded-lg border border-purple-200 bg-white px-2.5 text-xs font-medium"
              >
                <option value="">Unassigned (Draft)</option>
                <RoleOptGroups roleGroups={roleGroups} />
              </select>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3">
              <label className="mb-1 block text-xs font-bold text-emerald-800">
                Default Videographer (Shoots)
              </label>
              <select
                value={videographerId}
                onChange={(e) => setVideographerId(e.target.value)}
                className="h-9 w-full rounded-lg border border-emerald-200 bg-white px-2.5 text-xs font-medium"
              >
                <option value="">Unassigned (Draft)</option>
                <RoleOptGroups roleGroups={roleGroups} />
              </select>
            </div>
          </div>

          {/* Step 3: Template & Platforms */}
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <div className="mb-2 text-xs font-bold text-slate-700">
                Choose Monthly Package Template
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {MONTHLY_TEMPLATES.map((tpl) => {
                  const active = templateId === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => setTemplateId(tpl.id)}
                      className={`rounded-xl border p-3 text-left transition ${
                        active
                          ? "border-blue-600 bg-blue-50 ring-2 ring-blue-200"
                          : "border-slate-200 bg-white hover:border-blue-300"
                      }`}
                    >
                      <div className="text-xs font-bold text-slate-900">
                        {tpl.name}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        {tpl.description}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col justify-between space-y-3 rounded-xl border border-slate-200 p-3">
              <div>
                <div className="mb-2 text-xs font-bold text-slate-700">
                  Platforms (rotated across posts)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {SOCIAL_PLATFORMS.map((p) => {
                    const selected = platforms.includes(p);
                    return (
                      <button
                        key={p}
                        type="button"
                        onClick={() => togglePlatform(p)}
                        className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                          selected
                            ? "border-blue-600 bg-blue-600 text-white"
                            : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                        }`}
                      >
                        {p}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleGenerate}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-3 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-700"
                >
                  <FaWandMagicSparkles className="h-3.5 w-3.5" />
                  Generate Plan
                </button>
                <button
                  type="button"
                  onClick={handleCopyFromPrevMonth}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  title={`Copy ${prevMonthTasks.length} tasks from ${getMonthLabel(prevMonthInfo.year, prevMonthInfo.month)}`}
                >
                  <FaCopy className="h-3 w-3" />
                  Copy Prev ({prevMonthTasks.length})
                </button>
              </div>
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700">
              {error}
            </div>
          )}

          {/* Step 4: Editable Preview Sheet */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-bold text-slate-900">
                Preview Sheet — {selectedClientName} · {monthLabel} ({rows.length}{" "}
                deliverables)
              </div>
              <button
                type="button"
                onClick={addBlankRow}
                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-100"
              >
                <FaPlus className="h-3 w-3" />
                Add Custom Row
              </button>
            </div>

            {rows.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm text-slate-500">
                Click <strong>Generate Plan</strong> (or{" "}
                <strong>Copy Prev</strong>) to fill the entire month in one click. You can edit every row before saving.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full min-w-[920px] text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-100 text-[11px] font-bold uppercase text-slate-600">
                    <tr className="h-9">
                      <th className="px-2">Date</th>
                      <th className="px-2">Deliverable Title</th>
                      <th className="px-2">Type</th>
                      <th className="px-2">Platform</th>
                      <th className="px-2">Assigned To</th>
                      <th className="px-2">Priority</th>
                      <th className="px-2">Brief / Notes</th>
                      <th className="w-10 px-2 text-center">Del</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {rows.map((r) => (
                      <tr key={r.tempId} className="hover:bg-blue-50/30">
                        <td className="p-1.5">
                          <input
                            type="date"
                            value={r.date}
                            onChange={(e) =>
                              updateRow(r.tempId, { date: e.target.value })
                            }
                            className="h-8 rounded-lg border border-slate-200 px-1.5 text-xs"
                          />
                        </td>
                        <td className="p-1.5">
                          <input
                            value={r.title}
                            onChange={(e) =>
                              updateRow(r.tempId, { title: e.target.value })
                            }
                            className="h-8 w-52 rounded-lg border border-slate-200 px-2 text-xs font-medium"
                          />
                        </td>
                        <td className="p-1.5">
                          <select
                            value={r.type}
                            onChange={(e) => {
                              const nextType = e.target.value as SocialContentType;
                              const suggested =
                                nextType === "POST"
                                  ? designerId
                                  : nextType === "SHOOT"
                                    ? videographerId
                                    : editorId;
                              updateRow(r.tempId, {
                                type: nextType,
                                assigneeId: r.assigneeId || suggested,
                              });
                            }}
                            className="h-8 rounded-lg border border-slate-200 bg-white px-1.5 text-xs"
                          >
                            {SOCIAL_TYPES.map((st) => (
                              <option key={st.value} value={st.value}>
                                {st.shortLabel}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="p-1.5">
                          <select
                            value={r.platform}
                            onChange={(e) =>
                              updateRow(r.tempId, { platform: e.target.value })
                            }
                            className="h-8 rounded-lg border border-slate-200 bg-white px-1.5 text-xs"
                          >
                            {SOCIAL_PLATFORMS.map((p) => (
                              <option key={p} value={p}>
                                {p}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="p-1.5">
                          <select
                            value={r.assigneeId}
                            onChange={(e) =>
                              updateRow(r.tempId, {
                                assigneeId: e.target.value,
                              })
                            }
                            className="h-8 max-w-[180px] rounded-lg border border-slate-200 bg-white px-1.5 text-xs"
                          >
                            <option value="">Unassigned</option>
                            <RoleOptGroups roleGroups={roleGroups} />
                          </select>
                        </td>
                        <td className="p-1.5">
                          <select
                            value={r.priority}
                            onChange={(e) =>
                              updateRow(r.tempId, {
                                priority: e.target.value as SocialPriority,
                              })
                            }
                            className="h-8 rounded-lg border border-slate-200 bg-white px-1.5 text-xs"
                          >
                            <option value="LOW">Low</option>
                            <option value="NORMAL">Normal</option>
                            <option value="HIGH">High</option>
                            <option value="URGENT">Urgent</option>
                          </select>
                        </td>
                        <td className="p-1.5">
                          <input
                            value={r.brief}
                            onChange={(e) =>
                              updateRow(r.tempId, { brief: e.target.value })
                            }
                            placeholder="Design/edit instructions..."
                            className="h-8 w-44 rounded-lg border border-slate-200 px-2 text-xs"
                          />
                        </td>
                        <td className="p-1.5 text-center">
                          <button
                            type="button"
                            onClick={() => removeRow(r.tempId)}
                            aria-label="Remove row"
                            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-red-500 hover:bg-red-50"
                          >
                            <FaTrash className="h-3 w-3" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-6 py-3.5">
          <div className="text-xs text-slate-600">
            Creates real CRM tasks linked to <strong>{selectedClientName}</strong>{" "}
            and sends one summary notification per assigned Designer/Editor.
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-10 rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-slate-700 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={isPending || rows.length === 0}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-blue-600 px-5 text-xs font-bold text-white shadow-sm hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <FaCalendarPlus className="h-3.5 w-3.5" />
              {isPending
                ? "Creating..."
                : `Create ${rows.length} Calendar Task${rows.length === 1 ? "" : "s"}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function RoleOptGroups({
  roleGroups,
}: {
  roleGroups: ReturnType<typeof groupUsersByCreativeRole>;
}) {
  const order = ["designer", "editor", "videographer", "smm", "other"] as const;
  return (
    <>
      {order.map((key) => {
        const list = roleGroups[key];
        if (list.length === 0) return null;
        return (
          <optgroup key={key} label={CREATIVE_ROLE_META[key].label}>
            {list.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
                {u.jobTitle ? ` · ${u.jobTitle}` : ""}
              </option>
            ))}
          </optgroup>
        );
      })}
    </>
  );
}
