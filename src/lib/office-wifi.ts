export interface OfficeWifiConfig {
  enabled: boolean;
  wifi1Label: string;
  wifi1Ip: string | null;
  wifi2Label: string;
  wifi2Ip: string | null;
}

export interface OfficeWifiAccessResult {
  allowed: boolean;
  reason: string | null;
  clientIp: string;
  matchedSlot: 1 | 2 | null;
}

/**
 * Normalize an IP address from proxy headers or user input:
 * - trims whitespace
 * - removes IPv6 brackets (e.g. "[::1]" -> "::1")
 * - strips "::ffff:" IPv4-mapped IPv6 prefix
 * - strips ":port" suffix from IPv4:port values
 */
export function normalizeIp(raw: string | null | undefined): string {
  if (!raw) return "";
  let ip = raw.trim();
  if (!ip) return "";

  if (ip.startsWith("[") && ip.includes("]")) {
    ip = ip.slice(1, ip.indexOf("]"));
  }

  // Strip IPv4 port (e.g. "203.123.45.10:54321")
  if (/^\d{1,3}(?:\.\d{1,3}){3}:\d+$/.test(ip)) {
    ip = ip.slice(0, ip.lastIndexOf(":"));
  }

  // Strip IPv4-mapped IPv6 prefix (e.g. "::ffff:203.123.45.10")
  if (ip.toLowerCase().startsWith("::ffff:")) {
    ip = ip.slice(7);
  }

  return ip.toLowerCase();
}

export function isValidIpv4(ip: string): boolean {
  const parts = ip.split(".");
  if (parts.length !== 4) return false;
  return parts.every((part) => {
    if (!/^\d{1,3}$/.test(part)) return false;
    const n = Number(part);
    return n >= 0 && n <= 255;
  });
}

export function isValidIpv6(ip: string): boolean {
  if (!ip.includes(":")) return false;
  // Reject invalid characters and triple colons
  if (!/^[0-9a-f:]+$/i.test(ip) || ip.includes(":::")) return false;
  const doubleColonParts = ip.split("::");
  if (doubleColonParts.length > 2) return false;
  const groups = ip.split(":").filter((g) => g.length > 0);
  if (groups.some((g) => g.length > 4)) return false;
  if (doubleColonParts.length === 1) {
    return groups.length === 8;
  }
  return groups.length < 8;
}

export function isValidIp(raw: string | null | undefined): boolean {
  const ip = normalizeIp(raw);
  if (!ip) return false;
  return isValidIpv4(ip) || isValidIpv6(ip);
}

/**
 * Extract and normalize the client IP from standard Next.js / proxy headers.
 * Prefer Cloudflare's non-spoofable `cf-connecting-ip` when present.
 */
export function getIpFromHeaders(headerStore: Headers): string {
  const cfIp = normalizeIp(headerStore.get("cf-connecting-ip"));
  if (cfIp) return cfIp;

  const forwarded = headerStore.get("x-forwarded-for");
  if (forwarded) {
    const first = normalizeIp(forwarded.split(",")[0]);
    if (first) return first;
  }

  const realIp = normalizeIp(headerStore.get("x-real-ip"));
  if (realIp) return realIp;

  return "unknown";
}

/**
 * Decide whether a request from `rawClientIp` is allowed to Check In / Check Out
 * under the configured Office Wi-Fi IP Lock.
 */
export function evaluateOfficeWifiAccess(
  config: OfficeWifiConfig,
  rawClientIp: string | null | undefined,
): OfficeWifiAccessResult {
  const clientIp = normalizeIp(rawClientIp) || "unknown";

  if (!config.enabled) {
    return {
      allowed: true,
      reason: null,
      clientIp,
      matchedSlot: null,
    };
  }

  const wifi1 = normalizeIp(config.wifi1Ip);
  const wifi2 = normalizeIp(config.wifi2Ip);

  if (!wifi1 && !wifi2) {
    return {
      allowed: false,
      reason:
        "Office Wi-Fi Lock is enabled, but no office Wi-Fi IPs are saved yet. Ask the CEO to save Wi-Fi 1 / Wi-Fi 2 on the Attendance page.",
      clientIp,
      matchedSlot: null,
    };
  }

  if (wifi1 && clientIp === wifi1) {
    return { allowed: true, reason: null, clientIp, matchedSlot: 1 };
  }

  if (wifi2 && clientIp === wifi2) {
    return { allowed: true, reason: null, clientIp, matchedSlot: 2 };
  }

  return {
    allowed: false,
    reason: `Check-in / Check-out sirf Office Wi-Fi se allowed hai. Mobile hotspot ya doosra Wi-Fi disconnect kar ke Office Wi-Fi se connect karein. (Your IP: ${clientIp})`,
    clientIp,
    matchedSlot: null,
  };
}
