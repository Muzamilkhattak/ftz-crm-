import { revalidatePath } from "next/cache";
import OpenAI from "openai";
import { z } from "zod";
import { isSocialOrManagement } from "@/lib/smm";
import { db } from "@/server/db";
import type { Role } from "@/server/permissions";
import {
  computeMonthlyAnalytics,
  renderModernProposalHtml,
  renderModernReportHtml,
} from "./reports";
import { saveProposalBundle, saveReportBundle } from "./doc-exports";

const TASK_TYPE_ENUM = z.preprocess(
  (v) => (typeof v === "string" ? v.trim().toUpperCase() : v),
  z.enum(["POST", "REEL", "EDIT", "SHOOT", "DEV", "OTHER"]),
);
const PRIORITY_ENUM = z.preprocess(
  (v) => (typeof v === "string" ? v.trim().toUpperCase() : v),
  z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]),
);
const PLATFORM_ENUM = z.preprocess(
  (v) => {
    if (typeof v !== "string") return v;
    const map: Record<string, string> = {
      instagram: "Instagram",
      facebook: "Facebook",
      tiktok: "TikTok",
      linkedin: "LinkedIn",
      youtube: "YouTube",
      x: "X",
      twitter: "X",
    };
    return map[v.trim().toLowerCase()] ?? null;
  },
  z
    .enum(["Instagram", "Facebook", "TikTok", "LinkedIn", "YouTube", "X"])
    .nullable()
    .optional(),
);

const ACTION_KIND_ENUM = z.preprocess(
  (v) => {
    if (typeof v !== "string") return "none";
    const s = v.trim().toLowerCase();
    if (
      s === "create_task" ||
      s === "create" ||
      s === "add" ||
      s === "add_task" ||
      s === "assign_task"
    ) {
      return "create_task";
    }
    if (s === "send_message" || s === "message" || s === "dm") return "send_message";
    if (s === "create_proposal" || s === "proposal") return "create_proposal";
    if (s === "monthly_report" || s === "report" || s === "client_report") {
      return "monthly_report";
    }
    if (s === "best_performer" || s === "top_performer" || s === "performer") {
      return "best_performer";
    }
    if (s === "task_report" || s === "tasks_report") return "task_report";
    if (s === "create_client" || s === "add_client" || s === "new_client") {
      return "create_client";
    }
    if (s === "schedule_meeting" || s === "create_meeting" || s === "meeting") {
      return "schedule_meeting";
    }
    if (s === "add_note" || s === "create_note" || s === "note") return "add_note";
    if (s === "create_invoice" || s === "invoice" || s === "add_invoice") {
      return "create_invoice";
    }
    if (
      s === "update_task_status" ||
      s === "approve_task" ||
      s === "complete_task" ||
      s === "change_status"
    ) {
      return "update_task_status";
    }
    if (s === "recommendations" || s === "recommend" || s === "advice") {
      return "recommendations";
    }
    return "none";
  },
  z.enum([
    "create_task",
    "send_message",
    "create_proposal",
    "monthly_report",
    "best_performer",
    "task_report",
    "create_client",
    "schedule_meeting",
    "add_note",
    "create_invoice",
    "update_task_status",
    "recommendations",
    "none",
  ]),
);

const proposalItemSchema = z.object({
  description: z.string().trim().min(1).max(300),
  quantity: z.coerce.number().positive().default(1),
  unitPrice: z.coerce.number().min(0).default(0),
});

const extractedActionSchema = z.object({
  action: ACTION_KIND_ENUM.default("none"),
  // Task fields
  title: z.string().trim().max(200).nullable().optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  assigneeId: z.string().trim().nullable().optional(),
  assigneeNameHint: z.string().trim().nullable().optional(),
  clientId: z.string().trim().nullable().optional(),
  clientNameHint: z.string().trim().nullable().optional(),
  dueDate: z.string().trim().nullable().optional(), // YYYY-MM-DD
  dueTime: z.string().trim().nullable().optional(), // HH:mm 24h PKT
  type: TASK_TYPE_ENUM.optional().default("OTHER"),
  platform: PLATFORM_ENUM,
  priority: PRIORITY_ENUM.optional().default("NORMAL"),
  // Direct Message fields
  recipientId: z.string().trim().nullable().optional(),
  recipientNameHint: z.string().trim().nullable().optional(),
  messageBody: z.string().trim().max(4000).nullable().optional(),
  // Proposal fields
  proposalTitle: z.string().trim().max(200).nullable().optional(),
  currency: z.string().trim().min(3).max(3).optional().default("PKR"),
  terms: z.string().trim().max(3000).nullable().optional(),
  validUntil: z.string().trim().nullable().optional(),
  proposalItems: z.array(proposalItemSchema).optional().default([]),
  // Report / performer fields
  monthKey: z.string().trim().nullable().optional(), // YYYY-MM
  // Client / Meeting / Note / Invoice / Task Status fields
  companyName: z.string().trim().max(200).nullable().optional(),
  industry: z.string().trim().max(120).nullable().optional(),
  packageName: z.string().trim().max(120).nullable().optional(),
  retainerAmount: z.coerce.number().min(0).nullable().optional(),
  services: z.array(z.string().trim()).optional().default([]),
  contactName: z.string().trim().max(200).nullable().optional(),
  contactEmail: z.string().trim().nullable().optional(),
  contactPhone: z.string().trim().nullable().optional(),
  attendeeNames: z.array(z.string().trim()).optional().default([]),
  meetingLink: z.string().trim().nullable().optional(),
  noteBody: z.string().trim().max(4000).nullable().optional(),
  targetTaskTitle: z.string().trim().max(200).nullable().optional(),
  nextStatus: z
    .preprocess(
      (v) => (typeof v === "string" ? v.trim().toUpperCase() : v),
      z.enum([
        "DRAFT",
        "ASSIGNED",
        "IN_PROGRESS",
        "IN_REVIEW",
        "CHANGES_REQUESTED",
        "APPROVED",
        "CANCELLED",
      ]),
    )
    .nullable()
    .optional(),
  // Shared
  clarification: z.string().trim().nullable().optional(),
});

export type ExtractedAction = z.infer<typeof extractedActionSchema>;

export interface AssistantActionResult {
  handled: boolean;
  actionType?:
    | "task_created"
    | "message_sent"
    | "proposal_created"
    | "report_created"
    | "client_created"
    | "meeting_scheduled"
    | "note_added"
    | "invoice_created"
    | "task_updated";
  created?: boolean;
  taskId?: string;
  reply: string;
}

export interface AssistantAttachment {
  name: string;
  storageKey: string;
  mimeType: string;
  sizeBytes: number;
  url: string;
}

