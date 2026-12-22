"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/server/db";
import { assertAllowed, type Role } from "@/server/permissions";
import { requireUser } from "@/server/require-user";

export async function createProjectAction(formData: FormData) {
  const { user } = await requireUser();
  const role = user.role as Role;

  assertAllowed(
    role === "ceo" || role === "manager" || role === "team_lead",
    "Only CEO, Manager, or Team Lead can create projects",
  );

  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim() || null;
  const clientId = String(formData.get("clientId") ?? "").trim() || null;
  const status = String(formData.get("status") ?? "ACTIVE").trim() || "ACTIVE";
  const memberIds = Array.from(
    new Set(
      formData
        .getAll("memberIds")
        .map((v) => String(v).trim())
        .filter(Boolean),
    ),
  );

  if (!name) return;

  await db.$transaction(async (tx) => {
    const project = await tx.project.create({
      data: {
        name,
        description,
        status,
        clientId,
        createdById: user.id,
        members: {
          create: memberIds.map((userId) => ({ userId })),
        },
      },
    });

    if (memberIds.length > 0) {
      await tx.notification.createMany({
        data: memberIds
          .filter((id) => id !== user.id)
          .map((userId) => ({
            userId,
            type: "PROJECT_ADDED",
            title: `${user.name} added you to project: ${project.name}`,
            link: "/projects",
          })),
      });
    }
  });

  revalidatePath("/projects");
}

export async function addProjectMemberAction(formData: FormData) {
  const { user } = await requireUser();
  const role = user.role as Role;
  assertAllowed(
    role === "ceo" || role === "manager" || role === "team_lead",
    "Only CEO, Manager, or Team Lead can add project members",
  );

  const projectId = String(formData.get("projectId") ?? "").trim();
  const userId = String(formData.get("userId") ?? "").trim();
  if (!projectId || !userId) return;

  await db.projectMember.upsert({
    where: { projectId_userId: { projectId, userId } },
    update: {},
    create: { projectId, userId },
  });

  revalidatePath("/projects");
}

export async function removeProjectMemberAction(formData: FormData) {
  const { user } = await requireUser();
  const role = user.role as Role;
  assertAllowed(
    role === "ceo" || role === "manager" || role === "team_lead",
    "Only CEO, Manager, or Team Lead can remove project members",
  );

  const projectId = String(formData.get("projectId") ?? "").trim();
  const userId = String(formData.get("userId") ?? "").trim();
  if (!projectId || !userId) return;

  await db.projectMember.deleteMany({
    where: { projectId, userId },
  });

  revalidatePath("/projects");
}
