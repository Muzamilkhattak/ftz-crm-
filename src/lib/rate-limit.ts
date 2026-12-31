export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number; // Unix ms
  retryAfterSeconds: number;
}

interface BucketEntry {
  timestamps: number[];
}

const DEFAULT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
export const LOGIN_IP_LIMIT = 15; // max attempts per IP per 15 min
export const LOGIN_ACCOUNT_LIMIT = 5; // max failed attempts per email+IP per 15 min
export const LOGIN_WINDOW_MS = DEFAULT_WINDOW_MS;

const globalForRateLimit = globalThis as unknown as {
  __ftzRateLimitStore?: Map<string, BucketEntry>;
  __ftzRateLimitLastCleanup?: number;
};

const store: Map<string, BucketEntry> =
  globalForRateLimit.__ftzRateLimitStore ?? new Map<string, BucketEntry>();
globalForRateLimit.__ftzRateLimitStore = store;

function cleanupExpired(now: number, windowMs: number) {
  const last = globalForRateLimit.__ftzRateLimitLastCleanup ?? 0;
  // Prune at most once per minute to keep hot path O(1)
  if (now - last < 60_000 && store.size < 2000) return;
  globalForRateLimit.__ftzRateLimitLastCleanup = now;

  for (const [key, entry] of store.entries()) {
    const active = entry.timestamps.filter((t) => now - t < windowMs);
    if (active.length === 0) {
      store.delete(key);
    } else {
      entry.timestamps = active;
    }
  }
}

function getActiveTimestamps(key: string, now: number, windowMs: number): number[] {
  const entry = store.get(key);
  if (!entry) return [];
  const active = entry.timestamps.filter((t) => now - t < windowMs);
  if (active.length === 0) {
    store.delete(key);
  } else {
    entry.timestamps = active;
  }
  return active;
}

/**
 * Inspect whether a key is currently allowed without consuming a token.
 */
export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number = DEFAULT_WINDOW_MS,
): RateLimitResult {
  const now = Date.now();
  cleanupExpired(now, windowMs);
  const active = getActiveTimestamps(key, now, windowMs);

  if (active.length >= limit) {
    const oldest = active[0] ?? now;
    const resetAt = oldest + windowMs;
    const retryAfterSeconds = Math.max(1, Math.ceil((resetAt - now) / 1000));
    return {
      allowed: false,
      limit,
      remaining: 0,
      resetAt,
      retryAfterSeconds,
    };
  }

  return {
    allowed: true,
    limit,
    remaining: Math.max(0, limit - active.length),
    resetAt: now + windowMs,
    retryAfterSeconds: 0,
  };
}

/**
 * Record an attempt against a key and return the updated rate-limit state.
 */
export function recordRateLimitHit(
  key: string,
  limit: number,
  windowMs: number = DEFAULT_WINDOW_MS,
): RateLimitResult {
  const now = Date.now();
  cleanupExpired(now, windowMs);
  const active = getActiveTimestamps(key, now, windowMs);
  active.push(now);
  store.set(key, { timestamps: active });

  const oldest = active[0] ?? now;
  const resetAt = oldest + windowMs;
  const allowed = active.length <= limit;
  return {
    allowed,
    limit,
    remaining: Math.max(0, limit - active.length),
    resetAt,
    retryAfterSeconds: allowed ? 0 : Math.max(1, Math.ceil((resetAt - now) / 1000)),
  };
}

/**
 * Clear rate-limit history for a key (e.g. after a successful login).
 */
export function clearRateLimit(key: string): void {
  store.delete(key);
}

/**
 * Extract the best client IP from standard proxy headers.
 */
export function getClientIp(request?: Request | null): string {
  if (!request) return "local";
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const cfIp = request.headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;
  return "unknown";
}

export function formatRetryAfter(seconds: number): string {
  if (seconds < 60) {
    return `${seconds} second${seconds === 1 ? "" : "s"}`;
  }
  const mins = Math.ceil(seconds / 60);
  return `${mins} minute${mins === 1 ? "" : "s"}`;
}
