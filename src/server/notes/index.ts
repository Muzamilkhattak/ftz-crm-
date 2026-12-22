import { z } from "zod";
import type { Prisma, Visibility } from "../../generated/prisma/client";
import { db } from "../db";
import type { Actor } from "../permissions";

export const createNoteSchema = z
  .object({
    clientId: z.string().min(1).optional(),
    taskId: z.string().min(1).optional(),
    meetingId: z.string().min(1).optional(),
    body: z.string().trim().min(1),
    visibility: z.enum(["PRIVATE", "TEAM"]).default("TEAM"),
    pinned: z.boolean().default(false),
  })
  .refine(
    (d) => [d.clientId, d.taskId, d.meetingId].filter(Boolean).length === 1,
    { message: "Note must belong to exactly one parent (client, task, or meeting)" },
  );

export function canReadNote(
  actor: Actor,
  note: { authorId: string; visibility: Visibility },
): boolean {
  if (note.visibility === "PRIVATE") {
    return note.authorId === actor.id;
  }
  return true;
}

export function visibleNotesWhere(
  actor: Actor,
  search?: string,
): Prisma.NoteWhereInput {
  return {
    OR: [
      { visibility: "PRIVATE", authorId: actor.id },
      { visibility: "TEAM" },
    ],
    ...(search?.trim()
      ? { body: { contains: search.trim(), mode: "insensitive" } }
      : {}),
  };
}

export async function listNotes(actor: Actor, search?: string) {
  return db.note.findMany({
    where: visibleNotesWhere(actor, search),
    orderBy: [{ pinned: "desc" }, { createdAt: "desc" }],
  });
}

export async function createNote(
  actor: Actor,
  rawInput: z.input<typeof createNoteSchema>,
) {
  const input = createNoteSchema.parse(rawInput);

  return db.note.create({
    data: {
      authorId: actor.id,
      clientId: input.clientId ?? null,
      taskId: input.taskId ?? null,
      meetingId: input.meetingId ?? null,
      body: input.body,
      visibility: input.visibility,
      pinned: input.pinned,
    },
  });
}

export async function togglePinNote(actor: Actor, noteId: string, pinned: boolean) {
  const note = await db.note.findFirstOrThrow({
    where: { id: noteId, ...visibleNotesWhere(actor) },
    select: { id: true },
  });

  return db.note.update({
    where: { id: note.id },
    data: { pinned },
  });
}
