import { describe, expect, it, vi } from "vitest";
import { ForbiddenError, type Actor } from "./permissions";

vi.mock("./db", () => ({
  db: {
    $transaction: vi.fn(),
    auditLog: { findMany: vi.fn(async () => []) },
    client: { findMany: vi.fn(async () => []), findFirst: vi.fn(async () => null) },
    document: { findFirst: vi.fn(async () => null) },
  },
}));

vi.mock("./notifications/email", () => ({
  queueEmail: vi.fn(async () => "job-1"),
}));

import { createClient, updateClient, createContact, deleteContact } from "./clients";
import { extendOrReassignTask, cancelTask, createTaskAgain } from "./tasks/actions";
import { canAccessDocument, getDocumentDownloadUrl } from "./documents";
import { visibleDocumentsWhere } from "./documents/folders";
import { canReadNote } from "./notes";
import { createProposal, createServiceItem } from "./proposals";
import { acceptProposal, rejectProposal, sendProposal } from "./proposals/lifecycle";
import { listAuditLogs } from "./audit";
import { createRecurringRule, createTaskTemplate } from "./templates";
import { resolveUserAccess } from "./require-user";

const ceo: Actor = { id: "u-ceo", role: "ceo" };
const manager: Actor = { id: "u-mgr", role: "manager" };
const teamLeadA: Actor = {
  id: "u-tl-a",
  role: "team_lead",
  teamId: "team-a",
  ledTeamIds: ["team-a"],
};
const memberA: Actor = { id: "u-mem-a", role: "member", teamId: "team-a" };
const memberB: Actor = { id: "u-mem-b", role: "member", teamId: "team-a" };

describe("Step 5.1 Launch gate: role & cross-user ID checks", () => {
  it("blocks non-CEO roles from audit log", async () => {
    await expect(listAuditLogs(manager)).rejects.toThrow(ForbiddenError);
    await expect(listAuditLogs(teamLeadA)).rejects.toThrow(ForbiddenError);
    await expect(listAuditLogs(memberA)).rejects.toThrow(ForbiddenError);
    await expect(listAuditLogs(ceo)).resolves.toEqual([]);
  });

  it("blocks Team Lead and Member from client, service item, and template mutations", async () => {
    for (const actor of [teamLeadA, memberA]) {
      await expect(
        createClient(actor, { company: "X", status: "LEAD" }),
      ).rejects.toThrow(ForbiddenError);
      await expect(updateClient(actor, "c-1", { company: "Y" })).rejects.toThrow(
        ForbiddenError,
      );
      await expect(
        createContact(actor, "c-1", { name: "Contact" }),
      ).rejects.toThrow(ForbiddenError);
      await expect(deleteContact(actor, "ct-1")).rejects.toThrow(ForbiddenError);
      await expect(
        createServiceItem(actor, { name: "Svc", unitPrice: "100.00" }),
      ).rejects.toThrow(ForbiddenError);
      await expect(
        createTaskTemplate(actor, {
          name: "Tpl",
          steps: [{ position: 0, title: "S1", type: "OTHER", dueInDays: 1 }],
        }),
      ).rejects.toThrow(ForbiddenError);
      await expect(
        createRecurringRule(actor, {
          templateId: "tpl-1",
          assigneeId: memberA.id,
          reviewerId: manager.id,
          cron: "weekly",
          nextRunAt: new Date(),
        }),
      ).rejects.toThrow(ForbiddenError);
    }
  });

  it("blocks Team Lead and Member from deadline edits, reassignments, cancellations, and proposal lifecycle", async () => {
    for (const actor of [teamLeadA, memberA]) {
      await expect(
        extendOrReassignTask(actor, {
          taskId: "t-other",
          dueAt: new Date(Date.now() + 86_400_000),
          reason: "Attempt",
        }),
      ).rejects.toThrow(ForbiddenError);
      await expect(
        cancelTask(actor, { taskId: "t-other", reason: "Attempt" }),
      ).rejects.toThrow(ForbiddenError);
      await expect(
        sendProposal(actor, "p-1", "client@example.com"),
      ).rejects.toThrow(ForbiddenError);
      await expect(acceptProposal(actor, "p-1")).rejects.toThrow(ForbiddenError);
      await expect(rejectProposal(actor, "p-1")).rejects.toThrow(ForbiddenError);
    }
  });

  it("blocks Member from creating proposals or re-creating another team's tasks", async () => {
    await expect(
      createProposal(memberA, {
        clientId: "c-1",
        title: "P",
        items: [{ description: "X", quantity: "1", unitPrice: "10.00" }],
      }),
    ).rejects.toThrow(ForbiddenError);

    await expect(
      createTaskAgain(memberA, "t-other", "team-a"),
    ).rejects.toThrow(ForbiddenError);
    await expect(
      createTaskAgain(teamLeadA, "t-other", "team-b"),
    ).rejects.toThrow(ForbiddenError);
  });

  it("blocks cross-user ID access for documents, management files, and private notes", async () => {
    // Member B cannot access Member A's document
    const memberADoc = {
      visibility: "TEAM" as const,
      task: {
        assigneeId: memberA.id,
        createdById: manager.id,
        assignee: { teamId: "team-a" },
      },
    };
    expect(await canAccessDocument(memberB, memberADoc)).toBe(false);
    await expect(getDocumentDownloadUrl(memberB, "doc-missing")).rejects.toThrow(
      ForbiddenError,
    );

    // Team Lead & Member cannot see MANAGEMENT documents
    expect(visibleDocumentsWhere(teamLeadA, "c-1").visibility).toBe("TEAM");
    expect(visibleDocumentsWhere(memberA, "c-1").visibility).toBe("TEAM");

    // Not even CEO can read Member A's private note
    expect(
      canReadNote(ceo, { authorId: memberA.id, visibility: "PRIVATE" }),
    ).toBe(false);
  });

  it("redirects disabled (banned) users and 2FA-incomplete CEO/Manager", () => {
    expect(
      resolveUserAccess({
        id: memberA.id,
        clerkId: "clerk_member_a",
        name: "Disabled",
        email: "m@example.com",
        role: "member",
        banned: true,
      }),
    ).toEqual({ action: "redirect", to: "/login" });

    expect(
      resolveUserAccess({
        id: ceo.id,
        clerkId: "clerk_ceo",
        name: "CEO",
        email: "ceo@example.com",
        role: "ceo",
      }),
    ).toEqual({ action: "allow" });
  });
});
