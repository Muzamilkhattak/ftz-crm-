import { describe, expect, it } from "vitest";
import {
  evaluateOfficeWifiAccess,
  getIpFromHeaders,
  isValidIp,
  normalizeIp,
  type OfficeWifiConfig,
} from "./office-wifi";

const baseConfig: OfficeWifiConfig = {
  enabled: true,
  wifi1Label: "Office Wi-Fi 1",
  wifi1Ip: "203.123.45.10",
  wifi2Label: "Office Wi-Fi 2",
  wifi2Ip: "203.123.45.25",
};

describe("office-wifi IP utilities", () => {
  it("normalizes IPv4-mapped IPv6, brackets, whitespace, and ports", () => {
    expect(normalizeIp(" ::ffff:203.123.45.10 ")).toBe("203.123.45.10");
    expect(normalizeIp("203.123.45.10:51234")).toBe("203.123.45.10");
    expect(normalizeIp("[::1]")).toBe("::1");
    expect(normalizeIp("")).toBe("");
  });

  it("validates IPv4 and IPv6 addresses", () => {
    expect(isValidIp("203.123.45.10")).toBe(true);
    expect(isValidIp("::ffff:203.123.45.10")).toBe(true);
    expect(isValidIp("::1")).toBe(true);
    expect(isValidIp("2001:db8::1")).toBe(true);
    expect(isValidIp("999.1.1.1")).toBe(false);
    expect(isValidIp("not-an-ip")).toBe(false);
    expect(isValidIp("unknown")).toBe(false);
  });

  it("extracts the first client IP from proxy headers", () => {
    const h = new Headers({
      "x-forwarded-for": "111.68.99.5, 10.0.0.1",
      "x-real-ip": "10.0.0.2",
    });
    expect(getIpFromHeaders(h)).toBe("111.68.99.5");

    const h2 = new Headers({ "cf-connecting-ip": "::ffff:111.68.99.8" });
    expect(getIpFromHeaders(h2)).toBe("111.68.99.8");

    expect(getIpFromHeaders(new Headers())).toBe("unknown");
  });

  it("allows any IP when lock is disabled", () => {
    const result = evaluateOfficeWifiAccess(
      { ...baseConfig, enabled: false },
      "182.180.1.5",
    );
    expect(result.allowed).toBe(true);
    expect(result.reason).toBeNull();
  });

  it("allows Wi-Fi 1 and Wi-Fi 2 (including IPv4-mapped IPv6) and blocks others", () => {
    const r1 = evaluateOfficeWifiAccess(baseConfig, "203.123.45.10");
    expect(r1.allowed).toBe(true);
    expect(r1.matchedSlot).toBe(1);

    const r2 = evaluateOfficeWifiAccess(baseConfig, "::ffff:203.123.45.25");
    expect(r2.allowed).toBe(true);
    expect(r2.matchedSlot).toBe(2);

    const blocked = evaluateOfficeWifiAccess(baseConfig, "182.180.1.5");
    expect(blocked.allowed).toBe(false);
    expect(blocked.matchedSlot).toBeNull();
    expect(blocked.reason).toContain("Office Wi-Fi");
    expect(blocked.reason).toContain("182.180.1.5");
  });

  it("fails closed when lock is enabled but no IPs are saved", () => {
    const result = evaluateOfficeWifiAccess(
      {
        enabled: true,
        wifi1Label: "Office Wi-Fi 1",
        wifi1Ip: null,
        wifi2Label: "Office Wi-Fi 2",
        wifi2Ip: null,
      },
      "203.123.45.10",
    );
    expect(result.allowed).toBe(false);
    expect(result.reason).toContain("no office Wi-Fi IPs");
  });

  it("blocks unknown and loopback IPs when not explicitly allowlisted", () => {
    expect(evaluateOfficeWifiAccess(baseConfig, "unknown").allowed).toBe(false);
    expect(evaluateOfficeWifiAccess(baseConfig, "127.0.0.1").allowed).toBe(false);
    expect(evaluateOfficeWifiAccess(baseConfig, "::1").allowed).toBe(false);
  });

  it("prefers cf-connecting-ip over x-forwarded-for", () => {
    const h = new Headers({
      "cf-connecting-ip": "111.68.99.8",
      "x-forwarded-for": "203.123.45.10",
    });
    expect(getIpFromHeaders(h)).toBe("111.68.99.8");
  });
});
