import { describe, expect, it } from "vitest";
import { clientSelectForActor } from "./index";
import type { Actor } from "../permissions";

const ceo: Actor = { id: "u-ceo", role: "ceo" };
const manager: Actor = { id: "u-mgr", role: "manager" };
const teamLead: Actor = { id: "u-tl", role: "team_lead", ledTeamIds: ["t-1"] };
const member: Actor = { id: "u-mem", role: "member", teamId: "t-1" };

describe("clientSelectForActor", () => {
  it("includes retainerAmount for CEO and Manager", () => {
    expect("retainerAmount" in clientSelectForActor(ceo)).toBe(true);
    expect("retainerAmount" in clientSelectForActor(manager)).toBe(true);
  });

  it("omits retainerAmount for Team Lead and Member", () => {
    expect("retainerAmount" in clientSelectForActor(teamLead)).toBe(false);
    expect("retainerAmount" in clientSelectForActor(member)).toBe(false);
  });
});
