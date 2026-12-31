"use server";

import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { revalidatePath } from "next/cache";
import { db } from "@/server/db";
import {
  MAX_UPLOAD_BYTES,
  sanitizeUploadExtension,
  validateUploadMeta,
} from "@/server/documents/r2";
import { requireUser } from "@/server/require-user";

export async function uploadDocumentAction(formData: FormData) {
  const { user } = await requireUser();
  const file = formData.get("file");
  const clientId = String(formData.get("clientId") ?? "").trim() || null;
  const folder = String(formData.get("folder") ?? "General").trim() || "General";
  const visibility =
    formData.get("visibility") === "MANAGEMENT" &&
    (user.role === "ceo" || user.role === "manager")
      ? "MANAGEMENT"
      : "TEAM";
  const shareWithUserId =
    String(formData.get("shareWithUserId") ?? "").trim() || null;

  if (!(file instanceof File) || file.size === 0) {
    throw new Error("Please choose a file to upload");
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error("File size exceeds 50 MB limit");
  }
  const mimeType = file.type || "application/octet-stream";
  validateUploadMeta(mimeType, file.size);

  const ext = sanitizeUploadExtension(file.name, mimeType);
  const safeKey = `${randomUUID()}${ext}`;
  const uploadDir = path.join(process.cwd(), "public", "uploads", "documents");
  await mkdir(uploadDir, { recursive: true });
  const buffer = Buffer.from(await file.arrayBuffer());
  await writeFile(path.join(uploadDir, safeKey), buffer);

  const publicUrl = `/uploads/documents/${safeKey}`;

  await db.$transaction(async (tx) => {
    const doc = await tx.document.create({
      data: {
        clientId,
        name: file.name,
        folder,
        externalUrl: publicUrl,
        visibility,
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

    if (shareWithUserId) {
      await tx.notification.create({
        data: {
          userId: shareWithUserId,
          type: "DOCUMENT_SHARED",
          title: `${user.name} shared a document with you: ${file.name}`,
          link: `/documents?doc=${doc.id}`,
        },
      });
    }
  });

  revalidatePath("/documents");
}
