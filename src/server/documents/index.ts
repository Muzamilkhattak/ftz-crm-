import { db } from "../db";
import { ForbiddenError, type Actor } from "../permissions";
import { createSignedDownloadUrl, createSignedUploadUrl } from "./r2";

export async function canAccessDocument(
  actor: Actor,
  doc: {
    visibility: "PRIVATE" | "TEAM" | "MANAGEMENT";
    task?: { assigneeId: string | null; createdById: string; assignee?: { teamId: string | null } | null } | null;
    client?: {
      tasks: { assigneeId: string | null; createdById: string; assignee?: { teamId: string | null } | null }[];
    } | null;
  },
): Promise<boolean> {
  if (actor.role === "ceo" || actor.role === "manager") {
    return true;
  }

  if (doc.visibility === "MANAGEMENT") {
    return false;
  }

  const tasks = doc.task ? [doc.task] : (doc.client?.tasks ?? []);

  if (actor.role === "team_lead") {
    const led = new Set(actor.ledTeamIds ?? []);
    return tasks.some(
      (t) =>
        t.createdById === actor.id ||
        t.assigneeId === actor.id ||
        (t.assignee?.teamId ? led.has(t.assignee.teamId) : false),
    );
  }

  return tasks.some(
    (t) => t.assigneeId === actor.id || t.createdById === actor.id,
  );
}

export async function requestDocumentUpload(
  actor: Actor,
  input: { mimeType: string; sizeBytes: number },
) {
  // Permission check: any authenticated actor can request an upload URL;
  // type & 50 MB size limit are enforced server-side.
  if (!actor.id) {
    throw new ForbiddenError();
  }
  return createSignedUploadUrl(input.mimeType, input.sizeBytes);
}

export async function getDocumentDownloadUrl(
  actor: Actor,
  documentId: string,
): Promise<string> {
  const doc = await db.document.findFirst({
    where: { id: documentId, deletedAt: null },
    select: {
      visibility: true,
      task: {
        select: {
          assigneeId: true,
          createdById: true,
          assignee: { select: { teamId: true } },
        },
      },
      client: {
        select: {
          tasks: {
            select: {
              assigneeId: true,
              createdById: true,
              assignee: { select: { teamId: true } },
            },
          },
        },
      },
      versions: {
        orderBy: { versionNo: "desc" },
        take: 1,
        select: { storageKey: true },
      },
    },
  });

  if (!doc || doc.versions.length === 0) {
    throw new ForbiddenError("Document not found");
  }

  const allowed = await canAccessDocument(actor, doc);
  if (!allowed) {
    throw new ForbiddenError("Not allowed to download this document");
  }

  return createSignedDownloadUrl(doc.versions[0].storageKey);
}
