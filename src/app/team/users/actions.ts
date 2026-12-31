"use server";

import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/server/db";
import { assertAllowed, canManageUsers, type Role } from "@/server/permissions";
import { requireUser } from "@/server/require-user";

const createUserSchema = z.object({
  name: z.string().trim().min(1, "Name is required"),
  email: z.string().trim().email("Valid email is required"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  role: z.enum(["ceo", "manager", "team_lead", "member"]).default("member"),
  jobTitle: z.string().trim().optional(),
  teamId: z.string().trim().optional(),
});

const updateUserSchema = z.object({
  userId: z.string().min(1),
  name: z.string().trim().min(1),
  role: z.enum(["ceo", "manager", "team_lead", "member"]),
  jobTitle: z.string().trim().optional(),
  teamId: z.string().optional(),
  newPassword: z.string().optional(),
});

function revalidateTeamPaths() {
  revalidatePath("/team/users");
  revalidatePath("/settings/profile");
  revalidatePath("/dashboard");
  revalidatePath("/messages");
}

export async function createTeamUser(formData: FormData) {
  const { user } = await requireUser();
  assertAllowed(
    canManageUsers({ id: user.id, role: user.role as Role }),
    "Only CEO can create users",
  );

  const parsed = createUserSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
    role: formData.get("role") || "member",
    jobTitle: formData.get("jobTitle") || undefined,
    teamId: formData.get("teamId") || undefined,
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid user details");
  }

  const email = parsed.data.email.toLowerCase();
  const existing = await db.user.findUnique({ where: { email } });
  if (existing) {
    throw new Error("A user with this email already exists");
  }

  const hashedPassword = await bcrypt.hash(parsed.data.password, 10);

  const created = await db.user.create({
    data: {
      name: parsed.data.name,
      email,
      password: hashedPassword,
      role: parsed.data.role,
      jobTitle: parsed.data.jobTitle || null,
      teamId: parsed.data.teamId || null,
      banned: false,
    },
    select: { id: true, name: true, email: true },
  });

  await db.auditLog.create({
    data: {
      actorId: user.id,
      action: "USER_CREATED",
      entity: "user",
      entityId: created.id,
      metadata: { name: created.name, email: created.email, role: parsed.data.role },
    },
  });

  revalidateTeamPaths();
}

export async function createTeamUserWithResult(formData: FormData): Promise<{
  success?: boolean;
  error?: string;
}> {
  try {
    await createTeamUser(formData);
    return { success: true };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Failed to create user",
    };
  }
}

export async function updateTeamUser(formData: FormData) {
  const { user } = await requireUser();
  assertAllowed(
    canManageUsers({ id: user.id, role: user.role as Role }),
    "Only CEO can edit users",
  );

  const parsed = updateUserSchema.parse({
    userId: formData.get("userId"),
    name: formData.get("name"),
    role: formData.get("role"),
    jobTitle: formData.get("jobTitle") || undefined,
    teamId: formData.get("teamId") || undefined,
    newPassword: formData.get("newPassword") || undefined,
  });

  let passwordHash: string | undefined;
  if (parsed.newPassword && parsed.newPassword.trim().length > 0) {
    if (parsed.newPassword.trim().length < 8) {
      throw new Error("New password must be at least 8 characters");
    }
    passwordHash = await bcrypt.hash(parsed.newPassword.trim(), 10);
  }

  await db.user.update({
    where: { id: parsed.userId },
    data: {
      name: parsed.name,
      role: parsed.role,
      jobTitle: parsed.jobTitle || null,
      teamId: parsed.teamId || null,
      ...(passwordHash ? { password: passwordHash } : {}),
    },
  });

  revalidateTeamPaths();
}

export async function updateTeamUserWithResult(formData: FormData): Promise<{
  success?: boolean;
  error?: string;
}> {
  try {
    await updateTeamUser(formData);
    return { success: true };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Failed to update user",
    };
  }
}

export async function toggleTeamUserBan(formData: FormData) {
  const { user } = await requireUser();
  assertAllowed(
    canManageUsers({ id: user.id, role: user.role as Role }),
    "Only CEO can disable/enable users",
  );

  const userId = String(formData.get("userId") ?? "");
  const currentlyBanned = formData.get("banned") === "true";

  if (!userId || userId === user.id) {
    return;
  }

  await db.user.update({
    where: { id: userId },
    data: {
      banned: !currentlyBanned,
      banReason: currentlyBanned ? null : "Disabled by CEO",
      banExpires: currentlyBanned
        ? null
        : new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
    },
  });

  revalidateTeamPaths();
}

