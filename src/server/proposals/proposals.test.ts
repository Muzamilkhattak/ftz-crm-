import { describe, expect, it, vi } from "vitest";
import type { Actor } from "../permissions";

const { mockProposalCreate } = vi.hoisted(() => ({
  mockProposalCreate: vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({
    id: "prop-1",
    ...data,
  })),
}));

vi.mock("../db", () => ({
  db: {
    proposal: { create: mockProposalCreate },
  },
}));

import { calculateProposalTotal, createProposal } from "./index";

const manager: Actor = { id: "u-mgr", role: "manager" };
const member: Actor = { id: "u-mem", role: "member", teamId: "t-1" };

describe("proposals (Step 4.4)", () => {
  it("ignores any client-supplied total and recalculates on the server", async () => {
    const created = await createProposal(manager, {
      clientId: "client-1",
      title: "Q1 Retainer",
      currency: "PKR",
      total: "1.00", // tampered client-side total
      items: [
        { description: "SMM", quantity: "2", unitPrice: "50000.00" },
        { description: "Video shoot", quantity: "1.5", unitPrice: "20000.00" },
      ],
    });

    expect(created.total).toBe("130000.00");
    expect(calculateProposalTotal([{ quantity: "3", unitPrice: "33.33" }])).toBe(
      "99.99",
    );
  });

  it("refuses proposals for Member", async () => {
    await expect(
      createProposal(member, {
        clientId: "client-1",
        title: "Test",
        items: [{ description: "X", quantity: "1", unitPrice: "100.00" }],
      }),
    ).rejects.toThrow(/Members cannot access proposals/);
  });
});
