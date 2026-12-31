"use server";

import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  createClient,
  createContact,
  deleteContact,
  getClientById,
  updateClient,
} from "@/server/clients";
import { db } from "@/server/db";
import { CLIENT_FOLDERS, type ClientFolder } from "@/server/documents/folders";
import {
  MAX_UPLOAD_BYTES,
  sanitizeUploadExtension,
  validateUploadMeta,
} from "@/server/documents/r2";
import { assertAllowed, canEditClients, type Role } from "@/server/permissions";
import { requireUser } from "@/server/require-user";

const ALLOWED_IMAGE_EXT = new Set([".png", ".jpg", ".jpeg", ".webp"]);

async function saveLogoFile(logoFile: FormDataEntryValue | null): Promise<string> {
  if (!(logoFile instanceof File) || logoFile.size === 0) return "";
  if (logoFile.size > MAX_UPLOAD_BYTES) {
    throw new Error("Logo file size exceeds 50 MB limit");
  }
  const ext = path.extname(logoFile.name).toLowerCase() || ".png";
  if (!ALLOWED_IMAGE_EXT.has(ext)) {
    throw new Error("Logo must be PNG, JPG, or WEBP");
  }
  const fileName = `${randomUUID()}${ext}`;
  const uploadDir = path.join(process.cwd(), "public", "uploads", "clients");
  await mkdir(uploadDir, { recursive: true });
  const buffer = Buffer.from(await logoFile.arrayBuffer());
  await writeFile(path.join(uploadDir, fileName), buffer);
  return `/uploads/clients/${fileName}`;
}

export async function addClientAction(formData: FormData) {
  const { user } = await requireUser();
  const role = user.role as Role;

  const company = String(formData.get("company") ?? "").trim();
  const status = String(formData.get("status") ?? "LEAD") as
    | "LEAD"
    | "ACTIVE"
    | "PAUSED"
    | "CLOSED";
  const industry = String(formData.get("industry") ?? "").trim() || null;
  const packageName = String(formData.get("packageName") ?? "").trim() || null;
  const startDate = String(formData.get("startDate") ?? "").trim() || null;
  const retainerRaw = String(formData.get("retainerAmount") ?? "").trim();
  const services = formData
    .getAll("services")
    .map((v) => String(v).trim())
    .filter(Boolean);

  const contactName = String(formData.get("contactName") ?? "").trim();
  const contactEmail = String(formData.get("contactEmail") ?? "").trim() || null;
  const contactPhone = String(formData.get("contactPhone") ?? "").trim() || null;

  const logoPath = await saveLogoFile(formData.get("logoFile"));

  const client = await createClient(
    { id: user.id, role },
    {
      company,
      status,
      services,
      industry,
      packageName,
      startDate,
      retainerAmount: retainerRaw ? retainerRaw : null,
      currency: "PKR",
    },
  );

  if (contactName) {
    await createContact(
      { id: user.id, role },
      client.id,
      { name: contactName, email: contactEmail, phone: contactPhone },
    );
  }

  if (logoPath) {
    await db.document.create({
      data: {
        clientId: client.id,
        name: "Client Logo",
        folder: "assets",
        externalUrl: logoPath,
        visibility: "TEAM",
      },
    });
  }

  revalidatePath("/clients");
}

export async function editClientAction(formData: FormData) {
  const { user } = await requireUser();
  const role = user.role as Role;
  const clientId = String(formData.get("clientId") ?? "");

  const company = String(formData.get("company") ?? "").trim();
  const status = String(formData.get("status") ?? "LEAD") as
    | "LEAD"
    | "ACTIVE"
    | "PAUSED"
    | "CLOSED";
  const industry = String(formData.get("industry") ?? "").trim() || null;
  const packageName = String(formData.get("packageName") ?? "").trim() || null;
  const startDate = String(formData.get("startDate") ?? "").trim() || null;
  const retainerRaw = String(formData.get("retainerAmount") ?? "").trim();
  const services = formData
    .getAll("services")
    .map((v) => String(v).trim())
    .filter(Boolean);

  await updateClient({ id: user.id, role }, clientId, {
    company,
    status,
    services,
    industry,
    packageName,
    startDate,
    retainerAmount: retainerRaw ? retainerRaw : null,
  });

  const logoPath = await saveLogoFile(formData.get("logoFile"));
  if (logoPath) {
    await db.document.updateMany({
      where: {
        clientId,
        folder: { in: ["assets", "Brand Assets"] },
        name: "Client Logo",
      },
      data: { deletedAt: new Date() },
    });
    await db.document.create({
      data: {
        clientId,
        name: "Client Logo",
        folder: "assets",
        externalUrl: logoPath,
        visibility: "TEAM",
      },
    });
  }

  revalidatePath("/clients");
  revalidatePath(`/clients/${clientId}`);
}

