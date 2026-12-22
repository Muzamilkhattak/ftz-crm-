"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/server/db";
import { assertAllowed, canReviewTask, type Role } from "@/server/permissions";
import { requireUser } from "@/server/require-user";

export async function approveTaskAction(formData: FormData) {
  const { user } = await requireUser();
  const role = user.role as Role;
  const taskId = String(formData.get("taskId") ?? "");

  const ledTeams =
    role === "team_lead"
      ? await db.team.findMany({
          where: { leadId: user.id },
          select: { id: true },
        })
      : [];

  await db.$transaction(async (tx) => {
    const task = await tx.task.findUniqueOrThrow({
      where: { id: taskId },
      select: {
        id: true,
        version: true,
        status: true,
        assigneeId: true,
        assignee: { select: { teamId: true } },
      },
    });

    assertAllowed(
      canReviewTask(
        { id: user.id, role, ledTeamIds: ledTeams.map((t) => t.id) },
        {
          assigneeId: task.assigneeId,
          assigneeTeamId: task.assignee?.teamId ?? null,
        },
      ),
      "Not allowed to approve this task",
    );

    const updated = await tx.task.updateMany({
      where: { id: task.id, version: task.version, status: "IN_REVIEW" },
      data: {
        status: "APPROVED",
        approvedAt: new Date(),
        version: { increment: 1 },
      },
    });

    if (updated.count !== 1) {
      throw new Error("Task changed before approval");
    }

    await tx.taskEvent.create({
      data: {
        taskId: task.id,
        actorId: user.id,
        action: "APPROVED",
        fromValue: "IN_REVIEW",
        toValue: "APPROVED",
      },
    });
  });

  revalidatePath("/approvals");
  revalidatePath("/tasks");
}
