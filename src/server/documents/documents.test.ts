import { describe, expect, it, vi } from "vitest";
import { MAX_UPLOAD_BYTES, validateUploadMeta } from "./r2";
import { canAccessDocument } from "./index";
import type { Actor } from "../permissions";

vi.mock("../db", () => ({
  db: {},
}));

const memberA: Actor = { id: "u-mem-a", role: "member", teamId: "t-1" };
const memberB: Actor = { id: "u-mem-b", role: "member", teamId: "t-1" };
const manager: Actor = { id: "u-mgr", role: "manager" };

describe("documents & R2 (Step 2.7)", () => {
  it("refuses files over 50 MB", () => {
    expect(() =>
      validateUploadMeta("application/pdf", MAX_UPLOAD_BYTES + 1),
    ).toThrow(/50 MB/);
  });

  it("refuses unsupported file types", () => {
    expect(() =>
      validateUploadMeta("application/x-msdownload", 1024),
    ).toThrow(/Unsupported file type/);
  });

  it("allows valid file types within 50 MB", () => {
    expect(() =>
      validateUploadMeta("application/pdf", 1024 * 1024),
    ).not.toThrow();
  });

  it("prevents another member from downloading a task document they are not assigned to", async () => {
    const doc = {
      visibility: "TEAM" as const,
      task: {
        assigneeId: memberA.id,
        createdById: manager.id,
        assignee: { teamId: "t-1" },
      },
    };

    expect(await canAccessDocument(memberA, doc)).toBe(true);
    expect(await canAccessDocument(memberB, doc)).toBe(false);
    expect(await canAccessDocument(manager, doc)).toBe(true);
  });

  it("blocks management-only documents from members", async () => {
    const doc = {
      visibility: "MANAGEMENT" as const,
      task: {
        assigneeId: memberA.id,
        createdById: manager.id,
        assignee: { teamId: "t-1" },
      },
    };

    expect(await canAccessDocument(memberA, doc)).toBe(false);
    expect(await canAccessDocument(manager, doc)).toBe(true);
  });
});