export async function resetUserPassword(userId: string) {
  const { user } = await requireUser();
  assertAllowed(
    canManageUsers({ id: user.id, role: user.role as Role }),
    "Only CEO can reset passwords",
  );

  if (!userId || userId === user.id) {
    return { error: "Cannot reset own password" };
  }

  try {
    const target = await db.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, email: true },
    });
    if (!target) {
      return { error: "User not found" };
    }

    const tempPassword = `Ftz${randomBytes(5).toString("hex")}!`;
    const hashedPassword = await bcrypt.hash(tempPassword, 10);

    await db.user.update({
      where: { id: userId },
      data: { password: hashedPassword },
    });

    revalidateTeamPaths();
    return {
      success: true,
      tempPassword,
      userName: target.name,
      userEmail: target.email,
      message: `Temporary password set for ${target.name}. Copy it now — it is shown only once.`,
    };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Failed to reset password",
    };
  }
}

export async function deleteUser(userId: string) {
  const { user } = await requireUser();
  assertAllowed(
    canManageUsers({ id: user.id, role: user.role as Role }),
    "Only CEO can delete users",
  );

  if (!userId || userId === user.id) {
    return { error: "Cannot delete own account" };
  }

  try {
    const target = await db.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, email: true },
    });
    if (!target) {
      return { error: "User not found" };
    }

    await db.$transaction(async (tx) => {
      // Unlink nullable team lead & extension decider references
      await tx.team.updateMany({ where: { leadId: userId }, data: { leadId: null } });
      await tx.extensionRequest.updateMany({
        where: { decidedById: userId },
        data: { decidedById: null },
      });

      // Handle tasks safely honoring BOTH:
      // - task_active_needs_owner (active tasks must have assigneeId, reviewerId, dueAt)
      // - task_no_self_review (assigneeId <> reviewerId)
      const fallbackUser = await tx.user.findFirst({
        where: { id: { notIn: [userId, user.id] }, banned: false },
        select: { id: true },
      });

      // 1) For DRAFT/CANCELLED tasks, safely clear assigneeId/reviewerId
      await tx.task.updateMany({
        where: { assigneeId: userId, status: { in: ["DRAFT", "CANCELLED"] } },
        data: { assigneeId: null },
      });
      await tx.task.updateMany({
        where: { reviewerId: userId, status: { in: ["DRAFT", "CANCELLED"] } },
        data: { reviewerId: null },
      });

      // 2) For active tasks assigned to deleted user: reassign to CEO
      //    (avoiding self-review if CEO was already reviewer)
      const activeAssigned = await tx.task.findMany({
        where: { assigneeId: userId, status: { notIn: ["DRAFT", "CANCELLED"] } },
        select: { id: true, reviewerId: true },
      });
      for (const t of activeAssigned) {
        if (t.reviewerId === user.id) {
          if (fallbackUser) {
            await tx.task.update({
              where: { id: t.id },
              data: { assigneeId: user.id, reviewerId: fallbackUser.id },
            });
          } else {
            await tx.task.update({
              where: { id: t.id },
              data: { status: "DRAFT", assigneeId: null, reviewerId: null },
            });
          }
        } else {
          await tx.task.update({
            where: { id: t.id },
            data: { assigneeId: user.id },
          });
        }
      }

      // 3) For active tasks reviewed by deleted user: reassign reviewer to CEO
      //    (avoiding self-review if CEO was already assignee)
      const activeReviewed = await tx.task.findMany({
        where: { reviewerId: userId, status: { notIn: ["DRAFT", "CANCELLED"] } },
        select: { id: true, assigneeId: true },
      });
      for (const t of activeReviewed) {
        if (t.assigneeId === user.id) {
          if (fallbackUser) {
            await tx.task.update({
              where: { id: t.id },
              data: { reviewerId: fallbackUser.id },
            });
          } else {
            await tx.task.update({
              where: { id: t.id },
              data: { status: "DRAFT", assigneeId: null, reviewerId: null },
            });
          }
        } else {
          await tx.task.update({
            where: { id: t.id },
            data: { reviewerId: user.id },
          });
        }
      }

      // Reassign required ownership to the CEO so business data is preserved
      await tx.client.updateMany({ where: { ownerId: userId }, data: { ownerId: user.id } });
      await tx.task.updateMany({ where: { createdById: userId }, data: { createdById: user.id } });
      await tx.project.updateMany({ where: { createdById: userId }, data: { createdById: user.id } });
      await tx.meeting.updateMany({ where: { createdById: userId }, data: { createdById: user.id } });
      await tx.note.updateMany({ where: { authorId: userId }, data: { authorId: user.id } });
      await tx.taskComment.updateMany({ where: { authorId: userId }, data: { authorId: user.id } });
      await tx.taskMiss.updateMany({ where: { assigneeId: userId }, data: { assigneeId: user.id } });
      await tx.extensionRequest.updateMany({
        where: { requestedById: userId },
        data: { requestedById: user.id },
      });
      await tx.recurringRule.updateMany({
        where: { assigneeId: userId },
        data: { assigneeId: user.id },
      });
      await tx.recurringRule.updateMany({
        where: { reviewerId: userId },
        data: { reviewerId: user.id },
      });
      await tx.documentVersion.updateMany({
        where: { uploadedById: userId },
        data: { uploadedById: user.id },
      });
      await tx.proposal.updateMany({
        where: { createdById: userId },
        data: { createdById: user.id },
      });
      await tx.invoice.updateMany({
        where: { createdById: userId },
        data: { createdById: user.id },
      });

      // Remove personal/join rows explicitly
      await tx.meetingAttendee.deleteMany({ where: { userId } });
      await tx.projectMember.deleteMany({ where: { userId } });
      await tx.session.deleteMany({ where: { userId } });
      await tx.notification.deleteMany({ where: { userId } });
      await tx.attendance.deleteMany({ where: { userId } });
      await tx.timeEntry.deleteMany({ where: { userId } });
      await tx.directMessage.deleteMany({
        where: { OR: [{ senderId: userId }, { recipientId: userId }] },
      });

      // Disable append-only triggers only for unlinking actorId -> NULL,
      // then immediately re-enable (all inside this single atomic transaction).
      await tx.$executeRawUnsafe(
        `ALTER TABLE "task_event" DISABLE TRIGGER USER`,
      );
      await tx.$executeRawUnsafe(
        `ALTER TABLE "audit_log" DISABLE TRIGGER USER`,
      );
      await tx.taskEvent.updateMany({
        where: { actorId: userId },
        data: { actorId: null },
      });
      await tx.auditLog.updateMany({
        where: { actorId: userId },
        data: { actorId: null },
      });
      await tx.$executeRawUnsafe(
        `ALTER TABLE "task_event" ENABLE TRIGGER USER`,
      );
      await tx.$executeRawUnsafe(
        `ALTER TABLE "audit_log" ENABLE TRIGGER USER`,
      );

      // Permanently delete the user record
      await tx.user.delete({ where: { id: userId } });

      await tx.auditLog.create({
        data: {
          actorId: user.id,
          action: "USER_PERMANENTLY_DELETED",
          entity: "user",
          entityId: userId,
          metadata: { deletedName: target.name, deletedEmail: target.email },
        },
      });
    });

    revalidateTeamPaths();
    return { success: true };
  } catch (err) {
    console.error("Permanent delete user error:", err);
    return {
      error:
        err instanceof Error
          ? `Delete failed: ${err.message}`
          : "Failed to permanently delete user",
    };
  }
}

export async function viewUserPassword(userId: string) {
  const { user } = await requireUser();
  assertAllowed(
    canManageUsers({ id: user.id, role: user.role as Role }),
    "Only CEO can view passwords",
  );

  const userData = await db.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, name: true },
  });

  if (!userData) {
    return { error: "User not found", password: null };
  }

  return {
    success: true,
    message:
      "Passwords are encrypted and cannot be retrieved. Use password reset instead.",
    password: null,
  };
}

export async function getUserPasswordForEdit(userId: string) {
  const { user } = await requireUser();
  assertAllowed(
    canManageUsers({ id: user.id, role: user.role as Role }),
    "Only CEO can view user details",
  );

  const userData = await db.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      jobTitle: true,
      teamId: true,
      banned: true,
      createdAt: true,
    },
  });

  if (!userData) {
    return { error: "User not found" };
  }

  return {
    success: true,
    user: userData,
    password: null,
  };
}
