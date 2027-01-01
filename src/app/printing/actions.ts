"use server";

import { randomUUID } from "node:crypto";
import { saveUploadedFile } from "@/server/documents/storage";
import { revalidatePath } from "next/cache";
import { db } from "@/server/db";
import {
  sanitizeUploadExtension,
  validateUploadMeta,
} from "@/server/documents/r2";
import { requireUser } from "@/server/require-user";

export async function uploadPrintingAssetAction(formData: FormData) {
  const { user } = await requireUser();
  const file = formData.get("file");
  const clientId = String(formData.get("clientId") ?? "").trim() || null;
  const label = String(formData.get("label") ?? "").trim();

  if (!(file instanceof File) || file.size === 0) {
    throw new Error("Please choose a file to upload");
  }
  const mimeType = file.type || "application/octet-stream";
  validateUploadMeta(mimeType, file.size);

  const ext = sanitizeUploadExtension(file.name, mimeType);
  const safeKey = `${randomUUID()}${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());
  const fileUrl = await saveUploadedFile({
    key: safeKey,
    buffer,
    contentType: mimeType,
    localSubdir: "printing",
  });

  const displayName = label || file.name;

  await db.$transaction(async (tx) => {
    const doc = await tx.document.create({
      data: {
        clientId,
        name: displayName,
        folder: "printing",
        externalUrl: fileUrl,
        visibility: "TEAM",
      },
    });
    await tx.documentVersion.create({
      data: {
        documentId: doc.id,
        versionNo: 1,
        storageKey: safeKey,
        mimeType,
        sizeBytes: file.size,
        uploadedById: user.id,
      },
    });
  });

  revalidatePath("/printing");
  revalidatePath("/documents");
  if (clientId) revalidatePath(`/clients/${clientId}`);
}
