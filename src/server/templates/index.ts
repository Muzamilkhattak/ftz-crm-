import { z } from "zod";
import type { TaskType } from "../../generated/prisma/client";
import { db } from "../db";
import { assertAllowed, canEditClients, type Actor } from "../permissions";

export const createTemplateSchema = z.object({
  name: z.string().trim().min(1).max(200),
  steps: z
    .array(
      z.object({
        position: z.number().int().min(0),
        title: z.string().trim().min(1).max(200),
        type: z
          .enum(["POST", "REEL", "EDIT", "SHOOT", "DEV", "OTHER"])
          .default("OTHER"),
        dueInDays: z.number().int().min(0),
      }),
    )
    .min(1),
});

export const createRecurringRuleSchema = z.object({
  templateId: z.string().min(1),
  clientId: z.string().min(1).nullable().optional(),
  assigneeId: z.string().min(1),
  reviewerId: z.string().min(1),
  cron: z.string().trim().min(1),
  nextRunAt: z.coerce.date(),
});

export async function createTaskTemplate(
  actor: Actor,
  rawInput: z.input<typeof createTemplateSchema>,
) {
  assertAllowed(
    canEditClients(actor),
    "Only CEO or Manager can create task templates",
  );
  const input = createTemplateSchema.parse(rawInput);

  return db.taskTemplate.create({
    data: {
      name: input.name,
      steps: {
        create: input.steps.map((s) => ({
          position: s.position,
          title: s.title,
          type: s.type as TaskType,
          dueInDays: s.dueInDays,
        })),
      },
    },
    include: { steps: { orderBy: { position: "asc" } } },
  });
}

export async function createRecurringRule(
  actor: Actor,
  rawInput: z.input<typeof createRecurringRuleSchema>,
) {
  assertAllowed(
    canEditClients(actor),
    "Only CEO or Manager can create recurring rules",
  );
  const input = createRecurringRuleSchema.parse(rawInput);

  if (input.assigneeId === input.reviewerId) {
    throw new Error("Assignee and reviewer must be different people");
  }

  return db.recurringRule.create({
    data: {
      templateId: input.templateId,
      clientId: input.clientId ?? null,
      assigneeId: input.assigneeId,
      reviewerId: input.reviewerId,
      cron: input.cron,
      nextRunAt: input.nextRunAt,
    },
  });
}
