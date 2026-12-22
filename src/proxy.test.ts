import { describe, expect, it } from "vitest";
import { isPublicPath } from "./proxy";

describe("proxy.ts route guard", () => {
  it("allows public auth, health, and home routes", () => {
    expect(isPublicPath("/")).toBe(true);
    expect(isPublicPath("/login")).toBe(true);
    expect(isPublicPath("/two-factor")).toBe(true);
    expect(isPublicPath("/forgot-password")).toBe(true);
    expect(isPublicPath("/set-password")).toBe(true);
    expect(isPublicPath("/api/auth/session")).toBe(true);
    expect(isPublicPath("/api/health")).toBe(true);
  });

  it("protects app routes", () => {
    expect(isPublicPath("/dashboard")).toBe(false);
    expect(isPublicPath("/tasks")).toBe(false);
    expect(isPublicPath("/clients")).toBe(false);
    expect(isPublicPath("/audit-log")).toBe(false);
  });
});