const ACTION_PATTERNS = [
  // Task creation
  /\b(add|create|assign|make|schedule|set|give|put)\b.{0,40}\b(task|post|reel|edit|shoot|video|design|graphic|work|kaam|assignment)\b/i,
  /\b(task|post|reel|edit|shoot|kaam)\b.{0,40}\b(add|create|assign|bana\w*|laga\w*|de\s*do|dalo|daal\w*|rakh\w*|bhej\w*|kro|karo|kar\s*do|kr\s*do)\b/i,
  /\b(ko)\b.{1,30}\b(task|post|reel|edit|shoot|kaam)\b/i,
  /\b(task|post|reel|edit|shoot)\b.{1,30}\b(ko)\b/i,
  // Direct messaging
  /\b(send|bhej\w*|msg|dm|message|tell)\b.{0,40}\b(message|msg|dm|to|ko)\b/i,
  /\b(ko)\b.{0,30}\b(message|msg|dm|bhej\w*|bolo|bol\s*do|send)\b/i,
  // Proposal generation
  /\b(proposal|quotation|quote)\b/i,
  // Reports / best performer / recommendations
  /\b(monthly\s*report|client\s*report|task\s*report|performance\s*report|progress\s*report|full\s*report|report\s*bana\w*|report\s*chahiye|report\s*do|create\s*report|generate\s*report|export\s*report|ki\s*report|ka\s*report)\b/i,
  /\b(best\s*perform\w*|top\s*perform\w*|star\s*perform\w*|employee\s*of\s*the\s*month|best\s*member|most\s*productive|leaderboard)\b/i,
  /\b(recommend\w*|suggestion\w*|advice|behtar|improve|bottleneck)\b/i,
  // Clients / Meetings / Notes / Invoices / Task Status Updates
  /\b(add|create|new|bana\w*)\b.{0,30}\b(client|company|meeting|call|note|invoice|bill)\b/i,
  /\b(client|meeting|note|invoice|bill)\b.{0,30}\b(add|create|schedule|bana\w*|laga\w*|rakh\w*|save|kro|karo|kar\s*do)\b/i,
  /\b(approve|complete|mark\s+as|start\s+task|change\s+status|update\s+status|in\s+progress|in\s+review|cancel\s+task|ko\s+approve|ko\s+complete)\b/i,
];

/**
 * Fast heuristic so simple Q&A messages skip the extra action-extraction LLM call.
 */
export function looksLikeActionIntent(message: string): boolean {
  const m = message.trim();
  if (m.length < 6) return false;
  if (
    /^(what\s+tasks\s+are|which\s+tasks|show\s+all\s+clients|any\s+locked|unread\s+notification|upcoming\s+meeting|visible\s+note|uploaded\s+document)/i.test(
      m,
    )
  ) {
    return false;
  }
  return ACTION_PATTERNS.some((re) => re.test(m));
}

export function getPktNowParts(now = new Date()): {
  isoDate: string;
  time24: string;
  weekday: string;
  monthKey: string;
} {
  const pktMs = now.getTime() + 5 * 60 * 60 * 1000;
  const pkt = new Date(pktMs);
  const isoDate = pkt.toISOString().slice(0, 10);
  const time24 = pkt.toISOString().slice(11, 16);
  const monthKey = isoDate.slice(0, 7);
  const weekday = pkt.toLocaleDateString("en-US", {
    weekday: "long",
    timeZone: "UTC",
  });
  return { isoDate, time24, weekday, monthKey };
}

export function parsePktDateTime(
  dueDate: string | null | undefined,
  dueTime: string | null | undefined,
): Date | null {
  if (!dueDate || !/^\d{4}-\d{2}-\d{2}$/.test(dueDate.trim())) {
    return null;
  }
  const cleanTime =
    dueTime && /^([01]\d|2[0-3]):[0-5]\d$/.test(dueTime.trim())
      ? dueTime.trim()
      : "17:00";
  const dt = new Date(`${dueDate.trim()}T${cleanTime}:00+05:00`);
  if (Number.isNaN(dt.getTime())) return null;
  return dt;
}

export function extractJsonObject(raw: string): Record<string, unknown> | null {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    const parsed = JSON.parse(candidate.slice(start, end + 1));
    return parsed && typeof parsed === "object"
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

async function runActionExtractionLLM(
  systemPrompt: string,
  userMessage: string,
): Promise<string | null> {
  const providers = [
    {
      apiKey: process.env.VAAYA_API_KEY,
      baseURL: process.env.VAAYA_BASE_URL || "https://vaaya.ai/api/llm/v1",
      model: process.env.VAAYA_MODEL || "vaaya/free",
    },
    {
      apiKey: process.env.GEMINI_API_KEY,
      baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/",
      model: process.env.GEMINI_MODEL || "gemini-flash-lite-latest",
    },
    {
      apiKey: process.env.OPENAI_API_KEY,
      baseURL: undefined,
      model: process.env.AI_MODEL || "gpt-4o-mini",
    },
  ].filter((p) => p.apiKey);

  for (const { apiKey, baseURL, model } of providers) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const client = new OpenAI({ apiKey, baseURL, maxRetries: 0 });
      const completion = await Promise.race([
        client.chat.completions.create({
          model,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userMessage },
          ],
          temperature: 0,
          max_tokens: 700,
        }),
        new Promise<never>((_, reject) => {
          timer = setTimeout(
            () => reject(new Error("Action extraction timeout")),
            15_000,
          );
        }),
      ]);
      return completion.choices[0]?.message?.content ?? null;
    } catch (err) {
      console.error(`Assistant action extraction failed (${model}):`, err);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
  return null;
}

