import { describe, expect, it } from "vitest";
import {
  extractJsonObject,
  getPktNowParts,
  looksLikeActionIntent,
  parsePktDateTime,
} from "./actions";
import { escapeHtml } from "./reports";

describe("assistant actions & reports helpers", () => {
  it("detects English and Roman Urdu multi-action intents while skipping simple Q&A", () => {
    expect(looksLikeActionIntent("Add task for Ali tomorrow 5pm Reel editing")).toBe(true);
    expect(looksLikeActionIntent("kal sham 5 baje Ali ko Acme ka Instagram reel task add kro")).toBe(true);
    expect(looksLikeActionIntent("Send message to Sara: please share draft")).toBe(true);
    expect(looksLikeActionIntent("Create proposal for Acme 50000 PKR")).toBe(true);
    expect(looksLikeActionIntent("Generate monthly report doc")).toBe(true);
    expect(looksLikeActionIntent("Who is the best performer this month?")).toBe(true);
    expect(looksLikeActionIntent("Give me AI recommendations")).toBe(true);
    expect(looksLikeActionIntent("Acme ka client report banao")).toBe(true);
    expect(looksLikeActionIntent("Add new client Nike Corp")).toBe(true);
    expect(looksLikeActionIntent("Kal 3pm Ali ke saath meeting schedule karo")).toBe(true);
    expect(looksLikeActionIntent("Acme pe note add karo client wants blue theme")).toBe(true);
    expect(looksLikeActionIntent("Create invoice for Acme 80000 PKR")).toBe(true);
    expect(looksLikeActionIntent("Approve task Eid Banner")).toBe(true);
    expect(looksLikeActionIntent("Show all clients")).toBe(false);
    expect(looksLikeActionIntent("Any locked tasks?")).toBe(false);
  });

  it("converts PKT date and time accurately to UTC Date", () => {
    const dt = parsePktDateTime("2026-12-30", "17:00");
    expect(dt).not.toBeNull();
    expect(dt!.toISOString()).toBe("2026-12-30T12:00:00.000Z");

    const defaultTime = parsePktDateTime("2026-12-30", null);
    expect(defaultTime!.toISOString()).toBe("2026-12-30T12:00:00.000Z");
    expect(parsePktDateTime("invalid", "10:00")).toBeNull();
  });

  it("formats PKT current date parts", () => {
    const parts = getPktNowParts(new Date("2026-12-29T20:00:00.000Z"));
    expect(parts.isoDate).toBe("2026-12-30");
    expect(parts.time24).toBe("01:00");
    expect(parts.monthKey).toBe("2026-12");
  });

  it("extracts JSON object from raw or fenced model output", () => {
    expect(extractJsonObject('{"action":"none"}')).toEqual({ action: "none" });
    expect(
      extractJsonObject('```json\n{"action":"monthly_report","monthKey":"2026-12"}\n```'),
    ).toEqual({ action: "monthly_report", monthKey: "2026-12" });
    expect(extractJsonObject("no json here")).toBeNull();
  });

  it("escapes HTML safely for generated modern report and proposal docs", () => {
    expect(escapeHtml(`<script>alert("xss")</script>`)).toBe(
      "&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;",
    );
  });
});
