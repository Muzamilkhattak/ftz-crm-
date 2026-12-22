"use server";

import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { revalidatePath } from "next/cache";
import { db } from "@/server/db";
import { assertAllowed, canManageUsers, type Role } from "@/server/permissions";
import { requireUser } from "@/server/require-user";

const ALLOWED_EXT = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif"]);
const MAX_AVATAR_BYTES = 5 * 1024 * 1024; // 5 MB

async function saveAvatarFile(userId: string, file: FormDataEntryValue | null) {
  if (!(file instanceof File) || file.size === 0) {
    throw new Error("Please select an image file");
  }
  if (file.size > MAX_AVATAR_BYTES) {
    throw new Error("Profile picture must be 5 MB or smaller");
  }
  const ext = path.extname(file.name).toLowerCase() || ".png";
  if (!ALLOWED_EXT.has(ext)) {
    throw new Error("Profile picture must be PNG, JPG, WEBP, or GIF");
  }

  const fileName = `${userId}-${randomUUID()}${ext}`;
  const uploadDir = path.join(process.cwd(), "public", "uploads", "avatars");
  await mkdir(uploadDir, { recursive: true });
  const buffer = Buffer.from(await file.arrayBuffer());
  await writeFile(path.join(uploadDir, fileName), buffer);

  return `/uploads/avatars/${fileName}`;
}

export async function uploadProfilePictureAction(formData: FormData) {
  const { user } = await requireUser();
  const imagePath = await saveAvatarFile(user.id, formData.get("avatar"));

  await db.user.update({
    where: { id: user.id },
    data: { image: imagePath },
  });

  revalidatePath("/settings/profile");
  revalidatePath("/team/users");
  revalidatePath("/dashboard");
}

export async function uploadMemberAvatarAction(formData: FormData) {
  const { user } = await requireUser();
  assertAllowed(
    canManageUsers({ id: user.id, role: user.role as Role }),
    "Only CEO can update another member's profile picture",
  );
  const targetUserId = String(formData.get("userId") ?? "").trim();
  if (!targetUserId) throw new Error("Missing user ID");

  const imagePath = await saveAvatarFile(targetUserId, formData.get("avatar"));
  await db.user.update({
    where: { id: targetUserId },
    data: { image: imagePath },
  });

  revalidatePath("/team/users");
  revalidatePath("/settings/profile");
}
