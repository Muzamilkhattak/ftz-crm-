import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import type { Actor } from "../permissions";
import { listAuditLogs } from "./index";

vi.mock("../db", () => ({
  db: {
    auditLog: {
      findMany: vi.fn(async () => []),
    },
  },
}));

const ceo: Actor = { id: "u-ceo", role: "ceo" };
const manager: Actor = { id: "u-mgr", role: "manager" };
const teamLead: Actor = { id: "u-tl", role: "team_lead", ledTeamIds: ["t-1"] };
const member: Actor = { id: "u-mem", role: "member", teamId: "t-1" };

describe("audit log (Step 4.6)", () => {
  it("allows only CEO and denies all non-CEO roles", async () => {
    await expect(listAuditLogs(ceo)).resolves.toEqual([]);
    await expect(listAuditLogs(manager)).rejects.toThrow(/Only CEO/);
    await expect(listAuditLogs(teamLead)).rejects.toThrow(/Only CEO/);
    await expect(listAuditLogs(member)).rejects.toThrow(/Only CEO/);
  });

  it("defines append-only triggers blocking UPDATE and DELETE on audit_log and task_event", () => {
    const schemaDoc = readFileSync(
      path.resolve(import.meta.dirname, "../../../docs/05-Backend-Schema.md"),
      "utf8",
    );
    expect(schemaDoc).toContain(
      'CREATE TRIGGER audit_log_append_only BEFORE UPDATE OR DELETE ON "audit_log"',
    );
    expect(schemaDoc).toContain(
      'CREATE TRIGGER task_event_append_only BEFORE UPDATE OR DELETE ON "task_event"',
    );
  });
});
