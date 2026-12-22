export const LOCK_OVERDUE_STALE_MS = 5 * 60 * 1000;

let lastLockRunAt: Date | null = null;

export function recordLockOverdueRun(at: Date = new Date()): void {
  lastLockRunAt = at;
}

export function getLockOverdueHealth(now: Date = new Date()): {
  ok: boolean;
  lastRunAt: string | null;
  staleMs: number | null;
} {
  if (!lastLockRunAt) {
    return { ok: false, lastRunAt: null, staleMs: null };
  }
  const staleMs = now.getTime() - lastLockRunAt.getTime();
  return {
    ok: staleMs <= LOCK_OVERDUE_STALE_MS,
    lastRunAt: lastLockRunAt.toISOString(),
    staleMs,
  };
}
