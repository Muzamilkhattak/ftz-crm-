import { describe, expect, it } from "vitest";
import {
  buildSocialSheetCsv,
  classifyCreativeRole,
  formatMonthKey,
  generateMonthlyPlanRows,
  groupUsersByCreativeRole,
  isSocialOrManagement,
  parseMonthKey,
  shiftMonthKey,
} from "./smm";

describe("smm helpers", () => {
  it("recognizes social media managers and management roles", () => {
    expect(isSocialOrManagement({ role: "ceo" })).toBe(true);
    expect(isSocialOrManagement({ role: "manager" })).toBe(true);
    expect(isSocialOrManagement({ role: "team_lead" })).toBe(true);
    expect(
      isSocialOrManagement({ role: "member", jobTitle: "Social Media Manager" }),
    ).toBe(true);
    expect(
      isSocialOrManagement({ role: "member", jobTitle: "SMM Executive" }),
    ).toBe(true);
    expect(
      isSocialOrManagement({ role: "member", jobTitle: "Graphic Designer" }),
    ).toBe(false);
  });

  it("classifies creative roles accurately", () => {
    expect(classifyCreativeRole("Graphic Designer")).toBe("designer");
    expect(classifyCreativeRole("Senior Video Editor")).toBe("editor");
    expect(classifyCreativeRole("Motion Graphics Editor")).toBe("editor");
    expect(classifyCreativeRole("Videographer")).toBe("videographer");
    expect(classifyCreativeRole("Social Media Manager")).toBe("smm");
    expect(classifyCreativeRole("Web Developer")).toBe("other");

    const grouped = groupUsersByCreativeRole([
      { id: "1", name: "Ali", jobTitle: "Graphic Designer" },
      { id: "2", name: "Sara", jobTitle: "Video Editor" },
      { id: "3", name: "Umar", jobTitle: "Videographer" },
    ]);
    expect(grouped.designer).toHaveLength(1);
    expect(grouped.editor).toHaveLength(1);
    expect(grouped.videographer).toHaveLength(1);
  });

  it("parses, formats, and shifts month keys", () => {
    expect(formatMonthKey(2027, 0)).toBe("2027-01");
    expect(parseMonthKey("2027-03")).toEqual({ year: 2027, month: 2 });
    expect(shiftMonthKey(2026, 11, 1)).toEqual({ year: 2027, month: 0 });
    expect(shiftMonthKey(2027, 0, -1)).toEqual({ year: 2026, month: 11 });
  });

  it("generates monthly plan rows with exact counts and dates inside the month", () => {
    const rows = generateMonthlyPlanRows({
      year: 2027,
      month: 0,
      templateId: "standard_12_8",
      clientName: "Acme Co",
      platforms: ["Instagram", "TikTok"],
      designerId: "u-design",
      editorId: "u-edit",
      videographerId: "u-vid",
    });

    expect(rows.filter((r) => r.type === "POST")).toHaveLength(12);
    expect(rows.filter((r) => r.type === "REEL")).toHaveLength(8);
    expect(rows.filter((r) => r.type === "SHOOT")).toHaveLength(1);
    expect(rows.every((r) => r.date.startsWith("2027-01-"))).toBe(true);
    expect(
      rows.filter((r) => r.type === "POST").every((r) => r.assigneeId === "u-design"),
    ).toBe(true);
    expect(
      rows.filter((r) => r.type === "REEL").every((r) => r.assigneeId === "u-edit"),
    ).toBe(true);
  });

  it("builds valid CSV with escaped commas and quotes", () => {
    const csv = buildSocialSheetCsv([
      {
        dueAt: "2027-01-05T10:00:00.000Z",
        clientName: 'Acme, "Inc."',
        title: "Eid Reel",
        type: "REEL",
        platform: "Instagram",
        assigneeName: "Sara",
        assigneeJobTitle: "Video Editor",
        priority: "HIGH",
        postApprovalStatus: "EDITING",
        description: "Add captions, hook",
        caption: "Big sale!",
      },
    ]);
    const lines = csv.split("\r\n");
    expect(lines).toHaveLength(2);
    expect(lines[0]).toContain("Title / Deliverable");
    expect(lines[1]).toContain('"Acme, ""Inc."""');
    expect(lines[1]).toContain('"Add captions, hook"');
  });
});
