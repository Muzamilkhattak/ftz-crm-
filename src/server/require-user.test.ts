import { describe, expect, it } from "vitest";
import { resolveUserAccess, type SessionUser } from "./require-user";

function makeUser(overrides: Partial<SessionUser> = {}): SessionUser {
  return {
    id: "user-1",
    clerkId: "clerk_123",
    name: "Test User",
    email: "user@example.com",
    role: "member",
    banned: false,
    ...overrides,
  };
}

describe("resolveUserAccess (requireUser)", () => {
  it("redirects unauthenticated visitors to /login", () => {
    expect(resolveUserAccess(null)).toEqual({
      action: "redirect",
      to: "/login",
    });
  });

  it("redirects banned users to /login", () => {
    expect(
      resolveUserAccess(makeUser({ role: "ceo", banned: true })),
    ).toEqual({ action: "redirect", to: "/login" });
  });

  it("allows a CEO", () => {
    expect(
      resolveUserAccess(makeUser({ role: "ceo" })),
    ).toEqual({ action: "allow" });
  });

  it("allows a Manager", () => {
    expect(
      resolveUserAccess(makeUser({ role: "manager" })),
    ).toEqual({ action: "allow" });
  });

  it("allows team_lead and member", () => {
    expect(
      resolveUserAccess(makeUser({ role: "team_lead" })),
    ).toEqual({ action: "allow" });
    expect(
      resolveUserAccess(makeUser({ role: "member" })),
    ).toEqual({ action: "allow" });
  });
});
