"use client";

import { useEffect, useState } from "react";

function formatShort(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return [h, m, s].map((v) => String(v).padStart(2, "0")).join(":");
}

export function LiveDurationText({
  checkInAtIso,
  checkOutAtIso,
}: {
  checkInAtIso: string;
  checkOutAtIso: string | null;
}) {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const isActive = !checkOutAtIso;

  useEffect(() => {
    if (!isActive) return;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [isActive]);

  const elapsedMs = Math.max(
    0,
    (checkOutAtIso ? Date.parse(checkOutAtIso) : nowMs) -
      Date.parse(checkInAtIso),
  );

  if (isActive) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2 py-0.5 font-mono text-xs font-bold tabular-nums text-emerald-700">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
        {formatShort(elapsedMs)}
      </span>
    );
  }

  const totalMin = Math.floor(elapsedMs / 60_000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return (
    <span className="font-mono text-xs font-semibold tabular-nums text-slate-700">
      {h > 0 ? `${h}h ${m}m` : `${m}m`}
    </span>
  );
}
