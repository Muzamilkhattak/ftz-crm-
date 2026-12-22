"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  FaChartColumn,
  FaFileCsv,
  FaFileExcel,
  FaFilePdf,
} from "react-icons/fa6";
import { exportReportCsv } from "@/lib/csv";
import { Button } from "@/components/ui/button";

export type MemberReportRow = {
  userId: string;
  name: string;
  jobTitle: string | null;
  department: string | null;
  total: number;
  approved: number;
  progressPercent: number;
  due: number;
  onTime: number;
  onTimePercent: number | null;
  missed: number;
  revisionRounds: number;
  workload: number;
};

export type ClientReportRow = {
  clientId: string;
  company: string;
  status: string;
  total: number;
  approved: number;
  progressPercent: number;
  due: number;
  onTime: number;
  onTimePercent: number | null;
  missed: number;
  revisionRounds: number;
};

export function ReportsView({
  weeklyRows,
  monthlyRows,
  weeklyClientRows = [],
  monthlyClientRows = [],
  customRows = [],
  customClientRows = [],
  initialFrom = "",
  initialTo = "",
  hasCustomRange = false,
}: {
  weeklyRows: MemberReportRow[];
  monthlyRows: MemberReportRow[];
  weeklyClientRows?: ClientReportRow[];
  monthlyClientRows?: ClientReportRow[];
  customRows?: MemberReportRow[];
  customClientRows?: ClientReportRow[];
  initialFrom?: string;
  initialTo?: string;
  hasCustomRange?: boolean;
}) {
  const router = useRouter();
  const [period, setPeriod] = useState<"weekly" | "monthly" | "custom">(
    hasCustomRange ? "custom" : "weekly",
  );
  const [fromDate, setFromDate] = useState(initialFrom);
  const [toDate, setToDate] = useState(initialTo);

  const rows =
    period === "custom" && hasCustomRange
      ? customRows
      : period === "monthly"
        ? monthlyRows
        : weeklyRows;
  const clientRows =
    period === "custom" && hasCustomRange
      ? customClientRows
      : period === "monthly"
        ? monthlyClientRows
        : weeklyClientRows;

  function applyCustomRange(e: React.FormEvent) {
    e.preventDefault();
    if (!fromDate || !toDate) return;
    setPeriod("custom");
    router.push(`/reports?from=${fromDate}&to=${toDate}`);
  }

  function handleDownloadCsv(forExcel = false) {
    const csv = exportReportCsv(
      rows.map((r) => ({
        person: r.name,
        due: r.due,
        onTime: r.onTime,
        onTimePercent: r.onTimePercent !== null ? `${r.onTimePercent}%` : "—",
        missed: r.missed,
        revisionRounds: r.revisionRounds,
      })),
    );
    const bom = forExcel ? "\uFEFF" : "";
    const blob = new Blob([bom + csv], {
      type: forExcel
        ? "application/vnd.ms-excel;charset=utf-8;"
        : "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ftz-crm-${period}-report.${forExcel ? "xls" : "csv"}`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handlePrintPdf() {
    window.print();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <h1 className="flex items-center gap-3 text-2xl font-bold text-slate-900">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
            <FaChartColumn className="h-5 w-5" />
          </span>
          Reports &amp; Exports
        </h1>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant={period === "weekly" ? "default" : "outline"}
            onClick={() => setPeriod("weekly")}
          >
            Weekly
          </Button>
          <Button
            type="button"
            size="sm"
            variant={period === "monthly" ? "default" : "outline"}
            onClick={() => setPeriod("monthly")}
          >
            Monthly
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => handleDownloadCsv(false)}
          >
            <FaFileCsv className="mr-1.5 h-3.5 w-3.5" />
            CSV / Sheets
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => handleDownloadCsv(true)}
          >
            <FaFileExcel className="mr-1.5 h-3.5 w-3.5 text-emerald-600" />
            Excel
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={handlePrintPdf}
          >
            <FaFilePdf className="mr-1.5 h-3.5 w-3.5 text-red-600" />
            PDF / Print
          </Button>
        </div>
      </div>

      {/* Custom Date Range Picker */}
      <form
        onSubmit={applyCustomRange}
        className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm print:hidden"
      >
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">
            From Date
          </label>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 px-3 text-xs"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">
            To Date
          </label>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 px-3 text-xs"
          />
        </div>
        <Button type="submit" size="sm">
          Apply Range
        </Button>
        {hasCustomRange && (
          <span className="text-xs font-medium text-blue-600">
            Showing custom range: {initialFrom} → {initialTo}
          </span>
        )}
      </form>

      {/* Bar Chart per Member */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-bold text-slate-900">
          On-time % by member (
          {period === "custom" && hasCustomRange
            ? `${initialFrom} to ${initialTo}`
            : period === "weekly"
              ? "Last 7 days"
              : "This month"}
          )
        </h2>
        {rows.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">
            No member task data in this period yet.
          </p>
        ) : (
          <div className="mt-5 flex h-44 items-end gap-4 overflow-x-auto pb-2">
            {rows.map((r) => {
              const pct = r.onTimePercent ?? 0;
              return (
                <div
                  key={r.userId}
                  className="flex min-w-[72px] flex-1 flex-col items-center gap-1.5"
                >
                  <span className="text-xs font-semibold tabular-nums">
                    {r.onTimePercent !== null ? `${r.onTimePercent}%` : "—"}
                  </span>
                  <div className="flex h-28 w-full max-w-[48px] items-end rounded-lg border border-slate-200 bg-slate-50 p-1">
                    <div
                      className="w-full rounded bg-blue-600 transition-all duration-300"
                      style={{ height: `${pct}%` }}
                    />
                  </div>
                  <span className="max-w-[80px] truncate text-xs font-medium">
                    {r.name}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Member Metrics Table */}
      <section className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
            <tr className="h-10">
              <th className="px-4">Member</th>
              <th className="px-4">Department</th>
              <th className="px-4">Progress %</th>
              <th className="px-4">Due</th>
              <th className="px-4">On time</th>
              <th className="px-4">On-time %</th>
              <th className="px-4">Missed</th>
              <th className="px-4">Revisions</th>
              <th className="px-4">Workload</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r) => (
              <tr key={r.userId} className="h-12 hover:bg-slate-50">
                <td className="px-4 font-semibold text-slate-900">
                  {r.name}
                  {r.jobTitle && (
                    <div className="text-[11px] font-normal text-slate-500">
                      {r.jobTitle}
                    </div>
                  )}
                </td>
                <td className="px-4 text-xs text-slate-600">
                  {r.department ?? "—"}
                </td>
                <td className="px-4">
                  <div className="flex items-center gap-2">
                    <div className="h-2 w-16 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-emerald-500"
                        style={{ width: `${r.progressPercent}%` }}
                      />
                    </div>
                    <span className="text-xs font-semibold tabular-nums">
                      {r.progressPercent}%
                    </span>
                  </div>
                </td>
                <td className="px-4 tabular-nums">{r.due}</td>
                <td className="px-4 tabular-nums">{r.onTime}</td>
                <td className="px-4 tabular-nums">
                  {r.onTimePercent !== null ? `${r.onTimePercent}%` : "—"}
                </td>
                <td className="px-4 tabular-nums">{r.missed}</td>
                <td className="px-4 tabular-nums">{r.revisionRounds}</td>
                <td className="px-4 tabular-nums">{r.workload}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Client-wise Reports */}
      <section className="space-y-3">
        <h2 className="text-base font-bold text-slate-900">
          Client-wise Performance (
          {period === "custom" && hasCustomRange
            ? `${initialFrom} to ${initialTo}`
            : period === "weekly"
              ? "Weekly"
              : "Monthly"}
          )
        </h2>

        {clientRows.length === 0 ? (
          <p className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
            No client delivery data in this period yet.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr className="h-10">
                  <th className="px-4">Client</th>
                  <th className="px-4">Status</th>
                  <th className="px-4">Progress %</th>
                  <th className="px-4">Tasks due</th>
                  <th className="px-4">On time</th>
                  <th className="px-4">On-time %</th>
                  <th className="px-4">Missed</th>
                  <th className="px-4">Revisions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {clientRows.map((c) => (
                  <tr key={c.clientId} className="h-12 hover:bg-slate-50">
                    <td className="px-4 font-semibold">
                      <Link
                        href={`/clients/${c.clientId}?tab=reports`}
                        className="text-slate-900 hover:text-blue-600 hover:underline"
                      >
                        {c.company}
                      </Link>
                    </td>
                    <td className="px-4 text-xs">{c.status}</td>
                    <td className="px-4">
                      <div className="flex items-center gap-2">
                        <div className="h-2 w-16 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-blue-600"
                            style={{ width: `${c.progressPercent}%` }}
                          />
                        </div>
                        <span className="text-xs font-semibold tabular-nums">
                          {c.progressPercent}% ({c.approved}/{c.total})
                        </span>
                      </div>
                    </td>
                    <td className="px-4 tabular-nums">{c.due}</td>
                    <td className="px-4 tabular-nums">{c.onTime}</td>
                    <td className="px-4 tabular-nums">
                      {c.onTimePercent !== null ? `${c.onTimePercent}%` : "—"}
                    </td>
                    <td className="px-4 tabular-nums">{c.missed}</td>
                    <td className="px-4 tabular-nums">{c.revisionRounds}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
