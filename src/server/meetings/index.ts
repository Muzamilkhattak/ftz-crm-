import { z } from "zod";
import { db } from "../db";
import { assertAllowed, type Actor } from "../permissions";

export const createMeetingSchema = z.object({
  clientId: z.string().min(1).nullable().optional(),
  title: z.string().trim().min(1).max(200),
  startsAt: z.coerce.date(),
  endsAt: z.coerce.date().nullable().optional(),
  link: z.string().url().nullable().optional(),
  agenda: z.string().nullable().optional(),
  minutes: z.string().nullable().optional(),
  attendeeIds: z.array(z.string().min(1)).default([]),
});

export const actionItemToTaskSchema = z.object({
  meetingId: z.string().min(1),
  title: z.string().trim().min(1).max(200),
  clientId: z.string().min(1).nullable().optional(),
});

export async function createMeeting(
  actor: Actor,
  rawInput: z.input<typeof createMeetingSchema>,
) {
  assertAllowed(
    actor.role === "ceo" || actor.role === "manager" || actor.role === "team_lead",
    "Only CEO, Manager, or Team Lead can schedule meetings",
  );
  const input = createMeetingSchema.parse(rawInput);

  return db.meeting.create({
    data: {
      clientId: input.clientId ?? null,
      createdById: actor.id,
      title: input.title,
      startsAt: input.startsAt,
      endsAt: input.endsAt ?? null,
      link: input.link ?? null,
      agenda: input.agenda ?? null,
      minutes: input.minutes ?? null,
      attendees: {
        create: input.attendeeIds.map((userId) => ({ userId })),
      },
    },
    include: { attendees: true },
  });
}

export async function createTaskFromMeetingActionItem(
  actor: Actor,
  rawInput: z.input<typeof actionItemToTaskSchema>,
) {
  const input = actionItemToTaskSchema.parse(rawInput);

  return db.$transaction(async (tx) => {
    const task = await tx.task.create({
      data: {
        title: input.title,
        clientId: input.clientId ?? null,
        meetingId: input.meetingId,
        status: "DRAFT",
        createdById: actor.id,
      },
    });

    await tx.taskEvent.create({
      data: {
        taskId: task.id,
        actorId: actor.id,
        action: "CREATED_FROM_MEETING",
        fromValue: input.meetingId,
        toValue: "DRAFT",
      },
    });

    return task;
  });
}
