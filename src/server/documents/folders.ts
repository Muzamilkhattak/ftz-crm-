import type { Prisma } from "../../generated/prisma/client";
import { db } from "../db";
import type { Actor } from "../permissions";

export const CLIENT_FOLDERS = [
  "docs",
  "media",
  "assets",
  "reports",
  "content",
  "printing",
] as const;

export type ClientFolder = (typeof CLIENT_FOLDERS)[number];

export function visibleDocumentsWhere(
  actor: Actor,
  clientId?: string,
  folder?: string,
): Prisma.DocumentWhereInput {
  const isManagement = actor.role === "ceo" || actor.role === "manager";

  return {
    deletedAt: null,
    ...(clientId ? { clientId } : {}),
    ...(folder ? { folder } : {}),
    ...(isManagement ? {} : { visibility: "TEAM" }),
  };
}

export async function listClientDocuments(
  actor: Actor,
  clientId: string,
  folder?: string,
) {
  return db.document.findMany({
    where: visibleDocumentsWhere(actor, clientId, folder),
    include: {
      versions: {
        orderBy: { versionNo: "desc" },
      },
    },
    orderBy: [{ folder: "asc" }, { name: "asc" }],
  });
}

export async function addDocumentVersion(
  actor: Actor,
  input: {
    documentId: string;
    storageKey: string;
    mimeType: string;
    sizeBytes: number;
  },
) {
  return db.$transaction(async (tx) => {
    const latest = await tx.documentVersion.findFirst({
      where: { documentId: input.documentId },
      orderBy: { versionNo: "desc" },
      select: { versionNo: true },
    });

    const nextVersion = (latest?.versionNo ?? 0) + 1;

    return tx.documentVersion.create({
      data: {
        documentId: input.documentId,
        versionNo: nextVersion,
        storageKey: input.storageKey,
        mimeType: input.mimeType,
        sizeBytes: input.sizeBytes,
        uploadedById: actor.id,
      },
    });
  });
}
