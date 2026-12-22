import { describe, expect, it, vi } from "vitest";
import type { Actor } from "../permissions";
import { canReadNote, visibleNotesWhere } from "./index";

vi.mock("../db", () => ({
  db: {},
}));

const ceo: Actor = { id: "u-ceo", role: "ceo" };
const member: Actor = { id: "u-mem", role: "member", teamId: "t-1" };

describe("notes (Step 4.1)", () => {
  it("prevents even the CEO from reading another user's private note", () => {
    const privateNote = { authorId: member.id, visibility: "PRIVATE" as const };
    expect(canReadNote(member, privateNote)).toBe(true);
    expect(canReadNote(ceo, privateNote)).toBe(false);
  });

  it("scopes visibleNotesWhere private notes strictly to authorId", () => {
    const where = visibleNotesWhere(ceo, "retainer");
    expect(where.OR).toEqual([
      { visibility: "PRIVATE", authorId: ceo.id },
      { visibility: "TEAM" },
    ]);
  });
});
