import { describe, expect, it, vi } from "vitest";
import type { Actor } from "../permissions";

const { mockDb } = vi.hoisted(() => ({
  mockDb: {
    client: {
      findMany: vi.fn(async ({ select }: { select: Record<string, unknown> }) => [
        {
          company: "Crescent Foods",
          status: "ACTIVE",
          services: ["SMM", "Video"],
          ...(select.retainerAmount ? { retainerAmount: "150000.00" } : {}),
        },
      ]),
      findFirst: vi.fn(async () => ({
        id: "c-1",
        company: "Crescent Foods",
        status: "ACTIVE",
        services: ["SMM", "Video"],
        retainerAmount: "150000.00",
      })),
    },
    task: {
      findMany: vi.fn(async () => [
        { title: "Q1 Brand Reel", status: "IN_PROGRESS", dueAt: null },
      ]),
      count: vi.fn(async () => 2),
    },
    user: { findFirst: vi.fn(async () => null) },
    project: { findFirst: vi.fn(async () => null) },
    proposal: { count: vi.fn(async () => 1) },
    auditLog: { findMany: vi.fn(async () => []) },
  },
}));

vi.mock("../db", () => ({
  db: mockDb,
}));

import { answerCrmQuery, extractKeywords } from "./engine";

const ceo: Actor = { id: "u-ceo", role: "ceo" };
const member: Actor = { id: "u-mem", role: "member", teamId: "t-1" };

describe("custom zero-API-key CRM AI engine", () => {
  it("extracts meaningful keywords from natural sentences", () => {
    expect(extractKeywords("Tell me everything about Crescent Foods right now")).toEqual([
      "everything",
      "crescent",
      "foods",
    ]);
  });

  it("answers natural sentences about a specific client", async () => {
    const reply = await answerCrmQuery(
      ceo,
      "CEO",
      "Tell me about Crescent Foods and their tasks",
    );
    expect(reply).toContain("Crescent Foods");
    expect(reply).toContain("Q1 Brand Reel");
  });

  it("shows retainerAmount to CEO but hides it from Member", async () => {
    const ceoReply = await answerCrmQuery(
      ceo,
      "CEO",
      "How many active clients do we have right now?",
    );
    expect(ceoReply).toContain("Crescent Foods");
    expect(ceoReply).toContain("Retainer: 150000.00");

    const memberReply = await answerCrmQuery(
      member,
      "Ali",
      "How many active clients do we have right now?",
    );
    expect(memberReply).toContain("Crescent Foods");
    expect(memberReply).not.toContain("150000");
    expect(memberReply).not.toContain("Retainer");
  });

  it("blocks audit log queries for non-CEO roles", async () => {
    const reply = await answerCrmQuery(member, "Ali", "Can you show the audit log?");
    expect(reply).toContain("restricted to the CEO");
  });
});
