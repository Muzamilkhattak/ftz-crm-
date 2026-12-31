"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  calculateLeaveDays,
  canApplyForLeave,
  canApproveLeaves,
  formatDaysLabel,
  getLeaveTypeMeta,
  type LeaveTypeValue,
} from "@/lib/leaves";
import { db } from "@/server/db";
import { assertAllowed, type Role } from "@/server/permissions";
import { requireUser } from "@/server/require-user";

const LEAVE_TYPE_ENUM = z.enum([
  "SICK",
  "CASUAL",
  "ANNUAL",
  "HALF_DAY",
  "UNPAID",
  "EMERGENCY",
  "OTHER",
]);

const applyLeaveSchema = z.object({
  type: LEAVE_TYPE_ENUM,
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Valid start date required"),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Valid end date required"),
  reason: z
    .string()
    .trim()
    .min(3, "Please provide a short reason (at least 3 characters)")
    .max(1000, "Reason is too long"),
});

function revalidateLeavePaths() {
  revalidatePath("/leaves");
  revalidatePath("/attendance");
  revalidatePath("/dashboard");
}

export async function applyLeaveAction(input: {
  type: LeaveTypeValue;
  startDate: string;
  endDate: string;
  reason: string;
}): Promise<{ success?: boolean; error?: string }> {
  try {
    const { user } = await requireUser();
    assertAllowed(
      canApplyForLeave(user.role),
      "CEO cannot apply for leave; CEO only reviews and approves/rejects leave requests.",
    );
    const parsed = applyLeaveSchema.safeParse({
      type: input.type,
      startDate: input.startDate,
      endDate: input.type === "HALF_DAY" ? input.startDate : input.endDate,
      reason: input.reason,
    });

    if (!parsed.success) {
      return {
        error: parsed.error.issues[0]?.message ?? "Invalid leave request",
      };
    }

    const daysCount = calculateLeaveDays(
      parsed.data.startDate,
      parsed.data.endDate,
      parsed.data.type,
    );
    const startDt = new Date(`${parsed.data.startDate}T00:00:00.000Z`);
    const endDt = new Date(`${parsed.data.endDate}T00:00:00.000Z`);

    // Prevent overlapping PENDING or APPROVED requests for the same employee
    const overlap = await db.leaveRequest.findFirst({
      where: {
        userId: user.id,
        status: { in: ["PENDING", "APPROVED"] },
        startDate: { lte: endDt },
        endDate: { gte: startDt },
      },
      select: { id: true, startDate: true, endDate: true, status: true },
    });

    if (overlap) {
      return {
        error: `You already have a ${overlap.status.toLowerCase()} leave overlapping ${overlap.startDate.toISOString().slice(0, 10)} to ${overlap.endDate.toISOString().slice(0, 10)}.`,
      };
    }

    const approvers = await db.user.findMany({
      where: {
        banned: false,
        role: { in: ["ceo", "manager"] },
        id: { not: user.id },
      },
      select: { id: true },
    });

    const typeLabel = getLeaveTypeMeta(parsed.data.type).label;

    await db.$transaction(async (tx) => {
      const created = await tx.leaveRequest.create({
        data: {
          userId: user.id,
          type: parsed.data.type,
          startDate: startDt,
          endDate: endDt,
          daysCount,
          reason: parsed.data.reason,
          status: "PENDING",
        },
        select: { id: true },
      });

      await tx.auditLog.create({
        data: {
          actorId: user.id,
          action: "LEAVE_REQUESTED",
          entity: "leave_request",
          entityId: created.id,
          metadata: {
            type: parsed.data.type,
            startDate: parsed.data.startDate,
            endDate: parsed.data.endDate,
            daysCount,
          },
        },
      });

      for (const approver of approvers) {
        await tx.notification.create({
          data: {
            userId: approver.id,
            type: "LEAVE_REQUESTED",
            title: `${user.name} applied for ${typeLabel} (${formatDaysLabel(daysCount)}, ${parsed.data.startDate})`,
            link: "/leaves",
            dedupeKey: `leave_req_${created.id}_${approver.id}`,
          },
        });
      }
    });

    revalidateLeavePaths();
    return { success: true };
  } catch (err) {
    return {
      error:
        err instanceof Error ? err.message : "Could not submit leave request",
    };
  }
}

