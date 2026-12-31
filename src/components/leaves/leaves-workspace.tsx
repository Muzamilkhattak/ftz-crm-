"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  FaCalendarCheck,
  FaCalendarDays,
  FaCalendarMinus,
  FaCheck,
  FaClock,
  FaDownload,
  FaMagnifyingGlass,
  FaPaperPlane,
  FaTrash,
  FaUsers,
  FaXmark,
} from "react-icons/fa6";
import {
  LEAVE_STATUS_META,
  LEAVE_TYPE_OPTIONS,
  buildEmployeeLeaveSummaries,
  buildLeavesCsv,
  calculateLeaveDays,
  formatDaysLabel,
  getLeaveTypeMeta,
  type EmployeeLeaveLite,
  type LeaveRecordItem,
  type LeaveTypeValue,
} from "@/lib/leaves";

type TabKey = "pending" | "records" | "summary" | "my-leaves";

export function LeavesWorkspace({
  records,
  employees,
  currentUserId,
  canApprove,
  canApply,
  todayIso,
  currentYear,
  onApply,
  onDecide,
  onCancel,
}: {
  records: LeaveRecordItem[];
  employees: EmployeeLeaveLite[];
  currentUserId: string;
  canApprove: boolean;
  canApply: boolean;
  todayIso: string;
  currentYear: number;
  onApply: (input: {
    type: LeaveTypeValue;
    startDate: string;
    endDate: string;
    reason: string;
  }) => Promise<{ success?: boolean; error?: string }>;
  onDecide: (input: {
    leaveId: string;
    decision: "APPROVED" | "REJECTED";
    note?: string;
  }) => Promise<{ success?: boolean; error?: string }>;
  onCancel: (leaveId: string) => Promise<{ success?: boolean; error?: string }>;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [tab, setTab] = useState<TabKey>(canApprove ? "pending" : "my-leaves");
  const [toast, setToast] = useState<{ msg: string; isError?: boolean } | null>(
    null,
  );

  // Apply Form State
  const [type, setType] = useState<LeaveTypeValue>("CASUAL");
  const [startDate, setStartDate] = useState<string>(todayIso);
  const [endDate, setEndDate] = useState<string>(todayIso);
  const [reason, setReason] = useState<string>("");

  // Decision modal/inline note state
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [decisionNote, setDecisionNote] = useState<string>("");

  // Filters for Records / Summary
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [employeeFilter, setEmployeeFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [typeFilter, setTypeFilter] = useState<string>("ALL");
  const [search, setSearch] = useState<string>("");

  const effectiveEndDate = type === "HALF_DAY" ? startDate : endDate;

  let previewDays = 0;
  let previewError: string | null = null;
  try {
    previewDays = calculateLeaveDays(startDate, effectiveEndDate, type);
  } catch (e) {
    previewError = e instanceof Error ? e.message : "Invalid dates";
  }

  function showToast(msg: string, isError = false) {
    setToast({ msg, isError });
    setTimeout(() => {
      setToast((curr) => (curr?.msg === msg ? null : curr));
    }, 3500);
  }

  const pendingRequests = useMemo(
    () => records.filter((r) => r.status === "PENDING"),
    [records],
  );

  const myRecords = useMemo(
    () => records.filter((r) => r.userId === currentUserId),
    [records, currentUserId],
  );

  const summaries = useMemo(
    () => buildEmployeeLeaveSummaries(employees, records, selectedYear, todayIso),
    [employees, records, selectedYear, todayIso],
  );

  const onLeaveTodayList = useMemo(
    () => summaries.filter((s) => s.onLeaveToday),
    [summaries],
  );

  const mySummary = useMemo(
    () => summaries.find((s) => s.userId === currentUserId) ?? null,
    [summaries, currentUserId],
  );

  const totalApprovedDaysYear = useMemo(
    () => summaries.reduce((acc, s) => acc + s.totalApprovedDays, 0),
    [summaries],
  );

  const filteredRecords = useMemo(() => {
    const q = search.trim().toLowerCase();
    const yearPrefix = `${selectedYear}-`;
    return records.filter((r) => {
      if (
        !r.startDate.startsWith(yearPrefix) &&
        !r.endDate.startsWith(yearPrefix)
      ) {
        return false;
      }
      if (employeeFilter !== "ALL" && r.userId !== employeeFilter) return false;
      if (statusFilter !== "ALL" && r.status !== statusFilter) return false;
      if (typeFilter !== "ALL" && r.type !== typeFilter) return false;
      if (q) {
        const hay =
          `${r.userName} ${r.userJobTitle ?? ""} ${r.userTeamName ?? ""} ${r.reason} ${r.type}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [records, selectedYear, employeeFilter, statusFilter, typeFilter, search]);

  const yearOptions = useMemo(() => {
    const years = new Set<number>([currentYear, currentYear - 1, currentYear + 1]);
    for (const r of records) {
      years.add(Number(r.startDate.slice(0, 4)));
    }
    return Array.from(years).sort((a, b) => b - a);
  }, [records, currentYear]);

  function handleApplySubmit(e: React.FormEvent) {
    e.preventDefault();
    if (previewError) {
      showToast(previewError, true);
      return;
    }
    startTransition(async () => {
      const res = await onApply({
        type,
        startDate,
        endDate: effectiveEndDate,
        reason,
      });
      if (res.error) {
        showToast(res.error, true);
        return;
      }
      setReason("");
      showToast("Leave request submitted! CEO/Manager has been notified.");
      router.refresh();
    });
  }

  function handleDecision(leaveId: string, decision: "APPROVED" | "REJECTED", note?: string) {
    startTransition(async () => {
      const res = await onDecide({ leaveId, decision, note });
      if (res.error) {
        showToast(res.error, true);
        return;
      }
      setRejectingId(null);
      setDecisionNote("");
      showToast(
        decision === "APPROVED"
          ? "Leave approved and employee notified."
          : "Leave rejected and employee notified.",
      );
      router.refresh();
    });
  }

  function handleCancel(leaveId: string) {
    if (!confirm("Withdraw this pending leave request?")) return;
    startTransition(async () => {
      const res = await onCancel(leaveId);
      if (res.error) {
        showToast(res.error, true);
        return;
      }
      showToast("Pending leave request withdrawn.");
      router.refresh();
    });
  }

  function handleExportCsv() {
    const csv = buildLeavesCsv(filteredRecords);
    const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ftz-leave-records-${selectedYear}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      {/* Toast */}
      {toast && (
        <div
          role={toast.isError ? "alert" : "status"}
          className={`fixed bottom-6 right-6 z-50 rounded-xl border px-4 py-3 text-xs font-bold shadow-xl ${
            toast.isError
              ? "border-red-200 bg-red-600 text-white"
              : "border-emerald-200 bg-emerald-600 text-white"
          }`}
        >
          {toast.msg}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-3 text-3xl font-bold text-slate-900">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-white shadow-md">
              <FaCalendarMinus className="h-5 w-5" />
            </span>
            Leave Management
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {canApprove && !canApply
              ? "Review employee & manager leave requests, approve or reject with notes, and view every employee's complete leave record"
              : canApprove
                ? "Apply for your own leave, review employee requests, approve or reject with notes, and track complete leave records"
                : "Apply for leave and track your personal leave history and approval status"}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label className="text-xs font-bold text-slate-500">Year</label>
          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            aria-label="Select year"
            className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-800"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 shadow-sm">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-700">
            <FaClock className="h-3.5 w-3.5" />
            Pending Requests
          </div>
          <div className="mt-1.5 text-3xl font-bold tabular-nums text-amber-800">
            {canApprove
              ? pendingRequests.length
              : myRecords.filter((r) => r.status === "PENDING").length}
          </div>
        </div>

        <div className="rounded-2xl border border-purple-200 bg-purple-50 p-4 shadow-sm">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-purple-700">
            <FaCalendarDays className="h-3.5 w-3.5" />
            On Leave Today
          </div>
          <div className="mt-1.5 text-3xl font-bold tabular-nums text-purple-800">
            {onLeaveTodayList.length}
          </div>
        </div>

        <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4 shadow-sm">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-blue-700">
            <FaCalendarCheck className="h-3.5 w-3.5" />
            {canApply ? `My Approved (${selectedYear})` : `Employees (${selectedYear})`}
          </div>
          <div className="mt-1.5 text-3xl font-bold tabular-nums text-blue-800">
            {canApply ? (
              <>
                {mySummary?.totalApprovedDays ?? 0}
                <span className="ml-1 text-xs font-semibold">days</span>
              </>
            ) : (
              employees.length
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 shadow-sm">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
            <FaUsers className="h-3.5 w-3.5" />
            {canApprove ? `Team Approved (${selectedYear})` : "Total Requests"}
          </div>
          <div className="mt-1.5 text-3xl font-bold tabular-nums text-emerald-800">
            {canApprove ? totalApprovedDaysYear : myRecords.length}
            {canApprove && <span className="ml-1 text-xs font-semibold">days</span>}
          </div>
        </div>
      </div>

      {/* Who Is On Leave Today Strip */}
      {onLeaveTodayList.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-purple-200 bg-white px-4 py-3 shadow-sm">
          <span className="text-xs font-bold uppercase tracking-wide text-purple-700">
            On Leave Today ({todayIso}):
          </span>
          {onLeaveTodayList.map((s) => (
            <span
              key={s.userId}
              className="rounded-full border border-purple-200 bg-purple-50 px-3 py-1 text-xs font-semibold text-purple-800"
            >
              {s.name} · {s.jobTitle}
            </span>
          ))}
        </div>
      )}

      {/* Apply For Leave Form (hidden for CEO — CEO only reviews/approves) */}
      {canApply && (
      <form
        onSubmit={handleApplySubmit}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <FaPaperPlane className="h-4 w-4 text-blue-600" />
            Apply for Leave
          </h2>
          <span
            className={`rounded-full border px-3 py-1 text-xs font-bold ${
              previewError
                ? "border-red-200 bg-red-50 text-red-700"
                : "border-blue-200 bg-blue-50 text-blue-700"
            }`}
          >
            {previewError ? previewError : `Duration: ${formatDaysLabel(previewDays)}`}
          </span>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Leave Type *
            </label>
            <select
              value={type}
              onChange={(e) => {
                const next = e.target.value as LeaveTypeValue;
                setType(next);
                if (next === "HALF_DAY") setEndDate(startDate);
              }}
              className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium"
            >
              {LEAVE_TYPE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Start Date *
            </label>
            <input
              type="date"
              required
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                if (type === "HALF_DAY" || e.target.value > endDate) {
                  setEndDate(e.target.value);
                }
              }}
              className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              End Date *
            </label>
            <input
              type="date"
              required
              disabled={type === "HALF_DAY"}
              min={startDate}
              value={effectiveEndDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm disabled:bg-slate-100 disabled:text-slate-500"
            />
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={isPending || Boolean(previewError) || reason.trim().length < 3}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-bold text-white shadow-sm hover:bg-blue-700 disabled:opacity-40"
            >
              <FaPaperPlane className="h-3.5 w-3.5" />
              {isPending ? "Submitting..." : "Submit Request"}
            </button>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">
            Reason *
          </label>
          <textarea
            rows={2}
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Explain the reason for your leave request..."
            className="w-full rounded-xl border border-slate-200 p-3 text-sm"
          />
        </div>
      </form>
      )}

      {/* Tabs */}
      <div className="flex flex-nowrap gap-1.5 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm">
        {canApprove && (
          <>
            <button
              type="button"
              onClick={() => setTab("pending")}
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition sm:text-sm ${
                tab === "pending"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              Pending Approvals
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] tabular-nums ${
                  tab === "pending"
                    ? "bg-white/25 text-white"
                    : pendingRequests.length > 0
                      ? "bg-amber-100 text-amber-800"
                      : "bg-slate-200 text-slate-600"
                }`}
              >
                {pendingRequests.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setTab("summary")}
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition sm:text-sm ${
                tab === "summary"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              Employee Leave Record
            </button>
            <button
              type="button"
              onClick={() => setTab("records")}
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition sm:text-sm ${
                tab === "records"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              All Leave History
            </button>
          </>
        )}
        {canApply && (
          <button
            type="button"
            onClick={() => setTab("my-leaves")}
            className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition sm:text-sm ${
              tab === "my-leaves"
                ? "bg-blue-600 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            My Leaves ({myRecords.length})
          </button>
        )}
      </div>

      {/* TAB 1: PENDING APPROVALS (CEO / Manager) */}
      {canApprove && tab === "pending" && (
        <div className="space-y-3">
          {pendingRequests.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
              All caught up! No pending leave requests right now.
            </div>
          ) : (
            pendingRequests.map((req) => {
              const typeMeta = getLeaveTypeMeta(req.type);
              const isSelf = req.userId === currentUserId;
              const isRejecting = rejectingId === req.id;

              return (
                <div
                  key={req.id}
                  className="space-y-3 rounded-2xl border border-amber-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-base font-bold text-slate-900">
                          {req.userName}
                        </span>
                        <span className="text-xs font-medium text-slate-500">
                          {[req.userJobTitle, req.userTeamName]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${typeMeta.badgeClass}`}
                        >
                          {typeMeta.label}
                        </span>
                      </div>
                      <div className="text-xs font-semibold text-slate-700 tabular-nums">
                        {req.startDate}
                        {req.endDate !== req.startDate ? ` → ${req.endDate}` : ""} ·{" "}
                        <span className="text-blue-700">
                          {formatDaysLabel(req.daysCount)}
                        </span>
                      </div>
                      <p className="text-sm text-slate-600">{req.reason}</p>
                      <div className="text-[11px] text-slate-400">
                        Applied on {req.createdAt.slice(0, 10)}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {isSelf ? (
                        <span className="rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-600">
                          Cannot approve own leave
                        </span>
                      ) : (
                        <>
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleDecision(req.id, "APPROVED")}
                            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
                          >
                            <FaCheck className="h-3.5 w-3.5" />
                            Approve
                          </button>
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => {
                              setRejectingId(isRejecting ? null : req.id);
                              setDecisionNote("");
                            }}
                            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-4 text-xs font-bold text-red-700 hover:bg-red-100 disabled:opacity-50"
                          >
                            <FaXmark className="h-3.5 w-3.5" />
                            Reject
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {isRejecting && (
                    <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                      <input
                        value={decisionNote}
                        onChange={(e) => setDecisionNote(e.target.value)}
                        placeholder="Optional reason for rejecting..."
                        className="h-9 min-w-[220px] flex-1 rounded-lg border border-red-200 px-3 text-xs"
                      />
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() =>
                          handleDecision(req.id, "REJECTED", decisionNote)
                        }
                        className="h-9 rounded-lg bg-red-600 px-4 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-50"
                      >
                        Confirm Reject
                      </button>
                      <button
                        type="button"
                        onClick={() => setRejectingId(null)}
                        className="h-9 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 2: EMPLOYEE LEAVE RECORD SUMMARY (CEO / Manager) */}
      {canApprove && tab === "summary" && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-5 py-3">
            <h2 className="text-sm font-bold text-slate-900">
              Complete Employee Leave Record — {selectedYear}
            </h2>
            <span className="text-xs text-slate-500">
              Approved days counted by type for every active team member
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-100 text-[11px] font-bold uppercase text-slate-600">
                <tr className="h-10">
                  <th className="px-4">Employee</th>
                  <th className="px-3">Dept</th>
                  <th className="px-3 text-center">Approved</th>
                  <th className="px-3 text-center">Casual</th>
                  <th className="px-3 text-center">Sick</th>
                  <th className="px-3 text-center">Annual</th>
                  <th className="px-3 text-center">Half Day</th>
                  <th className="px-3 text-center">Emergency</th>
                  <th className="px-3 text-center">Unpaid</th>
                  <th className="px-3 text-center">Pending</th>
                  <th className="px-3 text-center">Rejected</th>
                  <th className="px-3 text-right">History</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {summaries.map((s) => (
                  <tr key={s.userId} className="h-12 hover:bg-slate-50">
                    <td className="px-4">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900">{s.name}</span>
                        {s.onLeaveToday && (
                          <span className="rounded-full bg-purple-100 px-2 py-0.5 text-[10px] font-bold text-purple-700">
                            Out Today
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500">{s.jobTitle}</div>
                    </td>
                    <td className="px-3 text-slate-600">{s.teamName}</td>
                    <td className="px-3 text-center font-extrabold tabular-nums text-emerald-700">
                      {s.totalApprovedDays}
                    </td>
                    <td className="px-3 text-center tabular-nums">{s.casualDays || "—"}</td>
                    <td className="px-3 text-center tabular-nums">{s.sickDays || "—"}</td>
                    <td className="px-3 text-center tabular-nums">{s.annualDays || "—"}</td>
                    <td className="px-3 text-center tabular-nums">{s.halfDays || "—"}</td>
                    <td className="px-3 text-center tabular-nums">{s.emergencyDays || "—"}</td>
                    <td className="px-3 text-center tabular-nums">{s.unpaidDays || "—"}</td>
                    <td className="px-3 text-center tabular-nums text-amber-700 font-semibold">
                      {s.pendingCount > 0 ? `${s.pendingCount} (${s.pendingDays}d)` : "—"}
                    </td>
                    <td className="px-3 text-center tabular-nums text-red-600">
                      {s.rejectedCount || "—"}
                    </td>
                    <td className="px-3 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setEmployeeFilter(s.userId);
                          setStatusFilter("ALL");
                          setTab("records");
                        }}
                        className="rounded-lg bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-700 hover:bg-blue-100"
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: ALL LEAVE RECORDS (CEO / Manager) */}
      {canApprove && tab === "records" && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <FaMagnifyingGlass className="pointer-events-none absolute left-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search member or reason..."
                  className="h-8 w-48 rounded-lg border border-slate-200 bg-slate-50 pl-7 pr-2 text-xs"
                />
              </div>
              <select
                value={employeeFilter}
                onChange={(e) => setEmployeeFilter(e.target.value)}
                aria-label="Filter by employee"
                className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs"
              >
                <option value="ALL">All Employees</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name}
                  </option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter by status"
                className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs"
              >
                <option value="ALL">All Statuses</option>
                <option value="PENDING">Pending</option>
                <option value="APPROVED">Approved</option>
                <option value="REJECTED">Rejected</option>
              </select>
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                aria-label="Filter by leave type"
                className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs"
              >
                <option value="ALL">All Types</option>
                {LEAVE_TYPE_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.shortLabel}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-bold text-emerald-700 hover:bg-emerald-100"
            >
              <FaDownload className="h-3 w-3" />
              Export CSV
            </button>
          </div>

          <LeaveTable
            rows={filteredRecords}
            showEmployee
            currentUserId={currentUserId}
            isPending={isPending}
            onCancel={handleCancel}
          />
        </div>
      )}

      {/* TAB 4: MY LEAVES (Manager / Team Lead / Member) */}
      {canApply && tab === "my-leaves" && (
        <div className="space-y-4">
          {mySummary && (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
              {[
                { label: "Total Approved", val: mySummary.totalApprovedDays, cls: "text-emerald-700" },
                { label: "Casual", val: mySummary.casualDays, cls: "text-blue-700" },
                { label: "Sick", val: mySummary.sickDays, cls: "text-rose-700" },
                { label: "Annual", val: mySummary.annualDays, cls: "text-emerald-700" },
                { label: "Half Day", val: mySummary.halfDays, cls: "text-amber-700" },
                { label: "Unpaid", val: mySummary.unpaidDays, cls: "text-slate-700" },
              ].map((b) => (
                <div
                  key={b.label}
                  className="rounded-xl border border-slate-200 bg-white p-3 text-center shadow-sm"
                >
                  <div className="text-[11px] font-semibold text-slate-500">
                    {b.label}
                  </div>
                  <div className={`mt-1 text-xl font-bold tabular-nums ${b.cls}`}>
                    {b.val}
                  </div>
                </div>
              ))}
            </div>
          )}

          <LeaveTable
            rows={myRecords}
            showEmployee={false}
            currentUserId={currentUserId}
            isPending={isPending}
            onCancel={handleCancel}
          />
        </div>
      )}
    </div>
  );
}

function LeaveTable({
  rows,
  showEmployee,
  currentUserId,
  isPending,
  onCancel,
}: {
  rows: LeaveRecordItem[];
  showEmployee: boolean;
  currentUserId: string;
  isPending: boolean;
  onCancel: (id: string) => void;
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[780px] text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-100 text-[11px] font-bold uppercase text-slate-600">
            <tr className="h-10">
              {showEmployee && <th className="px-4">Employee</th>}
              <th className="px-3">Type</th>
              <th className="px-3">Dates</th>
              <th className="px-3 text-center">Days</th>
              <th className="px-3">Reason</th>
              <th className="px-3">Status</th>
              <th className="px-3">Decision / Note</th>
              <th className="px-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={showEmployee ? 8 : 7}
                  className="px-4 py-10 text-center text-sm text-slate-500"
                >
                  No leave records found.
                </td>
              </tr>
            ) : (
              rows.map((r) => {
                const typeMeta = getLeaveTypeMeta(r.type);
                const statusMeta = LEAVE_STATUS_META[r.status];
                const canWithdraw =
                  r.userId === currentUserId && r.status === "PENDING";

                return (
                  <tr key={r.id} className="hover:bg-slate-50">
                    {showEmployee && (
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900">
                          {r.userName}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {[r.userJobTitle, r.userTeamName]
                            .filter(Boolean)
                            .join(" · ")}
                        </div>
                      </td>
                    )}
                    <td className="px-3 py-3">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${typeMeta.badgeClass}`}
                      >
                        {typeMeta.shortLabel}
                      </span>
                    </td>
                    <td className="px-3 py-3 tabular-nums font-medium text-slate-700">
                      {r.startDate}
                      {r.endDate !== r.startDate ? ` → ${r.endDate}` : ""}
                    </td>
                    <td className="px-3 py-3 text-center font-bold tabular-nums text-slate-900">
                      {r.daysCount}
                    </td>
                    <td className="max-w-[220px] px-3 py-3 text-slate-600">
                      <p className="line-clamp-2">{r.reason}</p>
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${statusMeta.badgeClass}`}
                      >
                        {statusMeta.label}
                      </span>
                    </td>
                    <td className="max-w-[200px] px-3 py-3 text-[11px] text-slate-600">
                      {r.decidedByName ? (
                        <div>
                          <div className="font-semibold text-slate-800">
                            {r.decidedByName}
                          </div>
                          {r.rejectionReason && (
                            <div className="text-slate-500">
                              {r.rejectionReason}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-400">Awaiting review</span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right">
                      {canWithdraw ? (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => onCancel(r.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-bold text-red-700 hover:bg-red-100 disabled:opacity-50"
                        >
                          <FaTrash className="h-2.5 w-2.5" />
                          Withdraw
                        </button>
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