function formatPktDisplay(date: Date): string {
  return date.toLocaleString("en-PK", {
    timeZone: "Asia/Karachi",
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function resolveMember<
  T extends { id: string; name: string; role: string; jobTitle: string | null },
>(
  users: T[],
  id: string | null | undefined,
  hint: string | null | undefined,
): { match: T | null; matches: T[] } {
  if (id) {
    const exact = users.find((u) => u.id === id);
    if (exact) return { match: exact, matches: [exact] };
  }
  if (hint?.trim()) {
    const h = hint.trim().toLowerCase();
    const matches = users.filter(
      (u) =>
        u.name.toLowerCase().includes(h) ||
        (u.jobTitle ?? "").toLowerCase().includes(h),
    );
    if (matches.length === 1) return { match: matches[0], matches };
    return { match: null, matches };
  }
  return { match: null, matches: [] };
}

function resolveClient<T extends { id: string; company: string }>(
  clients: T[],
  id: string | null | undefined,
  hint: string | null | undefined,
): { match: T | null; matches: T[] } {
  if (id) {
    const exact = clients.find((c) => c.id === id);
    if (exact) return { match: exact, matches: [exact] };
  }
  if (hint?.trim()) {
    const h = hint.trim().toLowerCase();
    const matches = clients.filter((c) => c.company.toLowerCase().includes(h));
    if (matches.length === 1) return { match: matches[0], matches };
    return { match: null, matches };
  }
  return { match: null, matches: [] };
}

export async function tryExecuteAssistantAction(params: {
  actor: {
    id: string;
    name: string;
    role: Role;
    jobTitle?: string | null;
    teamId?: string | null;
    ledTeamIds: string[];
  };
  message: string;
  attachments?: AssistantAttachment[];
}): Promise<AssistantActionResult | null> {
  const { actor, message, attachments = [] } = params;
  if (!looksLikeActionIntent(message)) {
    return null;
  }

  const canAssignOthers = isSocialOrManagement({
    role: actor.role,
    jobTitle: actor.jobTitle,
  });

  const [users, clients] = await Promise.all([
    db.user.findMany({
      where: { banned: false },
      select: { id: true, name: true, role: true, jobTitle: true, teamId: true },
      orderBy: { name: "asc" },
    }),
    db.client.findMany({
      where: { deletedAt: null },
      select: { id: true, company: true, currency: true },
      orderBy: { company: "asc" },
    }),
  ]);

  const pktNow = getPktNowParts();
  const userList = users
    .map(
      (u) =>
        `- id="${u.id}" | name="${u.name}" | role="${u.role}" | title="${u.jobTitle ?? "Team Member"}"`,
    )
    .join("\n");
  const clientList = clients
    .map((c) => `- id="${c.id}" | company="${c.company}" | currency="${c.currency}"`)
    .join("\n");

  const systemPrompt = `You are the strict action-router for FTZ Agency CRM powered by Vaaya AI.
Users may write in English, Roman Urdu, or Urdu ("kal", "aaj", "sham 5 baje", "bhej do", "bana do", "behtareen performer", "mahine ki report").
Current Pakistan Time (Asia/Karachi, UTC+5): ${pktNow.isoDate} ${pktNow.time24} (${pktNow.weekday}), Current Month: ${pktNow.monthKey}.

TEAM MEMBERS:
${userList || "(none)"}

CLIENTS:
${clientList || "(none)"}

Choose the best action and respond with ONLY a raw JSON object (no markdown fences, no commentary):
1. "create_task" — add/create/assign/schedule a task/post/reel/edit/shoot.
2. "send_message" — send a direct message/DM to a team member.
3. "create_proposal" — create/generate a client proposal/quotation.
4. "monthly_report" — generate a monthly report (agency-wide, OR for a specific member via assigneeNameHint, OR for a specific client via clientNameHint).
5. "best_performer" — pick the best/top performer of a month or leaderboard.
6. "task_report" — detailed task status/overdue/workload report (supports member/client filter).
7. "create_client" — add a new client/company to the CRM.
8. "schedule_meeting" — schedule a meeting/call with attendees and/or a client.
9. "add_note" — add a note linked to a client (or task).
10. "create_invoice" — create a draft invoice for a client with line items.
11. "update_task_status" — approve, complete, start, or update status of an existing task.
12. "recommendations" — AI recommendations, bottlenecks, improvements, next steps.
13. "none" — pure general question that doesn't fit any action above.

JSON shape (fill only relevant fields, null for unused):
{
  "action": "create_task"|"send_message"|"create_proposal"|"monthly_report"|"best_performer"|"task_report"|"create_client"|"schedule_meeting"|"add_note"|"create_invoice"|"update_task_status"|"recommendations"|"none",
  "title": string|null,
  "description": string|null,
  "assigneeId": string|null,
  "assigneeNameHint": string|null,
  "clientId": string|null,
  "clientNameHint": string|null,
  "dueDate": "YYYY-MM-DD"|null,
  "dueTime": "HH:mm"|null,
  "type": "POST"|"REEL"|"EDIT"|"SHOOT"|"DEV"|"OTHER",
  "platform": "Instagram"|"Facebook"|"TikTok"|"LinkedIn"|"YouTube"|"X"|null,
  "priority": "LOW"|"NORMAL"|"HIGH"|"URGENT",
  "recipientId": string|null,
  "recipientNameHint": string|null,
  "messageBody": string|null,
  "proposalTitle": string|null,
  "currency": "PKR"|"USD",
  "terms": string|null,
  "validUntil": "YYYY-MM-DD"|null,
  "proposalItems": [{"description": string, "quantity": number, "unitPrice": number}],
  "monthKey": "YYYY-MM"|null,
  "companyName": string|null,
  "industry": string|null,
  "packageName": string|null,
  "retainerAmount": number|null,
  "services": string[],
  "contactName": string|null,
  "contactEmail": string|null,
  "contactPhone": string|null,
  "attendeeNames": string[],
  "meetingLink": string|null,
  "noteBody": string|null,
  "targetTaskTitle": string|null,
  "nextStatus": "DRAFT"|"ASSIGNED"|"IN_PROGRESS"|"IN_REVIEW"|"CHANGES_REQUESTED"|"APPROVED"|"CANCELLED"|null,
  "clarification": string|null
}

For "create_proposal" / "create_invoice": if user specifies prices, use them accurately in proposalItems. For "monthly_report" / "task_report": handle spelling typos in member/client names (match closest name from TEAM MEMBERS / CLIENTS!).`;

  const rawReply = await runActionExtractionLLM(systemPrompt, message);
  if (!rawReply) return null;

  const jsonObj = extractJsonObject(rawReply);
  if (!jsonObj) return null;

  const parsed = extractedActionSchema.safeParse(jsonObj);
  if (!parsed.success || parsed.data.action === "none") return null;

  const data = parsed.data;

  // ─────────────────────────────────────────────
  // 1. SEND DIRECT MESSAGE
  // ─────────────────────────────────────────────
  if (data.action === "send_message") {
    const { match: recipient, matches } = resolveMember(
      users,
      data.recipientId ?? data.assigneeId,
      data.recipientNameHint ?? data.assigneeNameHint,
    );
    if (!recipient) {
      if (matches.length > 1) {
        return {
          handled: true,
          reply: `## Which team member?\nMultiple members matched:\n${matches.map((m) => `- **${m.name}** (${m.jobTitle ?? m.role})`).join("\n")}\n\nPlease repeat with the exact name.`,
        };
      }
      return {
        handled: true,
        reply: `## Recipient Needed\nKis team member ko message bhejna hai?\n\n**Available members:** ${users.slice(0, 12).map((u) => `\`${u.name}\``).join(", ")}`,
      };
    }

    const body = (data.messageBody ?? data.description ?? "").trim();
    if (!body) {
      return {
        handled: true,
        reply: `## Message Text Needed\n**${recipient.name}** ko kya message bhejna hai? Example:\n- *"Send message to ${recipient.name}: Please share the reel draft by 5pm."*`,
      };
    }

    await db.$transaction(async (tx) => {
      const msg = await tx.directMessage.create({
        data: { senderId: actor.id, recipientId: recipient.id, body },
        select: { id: true },
      });
      if (recipient.id !== actor.id) {
        await tx.notification.create({
          data: {
            userId: recipient.id,
            type: "DIRECT_MESSAGE",
            title: `New message from ${actor.name}: ${body.slice(0, 60)}`,
            link: `/messages?with=${actor.id}`,
            dedupeKey: `ai_dm_${msg.id}`,
          },
        });
      }
    });

    revalidatePath("/messages");
    return {
      handled: true,
      created: true,
      actionType: "message_sent",
      reply: [
        `## Message Sent`,
        `Your direct message has been delivered.`,
        "",
        `| Field | Details |`,
        `| --- | --- |`,
        `| **To** | ${recipient.name} (${recipient.jobTitle ?? recipient.role}) |`,
        `| **Message** | ${body} |`,
        `| **Notification** | Sent immediately |`,
        "",
        `[Open Messages](/messages)`,
      ].join("\n"),
    };
  }

  // ─────────────────────────────────────────────
  // 2. CREATE PROPOSAL + MODERN PRINTABLE DOC
  // ─────────────────────────────────────────────
  if (data.action === "create_proposal") {
    if (actor.role === "member") {
      return {
        handled: true,
        reply:
          "## Permission Required\nOnly **CEO, Manager, or Team Lead** can create client proposals.",
      };
    }

    const { match: client, matches } = resolveClient(
      clients,
      data.clientId,
      data.clientNameHint,
    );
    if (!client) {
      if (matches.length > 1) {
        return {
          handled: true,
          reply: `## Which client?\nMultiple clients matched:\n${matches.map((c) => `- **${c.company}**`).join("\n")}`,
        };
      }
      return {
        handled: true,
        reply: `## Client Needed\nKis client ke liye proposal banana hai?\n\n**Available clients:** ${clients.slice(0, 12).map((c) => `\`${c.company}\``).join(", ") || "No active clients yet"}`,
      };
    }

    const items =
      data.proposalItems.length > 0
        ? data.proposalItems
        : [
            {
              description: "Social Media Management & Content Production",
              quantity: 1,
              unitPrice: 0,
            },
          ];

    const total = items.reduce(
      (sum, it) => sum + Number(it.quantity) * Number(it.unitPrice),
      0,
    );
    const currency = data.currency || client.currency || "PKR";
    const title =
      data.proposalTitle?.trim() ||
      data.title?.trim() ||
      `Service Proposal — ${client.company}`;
    const terms =
      data.terms?.trim() ||
      "• 50% advance payment to kick off the project.\n• Up to 2 revision rounds included per deliverable.\n• Timeline begins upon receipt of brand assets and advance.";
    const validUntilDate =
      data.validUntil && /^\d{4}-\d{2}-\d{2}$/.test(data.validUntil)
        ? new Date(`${data.validUntil}T00:00:00Z`)
        : new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
    const validUntilStr = validUntilDate.toISOString().slice(0, 10);

    const proposal = await db.$transaction(async (tx) => {
      const created = await tx.proposal.create({
        data: {
          clientId: client.id,
          createdById: actor.id,
          title,
          status: "DRAFT",
          currency,
          total,
          terms,
          validUntil: validUntilDate,
        },
        select: { id: true, number: true, title: true },
      });

      await tx.proposalItem.createMany({
        data: items.map((it, idx) => ({
          proposalId: created.id,
          description: it.description,
          quantity: it.quantity,
          unitPrice: it.unitPrice,
          position: idx,
        })),
      });

      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: "AI_PROPOSAL_CREATED",
          entity: "proposal",
          entityId: created.id,
        },
      });

      return created;
    });

    const proposalInput = {
      proposalNumber: proposal.number,
      title: proposal.title,
      clientName: client.company,
      currency,
      total,
      terms,
      validUntil: validUntilStr,
      createdByName: actor.name,
      items,
    };
    const html = renderModernProposalHtml(proposalInput);
    const bundle = await saveProposalBundle({
      actorId: actor.id,
      clientId: client.id,
      proposal: proposalInput,
      html,
    });

    revalidatePath("/proposals");
    revalidatePath(`/proposals/${proposal.id}`);
    revalidatePath("/documents");

    const itemRows = items
      .map(
        (it) =>
          `| ${it.description} | ${it.quantity} | ${currency} ${it.unitPrice.toLocaleString()} | **${currency} ${(it.quantity * it.unitPrice).toLocaleString()}** |`,
      )
      .join("\n");

    return {
      handled: true,
      created: true,
      actionType: "proposal_created",
      reply: [
        `## Proposal Created — #${proposal.number}`,
        `**${proposal.title}** for **${client.company}** (Status: \`DRAFT\`)`,
        "",
        `| Deliverable | Qty | Unit Price | Amount |`,
        `| --- | --- | --- | --- |`,
        itemRows,
        "",
        `- **Total:** **${currency} ${total.toLocaleString()}**`,
        `- **Valid Until:** ${validUntilStr}`,
        "",
        `### Download Proposal`,
        `[Download PDF](${bundle.pdfUrl}) [Download Word (.docx)](${bundle.docxUrl}) [Download Excel (.xlsx)](${bundle.xlsxUrl}) [Preview Doc](${bundle.htmlUrl})`,
        "",
        `[Open Proposal](/proposals/${proposal.id}) · [All Documents](/documents)`,
      ].join("\n"),
    };
  }

  // ─────────────────────────────────────────────
  // 3. MONTHLY / CLIENT / MEMBER REPORT (+ PDF / DOCX / XLSX / HTML)
  // ─────────────────────────────────────────────
  if (data.action === "monthly_report") {
    const { match: focusMember } = resolveMember(
      users,
      data.assigneeId ?? data.recipientId,
      data.assigneeNameHint ?? data.recipientNameHint,
    );
    const { match: focusClient } = resolveClient(
      clients,
      data.clientId,
      data.clientNameHint ?? data.companyName,
    );
    const analytics = await computeMonthlyAnalytics(
      actor,
      data.monthKey,
      focusMember ? { id: focusMember.id, name: focusMember.name } : null,
      focusClient
        ? { id: focusClient.id, company: focusClient.company }
        : null,
    );
    const html = renderModernReportHtml(analytics);
    const bundle = await saveReportBundle({
      actorId: actor.id,
      data: analytics,
      html,
    });

    revalidatePath("/documents");
    revalidatePath("/reports");

    const best = analytics.bestPerformer;
    const topRows = analytics.leaderboard
      .slice(0, 6)
      .map(
        (m, idx) =>
          `| #${idx + 1} | **${m.name}** | ${m.approved}/${m.totalAssigned} | ${m.onTimePct}% | ${m.overdue} | **${m.score}** |`,
      )
      .join("\n");

    return {
      handled: true,
      created: true,
      actionType: "report_created",
      reply: [
        `## Monthly Report — ${analytics.monthLabel}`,
        "",
        `### Download Report Files`,
        `[Download PDF](${bundle.pdfUrl}) [Download Word (.docx)](${bundle.docxUrl}) [Download Excel (.xlsx)](${bundle.xlsxUrl}) [Preview Doc](${bundle.htmlUrl})`,
        "",
        `### Key Metrics`,
        `| Metric | Value |`,
        `| --- | --- |`,
        `| Total Tasks | **${analytics.totals.totalTasks}** |`,
        `| Approved / Completed | **${analytics.totals.approved}** (${analytics.totals.completionPct}%) |`,
        `| On-Time Rate | **${analytics.totals.onTimePct !== null ? `${analytics.totals.onTimePct}%` : "—"}** |`,
        `| Overdue Tasks | **${analytics.totals.overdue}** |`,
        `| Hours Logged | **${analytics.totals.totalHours}h** |`,
        ...(analytics.isManagement
          ? [
              `| Paid Revenue | **${analytics.totals.paidRevenue.toLocaleString()}** |`,
              `| Open Invoices | **${analytics.totals.openInvoicesTotal.toLocaleString()}** |`,
              `| Proposals Accepted | **${analytics.totals.acceptedProposals}/${analytics.totals.totalProposals}** |`,
            ]
          : []),
        "",
        best
          ? `### Best Performer of ${analytics.monthLabel}\n🏆 **${best.name}** (${best.jobTitle}) — **${best.approved} approved**, **${best.onTimePct}% on-time**, **${best.hoursLogged}h logged**, Score **${best.score}**`
          : `### Best Performer\nNo active member task data recorded for ${analytics.monthLabel}.`,
        "",
        ...(analytics.leaderboard.length > 0
          ? [
              `### Team Leaderboard`,
              `| Rank | Member | Approved | On-Time | Overdue | Score |`,
              `| --- | --- | --- | --- | --- | --- |`,
              topRows,
              "",
            ]
          : []),
        `### AI Recommendations`,
        ...analytics.recommendations.map((r) => `- ${r}`),
        "",
        `[All Documents](/documents) · [Full Reports](/reports)`,
      ].join("\n"),
    };
  }

  // ─────────────────────────────────────────────
  // 4. BEST PERFORMER OF THE MONTH
  // ─────────────────────────────────────────────
  if (data.action === "best_performer") {
    const analytics = await computeMonthlyAnalytics(actor, data.monthKey);
    const best = analytics.bestPerformer;
    if (!best) {
      return {
        handled: true,
        reply: `## Best Performer — ${analytics.monthLabel}\nIs month mein abhi tak koi task activity ya hours log record nahi hue.`,
      };
    }

    const rows = analytics.leaderboard
      .slice(0, 8)
      .map(
        (m, idx) =>
          `| #${idx + 1} | **${m.name}** (${m.jobTitle}) | ${m.approved} | ${m.onTimePct}% | ${m.revisions} | ${m.overdue} | **${m.score}** |`,
      )
      .join("\n");

    return {
      handled: true,
      reply: [
        `## Best Performer — ${analytics.monthLabel}`,
        `🏆 **${best.name}** — *${best.jobTitle}*`,
        "",
        `- **Score:** **${best.score}** (weighted by approvals, completion, on-time %, hours, minus overdue/misses/revisions)`,
        `- **Approved Tasks:** **${best.approved}** / ${best.totalAssigned}`,
        `- **On-Time Rate:** **${best.onTimePct}%**`,
        `- **Hours Logged:** **${best.hoursLogged}h**`,
        `- **Revisions / Overdue:** ${best.revisions} rev · ${best.overdue} overdue`,
        "",
        `### Full Leaderboard`,
        `| Rank | Member | Approved | On-Time | Rev | Overdue | Score |`,
        `| --- | --- | --- | --- | --- | --- | --- |`,
        rows,
        "",
        `### Recommendation`,
        `- Recognize **${best.name}** in team announcements! You can also ask *"Generate monthly report"* for a printable PDF document.`,
      ].join("\n"),
    };
  }

  // ─────────────────────────────────────────────
  // 5. TASK REPORT & WORKLOAD (supports member/client filter)
  // ─────────────────────────────────────────────
  if (data.action === "task_report") {
    const { match: focusMember } = resolveMember(
      users,
      data.assigneeId ?? data.recipientId,
      data.assigneeNameHint ?? data.recipientNameHint,
    );
    const { match: focusClient } = resolveClient(
      clients,
      data.clientId,
      data.clientNameHint ?? data.companyName,
    );
    const analytics = await computeMonthlyAnalytics(
      actor,
      data.monthKey,
      focusMember ? { id: focusMember.id, name: focusMember.name } : null,
      focusClient
        ? { id: focusClient.id, company: focusClient.company }
        : null,
    );
    const html = renderModernReportHtml(analytics);
    const bundle = await saveReportBundle({
      actorId: actor.id,
      data: analytics,
      html,
    });
    revalidatePath("/documents");
    revalidatePath("/reports");
    const overdueList = analytics.overdueHighlights.slice(0, 6);
    const clientRows = analytics.clients
      .slice(0, 6)
      .map(
        (c) =>
          `| **${c.company}** | ${c.totalTasks} | ${c.approved} | ${c.overdue} | **${c.completionPct}%** |`,
      )
      .join("\n");

    return {
      handled: true,
      created: true,
      actionType: "report_created",
      reply: [
        `## Task Report — ${analytics.monthLabel}`,
        "",
        `### Download Report Files`,
        `[Download PDF](${bundle.pdfUrl}) [Download Word (.docx)](${bundle.docxUrl}) [Download Excel (.xlsx)](${bundle.xlsxUrl}) [Preview Doc](${bundle.htmlUrl})`,
        "",
        `| Status | Count |`,
        `| --- | --- |`,
        `| Total Tasks | **${analytics.totals.totalTasks}** |`,
        `| In Progress / Assigned | **${analytics.totals.inProgress}** |`,
        `| Waiting in Review | **${analytics.totals.inReview}** |`,
        `| Approved | **${analytics.totals.approved}** (${analytics.totals.completionPct}%) |`,
        `| Overdue | **${analytics.totals.overdue}** |`,
        "",
        ...(overdueList.length > 0
          ? [
              `### Overdue Tasks Requiring Attention`,
              ...overdueList.map(
                (t) =>
                  `- **${t.title}** — ${t.assigneeName} · ${t.clientName} (Due \`${t.dueDate}\`) · [Open](/tasks/${t.id})`,
              ),
              "",
            ]
          : []),
        ...(analytics.clients.length > 0
          ? [
              `### By Client`,
              `| Client | Total | Approved | Overdue | Progress |`,
              `| --- | --- | --- | --- | --- |`,
              clientRows,
              "",
            ]
          : []),
        `### Recommendations`,
        ...analytics.recommendations.slice(0, 4).map((r) => `- ${r}`),
      ].join("\n"),
    };
  }

  // ─────────────────────────────────────────────
  // 6. CREATE CLIENT
  // ─────────────────────────────────────────────
  if (data.action === "create_client") {
    if (actor.role !== "ceo" && actor.role !== "manager") {
      return {
        handled: true,
        reply:
          "## Permission Required\nOnly **CEO or Manager** can add new clients.",
      };
    }
    const company = (data.companyName ?? data.clientNameHint ?? data.title ?? "").trim();
    if (!company) {
      return {
        handled: true,
        reply:
          "## Client Name Needed\nNaye client ka naam batayein? Example:\n- *\"Add new client Acme Corp, industry Retail, retainer 120000 PKR\"*",
      };
    }

    const client = await db.$transaction(async (tx) => {
      const created = await tx.client.create({
        data: {
          company,
          status: "ACTIVE",
          industry: data.industry?.trim() || null,
          packageName: data.packageName?.trim() || null,
          services: data.services ?? [],
          ownerId: actor.id,
          currency: data.currency || "PKR",
          retainerAmount:
            data.retainerAmount !== null && data.retainerAmount !== undefined
              ? data.retainerAmount
              : null,
        },
        select: { id: true, company: true, status: true, currency: true },
      });

      if (data.contactName?.trim()) {
        await tx.contact.create({
          data: {
            clientId: created.id,
            name: data.contactName.trim(),
            email: data.contactEmail?.trim() || null,
            phone: data.contactPhone?.trim() || null,
          },
        });
      }

      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: "AI_CLIENT_CREATED",
          entity: "client",
          entityId: created.id,
        },
      });
      return created;
    });

    revalidatePath("/clients");
    revalidatePath("/social-calendar");
    revalidatePath("/smm");

    return {
      handled: true,
      created: true,
      actionType: "client_created",
      reply: [
        `## Client Added`,
        `| Field | Details |`,
        `| --- | --- |`,
        `| **Company** | **${client.company}** |`,
        `| **Status** | \`${client.status}\` |`,
        ...(data.industry ? [`| **Industry** | ${data.industry} |`] : []),
        ...(data.packageName ? [`| **Package** | ${data.packageName} |`] : []),
        ...(data.retainerAmount
          ? [
              `| **Retainer** | ${client.currency} ${data.retainerAmount.toLocaleString()} |`,
            ]
          : []),
        "",
        `[Open Client](/clients/${client.id}) · [Open Social Calendar](/social-calendar)`,
      ].join("\n"),
    };
  }

  // ─────────────────────────────────────────────
  // 7. SCHEDULE MEETING
  // ─────────────────────────────────────────────
  if (data.action === "schedule_meeting") {
    const meetingTitle = (data.title ?? data.proposalTitle ?? "").trim();
    const startsAt = parsePktDateTime(data.dueDate, data.dueTime ?? "15:00");
    if (!meetingTitle || !startsAt) {
      return {
        handled: true,
        reply:
          "## Meeting Details Needed\nMeeting ka title, date aur time batayein? Example:\n- *\"Kal 3pm Ali aur Sara ke saath Acme review meeting schedule karo\"*",
      };
    }

    const { match: client } = resolveClient(
      clients,
      data.clientId,
      data.clientNameHint ?? data.companyName,
    );
    const endsAt = new Date(startsAt.getTime() + 60 * 60 * 1000);
    const attendeeIds = new Set<string>([actor.id]);
    const attendeeLabelList: string[] = [];
    for (const rawName of data.attendeeNames ?? []) {
      const { match } = resolveMember(users, null, rawName);
      if (match) {
        attendeeIds.add(match.id);
        attendeeLabelList.push(match.name);
      }
    }

    const meeting = await db.$transaction(async (tx) => {
      const created = await tx.meeting.create({
        data: {
          title: meetingTitle,
          clientId: client?.id ?? null,
          createdById: actor.id,
          startsAt,
          endsAt,
          link: data.meetingLink?.trim() || null,
          agenda: data.description?.trim() || null,
        },
        select: { id: true, title: true },
      });

      await tx.meetingAttendee.createMany({
        data: Array.from(attendeeIds).map((uid) => ({
          meetingId: created.id,
          userId: uid,
        })),
        skipDuplicates: true,
      });

      for (const uid of attendeeIds) {
        if (uid === actor.id) continue;
        await tx.notification.create({
          data: {
            userId: uid,
            type: "MEETING_INVITE",
            title: `${actor.name} scheduled a meeting: ${meetingTitle}`,
            link: `/meetings/${created.id}`,
            dedupeKey: `ai_meet_${created.id}_${uid}`,
          },
        });
      }
      return created;
    });

    revalidatePath("/meetings");
    revalidatePath("/calendar");

    return {
      handled: true,
      created: true,
      actionType: "meeting_scheduled",
      reply: [
        `## Meeting Scheduled`,
        `| Field | Details |`,
        `| --- | --- |`,
        `| **Title** | **${meeting.title}** |`,
        `| **When (PKT)** | ${formatPktDisplay(startsAt)} |`,
        ...(client ? [`| **Client** | ${client.company} |`] : []),
        ...(attendeeLabelList.length > 0
          ? [`| **Attendees** | ${attendeeLabelList.join(", ")} |`]
          : []),
        "",
        `[Open Meeting](/meetings/${meeting.id}) · [All Meetings](/meetings)`,
      ].join("\n"),
    };
  }

  // ─────────────────────────────────────────────
  // 8. ADD NOTE (honors note_one_parent constraint)
  // ─────────────────────────────────────────────
  if (data.action === "add_note") {
    const body = (data.noteBody ?? data.description ?? data.messageBody ?? "").trim();
    if (!body) {
      return {
        handled: true,
        reply:
          "## Note Text Needed\nNote mein kya likhna hai? Example:\n- *\"Acme pe note add karo: Client prefers bold blue creatives\"*",
      };
    }
    const { match: client } = resolveClient(
      clients,
      data.clientId,
      data.clientNameHint ?? data.companyName,
    );
    const taskHint = (data.targetTaskTitle ?? "").trim();
    const matchedTask =
      !client && taskHint
        ? await db.task.findFirst({
            where: { title: { contains: taskHint, mode: "insensitive" } },
            select: { id: true, title: true },
          })
        : null;

    if (!client && !matchedTask) {
      return {
        handled: true,
        reply: `## Client or Task Needed\nYe note kis client ya task pe save karna hai?\n\n**Clients:** ${clients.slice(0, 10).map((c) => `\`${c.company}\``).join(", ") || "none"}`,
      };
    }

    await db.note.create({
      data: {
        authorId: actor.id,
        clientId: client ? client.id : null,
        taskId: !client && matchedTask ? matchedTask.id : null,
        body,
        visibility: "TEAM",
      },
    });
    revalidatePath("/notes");

    return {
      handled: true,
      created: true,
      actionType: "note_added",
      reply: [
        `## Note Saved`,
        `- **Linked To:** ${client ? client.company : matchedTask!.title}`,
        `- **Note:** ${body}`,
        "",
        `[Open Notes](/notes)`,
      ].join("\n"),
    };
  }

  // ─────────────────────────────────────────────
  // 9. CREATE INVOICE (CEO / Manager / Team Lead)
  // ─────────────────────────────────────────────
  if (data.action === "create_invoice") {
    if (actor.role === "member") {
      return {
        handled: true,
        reply:
          "## Permission Required\nOnly **CEO, Manager, or Team Lead** can create invoices.",
      };
    }
    const { match: client } = resolveClient(
      clients,
      data.clientId,
      data.clientNameHint ?? data.companyName,
    );
    if (!client) {
      return {
        handled: true,
        reply: `## Client Needed\nKis client ka invoice banana hai?\n\n**Clients:** ${clients.slice(0, 10).map((c) => `\`${c.company}\``).join(", ") || "none"}`,
      };
    }

    const items =
      data.proposalItems.length > 0
        ? data.proposalItems
        : [
            {
              description: data.title?.trim() || `Monthly Services — ${client.company}`,
              quantity: 1,
              unitPrice: Number(data.retainerAmount ?? 0),
            },
          ];

    const subtotal = items.reduce(
      (sum, it) => sum + Number(it.quantity) * Number(it.unitPrice),
      0,
    );
    const currency = data.currency || client.currency || "PKR";
    const issueDate = new Date();
    const dueDate =
      data.dueDate && /^\d{4}-\d{2}-\d{2}$/.test(data.dueDate)
        ? new Date(`${data.dueDate}T00:00:00Z`)
        : new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);

    const invoice = await db.$transaction(async (tx) => {
      const created = await tx.invoice.create({
        data: {
          clientId: client.id,
          createdById: actor.id,
          status: "DRAFT",
          issueDate,
          dueDate,
          subtotal,
          total: subtotal,
          currency,
          notes: data.description?.trim() || null,
        },
        select: { id: true, number: true },
      });

      await tx.invoiceItem.createMany({
        data: items.map((it, idx) => ({
          invoiceId: created.id,
          description: it.description,
          quantity: it.quantity,
          unitPrice: it.unitPrice,
          amount: Number(it.quantity) * Number(it.unitPrice),
          position: idx,
        })),
      });
      return created;
    });

    revalidatePath("/invoices");

    return {
      handled: true,
      created: true,
      actionType: "invoice_created",
      reply: [
        `## Draft Invoice Created — #${invoice.number}`,
        `| Field | Details |`,
        `| --- | --- |`,
        `| **Client** | **${client.company}** |`,
        `| **Amount** | **${currency} ${subtotal.toLocaleString()}** |`,
        `| **Due Date** | ${dueDate.toISOString().slice(0, 10)} |`,
        `| **Status** | \`DRAFT\` |`,
        "",
        `[Open Invoice](/invoices/${invoice.id}) · [All Invoices](/invoices)`,
      ].join("\n"),
    };
  }

  // ─────────────────────────────────────────────
  // 10. UPDATE TASK STATUS (strict role & self-review rules)
  // ─────────────────────────────────────────────
  if (data.action === "update_task_status") {
    const taskQuery = (data.targetTaskTitle ?? data.title ?? "").trim();
    const targetStatus = data.nextStatus;
    if (!taskQuery || !targetStatus) {
      return {
        handled: true,
        reply:
          "## Task & Status Needed\nBatayein kis task ka status kya karna hai? Example:\n- *\"Approve task Eid Banner\"*\n- *\"Mark Logo Design as IN_PROGRESS\"*",
      };
    }

    const candidates = await db.task.findMany({
      where: {
        title: { contains: taskQuery, mode: "insensitive" },
        status: { not: "LOCKED" },
      },
      select: {
        id: true,
        title: true,
        status: true,
        assigneeId: true,
        reviewerId: true,
      },
      take: 5,
    });

    if (candidates.length === 0) {
      return {
        handled: true,
        reply: `## Task Not Found\nI couldn't find an unlocked task matching **"${taskQuery}"**.`,
      };
    }
    if (candidates.length > 1) {
      return {
        handled: true,
        reply: `## Multiple Tasks Matched\n${candidates.map((t) => `- **${t.title}** (\`${t.status}\`) · [Open](/tasks/${t.id})`).join("\n")}\n\nPlease specify the exact task title.`,
      };
    }

    const task = candidates[0];
    const isMgmt = actor.role === "ceo" || actor.role === "manager";
    const isReviewer = task.reviewerId === actor.id;
    const isAssignee = task.assigneeId === actor.id;

    if (
      (targetStatus === "APPROVED" || targetStatus === "CHANGES_REQUESTED") &&
      !isMgmt &&
      (!isReviewer || isAssignee)
    ) {
      return {
        handled: true,
        reply:
          "## Permission Required\nOnly **CEO, Manager, or the assigned reviewer** (not the assignee) can approve or request changes.",
      };
    }
    if (!isMgmt && !isReviewer && !isAssignee) {
      return {
        handled: true,
        reply:
          "## Permission Required\nYou are not authorized to change this task's status.",
      };
    }

    await db.$transaction(async (tx) => {
      await tx.task.update({
        where: { id: task.id },
        data: {
          status: targetStatus,
          ...(targetStatus === "IN_REVIEW" ? { submittedAt: new Date() } : {}),
          ...(targetStatus === "APPROVED" ? { approvedAt: new Date() } : {}),
          version: { increment: 1 },
        },
      });
      await tx.taskEvent.create({
        data: {
          taskId: task.id,
          actorId: actor.id,
          action: `AI_STATUS_${targetStatus}`,
          fromValue: task.status,
          toValue: targetStatus,
        },
      });
      if (task.assigneeId && task.assigneeId !== actor.id) {
        await tx.notification.create({
          data: {
            userId: task.assigneeId,
            type: "TASK_STATUS_CHANGED",
            title: `${actor.name} updated "${task.title}" to ${targetStatus}`,
            link: `/tasks/${task.id}`,
            dedupeKey: `ai_status_${task.id}_${targetStatus}_${Date.now()}`,
          },
        });
      }
    });

    revalidatePath("/tasks");
    revalidatePath("/tasks/my-tasks");
    revalidatePath(`/tasks/${task.id}`);
    revalidatePath("/dashboard");

    return {
      handled: true,
      created: true,
      actionType: "task_updated",
      reply: [
        `## Task Status Updated`,
        `- **Task:** **${task.title}**`,
        `- **Status:** \`${task.status}\` → \`${targetStatus}\``,
        "",
        `[Open Task](/tasks/${task.id})`,
      ].join("\n"),
    };
  }

  // ─────────────────────────────────────────────
  // 11. AI RECOMMENDATIONS
  // ─────────────────────────────────────────────
  if (data.action === "recommendations") {
    const analytics = await computeMonthlyAnalytics(actor, data.monthKey);
    return {
      handled: true,
      reply: [
        `## AI Recommendations — ${analytics.monthLabel}`,
        `Based on live data (**${analytics.totals.totalTasks} tasks**, **${analytics.totals.completionPct}% complete**, **${analytics.totals.overdue} overdue**, **${analytics.totals.inReview} in review**):`,
        "",
        ...analytics.recommendations.map((r, i) => `${i + 1}. ${r}`),
        "",
        `### Quick Actions You Can Ask Me`,
        `- *"Generate monthly report doc"*`,
        `- *"Who is the best performer this month?"*`,
        `- *"Send message to [Name]: Please clear overdue tasks today."*`,
        `- *"Create proposal for [Client]..."*`,
      ].join("\n"),
    };
  }

  // ─────────────────────────────────────────────
  // 7. CREATE & ASSIGN TASK
  // ─────────────────────────────────────────────
  const { match: assignee, matches: assigneeMatches } = resolveMember(
    users,
    data.assigneeId,
    data.assigneeNameHint,
  );

  if (!assignee && data.assigneeNameHint) {
    if (assigneeMatches.length > 1) {
      return {
        handled: true,
        reply: `## Multiple Members Matched\n"${data.assigneeNameHint}" matched:\n${assigneeMatches.map((m) => `- **${m.name}** (${m.jobTitle ?? m.role})`).join("\n")}\n\nPlease specify the exact name.`,
      };
    }
    return {
      handled: true,
      reply: `## Member Not Found\nI couldn't find **"${data.assigneeNameHint}"**.\n\n**Available members:** ${users.slice(0, 12).map((u) => `\`${u.name}\``).join(", ") || "none"}`,
    };
  }

  if (assignee && assignee.id !== actor.id) {
    if (!canAssignOthers) {
      return {
        handled: true,
        reply:
          "## Permission Required\nOnly **CEO, Manager, Team Lead, or Social Media Manager** can assign tasks to other team members.",
      };
    }
    if (
      actor.role === "team_lead" &&
      !isSocialOrManagement({ role: "member", jobTitle: actor.jobTitle }) &&
      (!assignee.teamId || !actor.ledTeamIds.includes(assignee.teamId))
    ) {
      return {
        handled: true,
        reply: `## Out of Team Scope\nAs a Team Lead, you can only assign tasks to your own team (**${assignee.name}** is in a different team).`,
      };
    }
  }

  if (!data.title || data.title.trim().length < 2) {
    return {
      handled: true,
      reply:
        data.clarification ||
        `## Task Title Needed\nTask ka title batayein? Example:\n- *"Kal sham 5 baje Ali ko Acme ka Instagram Reel task add kro."*`,
    };
  }

  if (!assignee) {
    return {
      handled: true,
      reply: `## Assignee Needed\nYe task kis team member ko assign karna hai?\n\n**Available:** ${users.slice(0, 10).map((u) => `\`${u.name}\``).join(", ") || "none"}`,
    };
  }

  const dueAt = parsePktDateTime(data.dueDate, data.dueTime);
  if (!dueAt) {
    return {
      handled: true,
      reply: `## Due Date Needed\n**"${data.title}"** (${assignee.name}) ke liye date aur time batayein?\nExample: *"kal sham 5 baje"* ya *"2026-12-30 17:00"*.`,
    };
  }

  const { match: client } = resolveClient(
    clients,
    data.clientId,
    data.clientNameHint,
  );

  // Honor task_no_self_review DB check constraint
  const reviewer =
    assignee.id !== actor.id
      ? { id: actor.id }
      : users.find(
          (u) =>
            u.id !== assignee!.id && (u.role === "ceo" || u.role === "manager"),
        ) ??
        users.find((u) => u.id !== assignee!.id) ??
        null;

  const canActivate = Boolean(reviewer && reviewer.id !== assignee.id);
  const groupName = dueAt.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "Asia/Karachi",
  });
  const isSocial = ["POST", "REEL", "EDIT", "SHOOT"].includes(data.type);

  const created = await db.$transaction(async (tx) => {
    const task = await tx.task.create({
      data: {
        title: data.title!.trim(),
        description: data.description?.trim() || null,
        type: data.type,
        platform: data.platform ?? null,
        priority: data.priority,
        postApprovalStatus: isSocial ? "POST_TASK" : null,
        clientId: client?.id ?? null,
        groupName,
        createdById: actor.id,
        status: canActivate ? "ASSIGNED" : "DRAFT",
        assigneeId: canActivate ? assignee!.id : null,
        reviewerId: canActivate ? reviewer!.id : null,
        dueAt,
        originalDueAt: dueAt,
      },
      select: { id: true, title: true, status: true },
    });

    await tx.taskEvent.create({
      data: {
        taskId: task.id,
        actorId: actor.id,
        action: "AI_CREATED_TASK",
        toValue: `${assignee!.name} (${data.type})`,
        reason: message.slice(0, 240),
      },
    });

    if (canActivate && assignee!.id !== actor.id) {
      await tx.notification.create({
        data: {
          userId: assignee!.id,
          type: "TASK_ASSIGNED",
          title: `${actor.name} assigned you a task: ${task.title}`,
          link: `/tasks/${task.id}`,
          dedupeKey: `ai_task_${task.id}_${assignee!.id}`,
        },
      });
    }

    for (const file of attachments) {
      const doc = await tx.document.create({
        data: {
          clientId: client?.id ?? null,
          taskId: task.id,
          name: file.name,
          folder:
            file.mimeType.startsWith("image/") ||
            file.mimeType.startsWith("video/")
              ? "media"
              : "docs",
          externalUrl: file.url,
          visibility: "TEAM",
        },
      });
      await tx.documentVersion.create({
        data: {
          documentId: doc.id,
          versionNo: 1,
          storageKey: file.storageKey,
          mimeType: file.mimeType,
          sizeBytes: file.sizeBytes,
          uploadedById: actor.id,
        },
      });
    }

    return task;
  });

  revalidatePath("/tasks");
  revalidatePath("/tasks/my-tasks");
  revalidatePath("/dashboard");
  revalidatePath("/calendar");
  revalidatePath("/social-calendar");
  revalidatePath("/smm");

  return {
    handled: true,
    created: true,
    actionType: "task_created",
    taskId: created.id,
    reply: [
      `## Task Created & Assigned`,
      `| Field | Details |`,
      `| --- | --- |`,
      `| **Title** | ${created.title} |`,
      `| **Assigned To** | **${assignee.name}**${assignee.jobTitle ? ` (${assignee.jobTitle})` : ""} |`,
      `| **Due (PKT)** | ${formatPktDisplay(dueAt)} |`,
      `| **Type / Platform** | ${data.type}${data.platform ? ` · ${data.platform}` : ""} |`,
      `| **Priority** | \`${data.priority}\` |`,
      ...(client ? [`| **Client** | ${client.company} |`] : []),
      ...(data.description ? [`| **Brief** | ${data.description} |`] : []),
      ...(attachments.length > 0
        ? [
            `| **Attached** | ${attachments.map((f) => f.name).join(", ")} |`,
          ]
        : []),
      "",
      `[Open Task](/tasks/${created.id})${isSocial ? ` · [Open Social Calendar](/social-calendar)` : ""}`,
      ...(canActivate && assignee.id !== actor.id
        ? [`*Notification sent to ${assignee.name}.*`]
        : []),
    ].join("\n"),
  };
}