export async function decideLeaveAction(input: {
  leaveId: string;
  decision: "APPROVED" | "REJECTED";
  note?: string;
}): Promise<{ success?: boolean; error?: string }> {
  try {
    const { user } = await requireUser();
    const role = user.role as Role;
    assertAllowed(
      canApproveLeaves(role),
      "Only CEO or Manager can approve or reject leave requests",
    );

    const decision = input.decision;
    if (decision !== "APPROVED" && decision !== "REJECTED") {
      return { error: "Invalid decision" };
    }

    const note = (input.note ?? "").trim().slice(0, 500) || null;
    if (!input.leaveId) return { error: "Missing leave request ID" };

    const existing = await db.leaveRequest.findUnique({
      where: { id: input.leaveId },
      select: {
        id: true,
        userId: true,
        status: true,
        type: true,
        startDate: true,
        daysCount: true,
      },
    });
    if (!existing) return { error: "Leave request not found" };

    // Never allow self-approval (CEO/Manager cannot approve own leave)
    if (existing.userId === user.id) {
      return { error: "You cannot approve or reject your own leave request." };
    }

    if (existing.status !== "PENDING") {
      return { error: `This leave request is already ${existing.status.toLowerCase()}.` };
    }

    await db.$transaction(async (tx) => {
      const updated = await tx.leaveRequest.updateMany({
        where: { id: existing.id, status: "PENDING" },
        data: {
          status: decision,
          decidedById: user.id,
          decidedAt: new Date(),
          rejectionReason: note,
        },
      });
      if (updated.count !== 1) {
        throw new Error("Leave request was already updated.");
      }

      await tx.auditLog.create({
        data: {
          actorId: user.id,
          action: decision === "APPROVED" ? "LEAVE_APPROVED" : "LEAVE_REJECTED",
          entity: "leave_request",
          entityId: existing.id,
          metadata: { note },
        },
      });

      const typeLabel = getLeaveTypeMeta(existing.type).label;
      const dateStr = existing.startDate.toISOString().slice(0, 10);
      await tx.notification.create({
        data: {
          userId: existing.userId,
          type: decision === "APPROVED" ? "LEAVE_APPROVED" : "LEAVE_REJECTED",
          title: `${user.name} ${decision === "APPROVED" ? "approved" : "rejected"} your ${typeLabel} (${dateStr})${note ? `: ${note}` : ""}`,
          link: "/leaves",
          dedupeKey: `leave_decided_${existing.id}_${decision}`,
        },
      });
    });

    revalidateLeavePaths();
    return { success: true };
  } catch (err) {
    return {
      error:
        err instanceof Error ? err.message : "Could not update leave request",
    };
  }
}

export async function cancelOwnLeaveAction(
  leaveId: string,
): Promise<{ success?: boolean; error?: string }> {
  try {
    const { user } = await requireUser();
    if (!leaveId) return { error: "Missing leave request ID" };

    const deleted = await db.leaveRequest.deleteMany({
      where: {
        id: leaveId,
        userId: user.id,
        status: "PENDING",
      },
    });
    if (deleted.count !== 1) {
      return {
        error: "Only your own pending leave requests can be withdrawn.",
      };
    }

    await db.auditLog.create({
      data: {
        actorId: user.id,
        action: "LEAVE_WITHDRAWN",
        entity: "leave_request",
        entityId: leaveId,
      },
    });

    revalidateLeavePaths();
    return { success: true };
  } catch (err) {
    return {
      error:
        err instanceof Error ? err.message : "Could not withdraw leave request",
    };
  }
}