export async function deleteClientAction(formData: FormData) {
  const { user } = await requireUser();
  const role = user.role as Role;
  assertAllowed(
    canEditClients({ id: user.id, role }),
    "Only CEO or Manager can delete clients",
  );
  const clientId = String(formData.get("clientId") ?? "");
  if (!clientId) return;

  await db.$transaction(async (tx) => {
    await tx.client.update({
      where: { id: clientId },
      data: { deletedAt: new Date() },
    });
    await tx.auditLog.create({
      data: {
        actorId: user.id,
        action: "CLIENT_DELETED",
        entity: "client",
        entityId: clientId,
      },
    });
  });

  revalidatePath("/clients");
}

export async function deleteClientAndRedirectAction(formData: FormData) {
  await deleteClientAction(formData);
  redirect("/clients");
}

export async function addClientContactAction(formData: FormData) {
  const { user } = await requireUser();
  const role = user.role as Role;
  const clientId = String(formData.get("clientId") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim() || null;
  const phone = String(formData.get("phone") ?? "").trim() || null;
  if (!clientId || !name) return;

  await createContact({ id: user.id, role }, clientId, { name, email, phone });
  revalidatePath(`/clients/${clientId}`);
  revalidatePath("/clients");
}

export async function deleteClientContactAction(formData: FormData) {
  const { user } = await requireUser();
  const role = user.role as Role;
  const clientId = String(formData.get("clientId") ?? "").trim();
  const contactId = String(formData.get("contactId") ?? "").trim();
  if (!contactId) return;

  await deleteContact({ id: user.id, role }, contactId);
  if (clientId) revalidatePath(`/clients/${clientId}`);
  revalidatePath("/clients");
}

export async function uploadClientFolderFileAction(formData: FormData) {
  const { user } = await requireUser();
  const role = user.role as Role;
  const clientId = String(formData.get("clientId") ?? "").trim();
  const rawFolder = String(formData.get("folder") ?? "docs").trim();
  const folder: ClientFolder = CLIENT_FOLDERS.includes(rawFolder as ClientFolder)
    ? (rawFolder as ClientFolder)
    : "docs";
  const visibility =
    formData.get("visibility") === "MANAGEMENT" &&
    (role === "ceo" || role === "manager")
      ? "MANAGEMENT"
      : "TEAM";
  const file = formData.get("file");

  if (!clientId) throw new Error("Missing client ID");

  // Enforce server-side client visibility
  const ledTeams =
    role === "team_lead"
      ? await db.team.findMany({ where: { leadId: user.id }, select: { id: true } })
      : [];
  const accessibleClient = await getClientById(
    {
      id: user.id,
      role,
      teamId: user.teamId ?? null,
      ledTeamIds: ledTeams.map((t) => t.id),
    },
    clientId,
  );
  assertAllowed(Boolean(accessibleClient), "Not allowed to upload to this client");

  if (!(file instanceof File) || file.size === 0) {
    throw new Error("Please select a file");
  }

  const mimeType = file.type || "application/octet-stream";
  validateUploadMeta(mimeType, file.size);

  const ext = sanitizeUploadExtension(file.name, mimeType);
  const safeKey = `${randomUUID()}${ext}`;
  const uploadDir = path.join(
    process.cwd(),
    "public",
    "uploads",
    "clients",
    clientId,
    folder,
  );
  await mkdir(uploadDir, { recursive: true });
  const buffer = Buffer.from(await file.arrayBuffer());
  await writeFile(path.join(uploadDir, safeKey), buffer);

  const publicUrl = `/uploads/clients/${clientId}/${folder}/${safeKey}`;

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
  });

  revalidatePath(`/clients/${clientId}`);
  revalidatePath("/documents");
}
