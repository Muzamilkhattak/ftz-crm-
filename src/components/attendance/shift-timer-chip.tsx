"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FaClock, FaRightFromBracket, FaXmark } from "react-icons/fa6";

interface TodayAttendanceState {
  dateKey: string | null;
  checkInAt: string | null;
  checkOutAt: string | null;
  status: string | null;
}

const PKT_OFFSET_MS = 5 * 60 * 60 * 1000;
const SHIFT_END_HOUR_PKT = 18; // 6:00 PM PKT
const DISMISS_STORAGE_PREFIX = "ftz_checkout_popup_dismissed_";

function formatTimer(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return [h, m, s].map((v) => String(v).padStart(2, "0")).join(":");
}

function isPastShiftEndPkt(ms: number): boolean {
  const pkt = new Date(ms + PKT_OFFSET_MS);
  return pkt.getUTCHours() >= SHIFT_END_HOUR_PKT;
}

export function ShiftTimerChip() {
  const [state, setState] = useState<TodayAttendanceState | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [dismissedDateKey, setDismissedDateKey] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = () => {
      fetch("/api/attendance/today")
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (active && data) {
            const dk: string | null = data.dateKey ?? null;
            setState({
              dateKey: dk,
              checkInAt: data.checkInAt ?? null,
              checkOutAt: data.checkOutAt ?? null,
              status: data.status ?? null,
            });
            if (dk) {
              try {
                if (localStorage.getItem(DISMISS_STORAGE_PREFIX + dk) === "1") {
                  setDismissedDateKey(dk);
                }
              } catch {
                // Ignore storage errors
              }
            }
          }
        })
        .catch(() => {});
    };

    load();
    window.addEventListener("crm:data-updated", load);
    return () => {
      active = false;
      window.removeEventListener("crm:data-updated", load);
    };
  }, []);

  const isRunning = Boolean(state?.checkInAt && !state?.checkOutAt);

  useEffect(() => {
    if (!isRunning) return;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [isRunning]);

  function handleDismissPopup() {
    const dk = state?.dateKey;
    if (!dk) return;
    setDismissedDateKey(dk);
    try {
      localStorage.setItem(DISMISS_STORAGE_PREFIX + dk, "1");
    } catch {
      // Ignore storage errors
    }
  }

  if (!state) return null;

  if (isRunning && state.checkInAt) {
    const elapsed = Math.max(0, nowMs - Date.parse(state.checkInAt));
    const pastShiftEnd = isPastShiftEndPkt(nowMs);
    const showCheckoutPopup =
      pastShiftEnd && Boolean(state.dateKey) && dismissedDateKey !== state.dateKey;

    return (
      <>
        <Link
          href="/attendance"
          title={
            pastShiftEnd
              ? "6:00 PM passed — Time to Check Out!"
              : "Active shift timer — click to check out"
          }
          className={`inline-flex items-center gap-1.5 rounded-xl border px-2 py-1.5 text-[11px] font-bold transition sm:gap-2 sm:px-3 sm:py-2 sm:text-xs ${
            pastShiftEnd
              ? "border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"
              : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
          }`}
        >
          <span
            className={`h-2 w-2 animate-pulse rounded-full ${
              pastShiftEnd ? "bg-amber-500" : "bg-emerald-500"
            }`}
          />
          <span className="font-mono tabular-nums">{formatTimer(elapsed)}</span>
        </Link>

        {/* Top-of-screen Checkout Reminder Popup at 6:00 PM PKT */}
        {showCheckoutPopup && (
          <div
            role="alert"
            aria-live="assertive"
            className="fixed left-1/2 top-4 z-[100] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 rounded-2xl border border-amber-300 bg-amber-50/95 p-4 shadow-2xl backdrop-blur-sm"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white shadow-sm">
                <FaClock className="h-5 w-5 animate-pulse" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-extrabold text-amber-950">
                    Time to Check Out!
                  </p>
                  <button
                    type="button"
                    onClick={handleDismissPopup}
                    aria-label="Dismiss checkout reminder"
                    className="rounded-lg p-1 text-amber-700 transition hover:bg-amber-200/70 hover:text-amber-950"
                  >
                    <FaXmark className="h-4 w-4" />
                  </button>
                </div>
                <p className="mt-0.5 text-xs font-medium text-amber-900">
                  6:00 PM PKT ho gaye hain — apna shift complete kar ke check out
                  kar lein.{" "}
                  <span className="font-mono font-bold tabular-nums">
                    ({formatTimer(elapsed)})
                  </span>
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Link
                    href="/attendance"
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 text-xs font-bold text-white shadow-sm transition hover:bg-amber-700"
                  >
                    <FaRightFromBracket className="h-3 w-3" />
                    Check Out Now
                  </Link>
                  <button
                    type="button"
                    onClick={handleDismissPopup}
                    className="inline-flex h-8 items-center rounded-lg border border-amber-300 bg-white px-3 text-xs font-semibold text-amber-900 transition hover:bg-amber-100"
                  >
                    Later
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </>
    );
  }

  if (state.checkInAt && state.checkOutAt) {
    return (
      <Link
        href="/attendance"
        title="Shift completed today"
        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 px-2 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-200 sm:px-3 sm:py-2 sm:text-xs"
      >
        <FaClock className="h-3.5 w-3.5 text-slate-500" />
        <span className="hidden sm:inline">Shift Done</span>
      </Link>
    );
  }

  return (
    <Link
      href="/attendance"
      title="Start your daily shift timer"
      className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-2 py-1.5 text-[11px] font-bold text-blue-700 transition hover:bg-blue-100 sm:px-3 sm:py-2 sm:text-xs"
    >
      <FaClock className="h-3.5 w-3.5" />
      <span className="hidden sm:inline">Check In</span>
    </Link>
  );
}
