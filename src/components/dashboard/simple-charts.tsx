"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import type { MemberReportRow } from "@/server/dashboard/ceo-live";

/* ──────────────────────────────────────────────────────────
   1. Simple Grouped Bar Chart (Created vs Completed Tasks)
   ────────────────────────────────────────────────────────── */
export function SimpleBarChart({
  data,
  title = "Tasks Overview",
  subtitle = "Created vs completed across the selected period",
}: {
  data: Array<{ month: string; revenue: number; previous: number }>;
  title?: string;
  subtitle?: string;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const maxVal = Math.max(
    ...data.map((d) => Math.max(d.revenue, d.previous)),
    1,
  );
  const gridSteps = [1, 0.75, 0.5, 0.25, 0];

  return (
    <div className="fx-tracing-outline rounded-2xl border border-[var(--border)] bg-white p-6 shadow-sm">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">{title}</h2>
          <p className="text-xs text-slate-500">{subtitle}</p>
        </div>
        <div className="flex items-center gap-4 text-xs font-semibold text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-slate-300" />
            Created
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-[var(--fx-accent)]" />
            Completed
          </span>
        </div>
      </div>

      {data.length === 0 ? (
        <div className="flex h-[240px] items-center justify-center text-sm text-slate-400">
          No data for this period
        </div>
      ) : (
        <div className="relative h-[250px] pt-4">
          {/* Y-axis gridlines */}
          <div className="pointer-events-none absolute inset-x-0 top-4 bottom-8 flex flex-col justify-between">
            {gridSteps.map((step) => (
              <div key={step} className="flex items-center gap-2">
                <span className="w-7 text-right text-[10px] font-medium text-slate-400">
                  {Math.round(maxVal * step)}
                </span>
                <div className="h-px flex-1 border-b border-dashed border-slate-200" />
              </div>
            ))}
          </div>

          {/* Bars */}
          <div className="relative ml-9 flex h-[calc(100%-2rem)] items-end justify-around gap-2 px-1">
            {data.map((item, idx) => {
              const createdPct = Math.round((item.previous / maxVal) * 100);
              const donePct = Math.round((item.revenue / maxVal) * 100);
              const isHover = hoverIdx === idx;

              return (
                <div
                  key={`${item.month}-${idx}`}
                  onMouseEnter={() => setHoverIdx(idx)}
                  onMouseLeave={() => setHoverIdx(null)}
                  className="relative flex h-full flex-1 flex-col items-center justify-end"
                >
                  {isHover && (
                    <div className="pointer-events-none absolute -top-2 z-10 -translate-y-full whitespace-nowrap rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium text-white shadow-lg">
                      <div className="font-bold">{item.month}</div>
                      <div className="text-slate-300">
                        Created: {item.previous}
                      </div>
                      <div className="text-sky-300">
                        Completed: {item.revenue}
                      </div>
                    </div>
                  )}

                  <div className="flex h-full w-full max-w-[52px] items-end justify-center gap-1.5">
                    <div
                      className={cn(
                        "w-1/2 rounded-t-md bg-slate-300 transition-all duration-500",
                        isHover && "bg-slate-400",
                      )}
                      style={{
                        height: `${item.previous > 0 ? Math.max(createdPct, 4) : 0}%`,
                      }}
                    />
                    <div
                      className={cn(
                        "w-1/2 rounded-t-md bg-[var(--fx-accent)] transition-all duration-500",
                        isHover && "brightness-110",
                      )}
                      style={{
                        height: `${item.revenue > 0 ? Math.max(donePct, 4) : 0}%`,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* X-axis labels */}
          <div className="ml-9 mt-2 flex items-center justify-around gap-2 px-1">
            {data.map((item, idx) => (
              <span
                key={`lbl-${item.month}-${idx}`}
                className={cn(
                  "flex-1 truncate text-center text-[11px] font-medium transition-colors",
                  hoverIdx === idx
                    ? "font-bold text-[var(--fx-accent)]"
                    : "text-slate-500",
                )}
              >
                {item.month}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* ──────────────────────────────────────────────────────────
   2. Simple Pie / Donut Chart (Task Status Distribution)
   ────────────────────────────────────────────────────────── */
export function SimplePieChart({
  data,
  title = "Task Status Breakdown",
  subtitle = "Distribution by current status",
}: {
  data: Array<{ stage: string; count: number; color: string }>;
  title?: string;
  subtitle?: string;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const total = data.reduce((sum, d) => sum + d.count, 0);

  const size = 200;
  const stroke = 34;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;

  let cumulativeOffset = 0;

  return (
    <div className="fx-tracing-outline rounded-2xl border border-[var(--border)] bg-white p-6 shadow-sm">
      <div className="mb-5">
        <h2 className="text-lg font-bold text-slate-900">{title}</h2>
        <p className="text-xs text-slate-500">{subtitle}</p>
      </div>

      {total === 0 ? (
        <div className="flex h-[240px] items-center justify-center text-sm text-slate-400">
          No tasks to display yet
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center gap-6 sm:flex-row">
          {/* SVG Donut / Pie */}
          <div className="relative h-[200px] w-[200px] shrink-0">
            <svg
              viewBox={`0 0 ${size} ${size}`}
              className="h-full w-full -rotate-90"
            >
              <circle
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke="#f1f5f9"
                strokeWidth={stroke}
              />
              {data.map((slice, idx) => {
                const fraction = slice.count / total;
                const dash = fraction * circumference;
                const gap = circumference - dash;
                const offset = -cumulativeOffset;
                cumulativeOffset += dash;
                const isHover = hoverIdx === idx;

                return (
                  <circle
                    key={slice.stage}
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    stroke={slice.color}
                    strokeWidth={isHover ? stroke + 6 : stroke}
                    strokeDasharray={`${dash} ${gap}`}
                    strokeDashoffset={offset}
                    className="cursor-pointer transition-all duration-300"
                    onMouseEnter={() => setHoverIdx(idx)}
                    onMouseLeave={() => setHoverIdx(null)}
                  />
                );
              })}
            </svg>

            {/* Center label */}
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              {hoverIdx !== null && data[hoverIdx] ? (
                <>
                  <span className="text-2xl font-bold text-slate-900">
                    {data[hoverIdx].count}
                  </span>
                  <span className="max-w-[90px] truncate text-[11px] font-semibold text-slate-500">
                    {data[hoverIdx].stage}
                  </span>
                </>
              ) : (
                <>
                  <span className="text-3xl font-bold text-slate-900">
                    {total}
                  </span>
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    Total Tasks
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Clean Legend */}
          <ul className="w-full max-w-[260px] space-y-2.5">
            {data.map((slice, idx) => {
              const pct = Math.round((slice.count / total) * 100);
              const isHover = hoverIdx === idx;
              return (
                <li
                  key={slice.stage}
                  onMouseEnter={() => setHoverIdx(idx)}
                  onMouseLeave={() => setHoverIdx(null)}
                  className={cn(
                    "flex cursor-pointer items-center justify-between gap-3 rounded-lg px-2.5 py-1.5 text-sm transition",
                    isHover ? "bg-slate-100" : "hover:bg-slate-50",
                  )}
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-3 w-3 shrink-0 rounded-full"
                      style={{ backgroundColor: slice.color }}
                    />
                    <span className="font-medium text-slate-700">
                      {slice.stage}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-bold text-slate-900">
                      {slice.count}
                    </span>
                    <span className="w-9 text-right font-semibold text-slate-400">
                      {pct}%
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

/* ──────────────────────────────────────────────────────────
   3. Simple Horizontal Bar Chart (Team Performance)
   ────────────────────────────────────────────────────────── */
export function SimpleMemberBarChart({
  members,
}: {
  members: MemberReportRow[];
}) {
  const top = members.slice(0, 8);
  const maxAssigned = Math.max(...top.map((m) => m.assigned), 1);

  return (
    <div className="fx-tracing-outline rounded-2xl border border-[var(--border)] bg-white p-6 shadow-sm">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Team Workload &amp; Completion Chart
          </h2>
          <p className="text-xs text-slate-500">
            Assigned vs completed tasks per member
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs font-semibold text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
            Completed
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-blue-200" />
            Pending / Active
          </span>
        </div>
      </div>

      {top.length === 0 ? (
        <div className="py-8 text-center text-sm text-slate-400">
          No member data yet
        </div>
      ) : (
        <div className="space-y-3">
          {top.map((m) => {
            const totalPct = (m.assigned / maxAssigned) * 100;
            const donePct = (m.completed / maxAssigned) * 100;
            return (
              <div key={m.id} className="grid grid-cols-[140px_1fr_70px] items-center gap-3 text-sm">
                <div className="truncate font-semibold text-slate-800">
                  {m.name}
                </div>
                <div className="relative h-5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="absolute inset-y-0 left-0 rounded-full bg-blue-200 transition-all duration-500"
                    style={{ width: `${totalPct}%` }}
                  />
                  <div
                    className="absolute inset-y-0 left-0 rounded-full bg-emerald-500 transition-all duration-500"
                    style={{ width: `${donePct}%` }}
                  />
                </div>
                <div className="text-right text-xs font-bold text-slate-600">
                  {m.completed}/{m.assigned}{" "}
                  <span className="text-slate-400">({m.completionPct}%)</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
