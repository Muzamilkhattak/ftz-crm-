"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  FaCircleCheck,
  FaClock,
  FaRightFromBracket,
  FaRightToBracket,
} from "react-icons/fa6";
import { Button } from "@/components/ui/button";

const SHIFT_TARGET_MS = 8 * 60 * 60 * 1000; // 10:00 AM - 6:00 PM PKT (8h)

function formatTimer(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return [h, m, s].map((v) => String(v).padStart(2, "0")).join(":");
}

function formatShort(ms: number): string {
  const totalMin = Math.max(0, Math.floor(ms / 60_000));
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h === 0) return `${m}m`;
  return `${h}h ${m}m`;
}

export function ShiftAttendanceCard({
  dateKey,
  status,
  checkInAtIso,
  checkOutAtIso,
  checkInTimeLabel,
  checkOutTimeLabel,
  wifiBlockedReason,
  onCheckIn,
  onCheckOut,
}: {
  dateKey: string;
  status: "PRESENT" | "LATE" | null;
  checkInAtIso: string | null;
  checkOutAtIso: string | null;
  checkInTimeLabel: string | null;
  checkOutTimeLabel: string | null;
  wifiBlockedReason?: string | null;
  onCheckIn: () => Promise<{ ok: boolean; error?: string }>;
  onCheckOut: () => Promise<{ ok: boolean; error?: string }>;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [error, setError] = useState<string | null>(null);

  const isRunning = Boolean(checkInAtIso && !checkOutAtIso);
  const isCompleted = Boolean(checkInAtIso && checkOutAtIso);

  useEffect(() => {
    if (!isRunning) return;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [isRunning]);

  const elapsedMs = checkInAtIso
    ? Math.max(
        0,
        (checkOutAtIso ? Date.parse(checkOutAtIso) : nowMs) -
          Date.parse(checkInAtIso),
      )
    : 0;
  const progressPct = Math.min(100, Math.round((elapsedMs / SHIFT_TARGET_MS) * 100));

  function handleCheckIn() {
    setError(null);
    startTransition(async () => {
      try {
        const res = await onCheckIn();
        if (!res.ok) {
          setError(res.error ?? "Could not check in.");
          return;
        }
        setNowMs(Date.now());
        window.dispatchEvent(new Event("crm:data-updated"));
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not check in.");
      }
    });
  }

  function handleCheckOut() {
    if (!confirm("End today's shift and check out now?")) return;
    setError(null);
    startTransition(async () => {
      try {
        const res = await onCheckOut();
        if (!res.ok) {
          setError(res.error ?? "Could not check out.");
          return;
        }
        setNowMs(Date.now());
        window.dispatchEvent(new Event("crm:data-updated"));
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not check out.");
      }
    });
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      {wifiBlockedReason && (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-semibold text-amber-800"
        >
          {wifiBlockedReason}
        </div>
      )}
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between lg:gap-6">
        {/* Left: Status & Timestamps */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-base font-bold text-slate-900">
              Today&apos;s Shift ({dateKey})
            </span>
            {status && (
              <span
                className="rounded-full px-2.5 py-0.5 text-xs font-bold"
                style={
                  status === "LATE"
                    ? { backgroundColor: "#FCE8DB", color: "#8F3A0A" }
                    : { backgroundColor: "#E5F2E0", color: "#27601A" }
                }
              >
                {status === "LATE" ? "Late" : "Present"}
              </span>
            )}
            {isRunning && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
                Timer Running
              </span>
            )}
          </div>

          <p className="text-xs text-slate-500">
            Office hours: <strong>10:00 AM – 6:00 PM PKT</strong> (Late after 10:30 AM)
          </p>

          <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-slate-700">
            <span>
              <strong>Check-in:</strong>{" "}
              <span className="tabular-nums">{checkInTimeLabel ?? "Not yet"}</span>
            </span>
            <span>
              <strong>Check-out:</strong>{" "}
              <span className="tabular-nums">{checkOutTimeLabel ?? "—"}</span>
            </span>
          </div>
        </div>

        {/* Center: Live Shift Timer */}
        <div className="flex flex-col items-center rounded-2xl border border-slate-200 bg-slate-50 px-6 py-4">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <FaClock className="h-3 w-3 text-blue-600" />
            {isCompleted
              ? "Total Shift Time"
              : isRunning
                ? "Active Shift Timer"
                : "Shift Timer"}
          </div>
          <div
            className={`mt-1 font-mono text-3xl font-extrabold tabular-nums tracking-tight ${
              isRunning
                ? "text-emerald-700"
                : isCompleted
                  ? "text-blue-700"
                  : "text-slate-400"
            }`}
          >
            {checkInAtIso ? formatTimer(elapsedMs) : "00:00:00"}
          </div>
          {checkInAtIso && (
            <div className="mt-2 w-44">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    isRunning ? "bg-emerald-500" : "bg-blue-600"
                  }`}
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <div className="mt-1 text-center text-[10px] font-semibold text-slate-500">
                {formatShort(elapsedMs)} / 8h shift ({progressPct}%)
              </div>
            </div>
          )}
        </div>

        {/* Right: Single-Click Action Button */}
        <div className="flex w-full flex-col items-stretch gap-2 lg:w-auto lg:items-end">
          {!checkInAtIso && (
            <Button
              type="button"
              size="lg"
              disabled={isPending || Boolean(wifiBlockedReason)}
              onClick={handleCheckIn}
              className="h-12 rounded-xl bg-emerald-600 px-6 text-sm font-bold text-white shadow-md hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <FaRightToBracket className="mr-2 h-4 w-4" />
              {isPending ? "Checking in..." : "Check In"}
            </Button>
          )}

          {isRunning && (
            <Button
              type="button"
              size="lg"
              variant="destructive"
              disabled={isPending || Boolean(wifiBlockedReason)}
              onClick={handleCheckOut}
              className="h-12 rounded-xl px-6 text-sm font-bold shadow-md disabled:cursor-not-allowed disabled:opacity-50"
            >
              <FaRightFromBracket className="mr-2 h-4 w-4" />
              {isPending ? "Checking out..." : "Check Out"}
            </Button>
          )}

          {isCompleted && (
            <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-bold text-emerald-700">
              <FaCircleCheck className="h-4 w-4" />
              <span>Shift Completed ({formatShort(elapsedMs)})</span>
            </div>
          )}

          {error && (
            <p role="alert" className="text-xs font-medium text-red-600">
              {error}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
