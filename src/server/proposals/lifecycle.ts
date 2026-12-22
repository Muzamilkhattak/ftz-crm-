import { db } from "../db";
import { queueEmail } from "../notifications/email";
import { assertAllowed, canEditClients, type Actor } from "../permissions";

export async function sendProposal(
  actor: Actor,
  proposalId: string,
  recipientEmail: string,
) {
  assertAllowed(
    canEditClients(actor),
    "Only CEO or Manager can send proposals",
  );

  const proposal = await db.$transaction(async (tx) => {
    const updated = await tx.proposal.updateMany({
      where: { id: proposalId, status: "DRAFT" },
      data: { status: "SENT", sentAt: new Date() },
    });

    if (updated.count !== 1) {
      throw new Error("Only DRAFT proposals can be sent");
    }

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "PROPOSAL_SENT",
        entity: "proposal",
        entityId: proposalId,
      },
    });

    return tx.proposal.findUniqueOrThrow({
      where: { id: proposalId },
      select: { id: true, title: true, number: true },
    });
  });

  await queueEmail("notification", recipientEmail, {
    subject: `Proposal #${proposal.number}: ${proposal.title}`,
    text: `Please review your proposal: ${proposal.title}.`,
  });

  return proposal;
}

export async function acceptProposal(actor: Actor, proposalId: string) {
  assertAllowed(
    canEditClients(actor),
    "Only CEO or Manager can accept proposals",
  );

  return db.$transaction(async (tx) => {
    // Guarded updateMany ensures acceptance transitions SENT -> ACCEPTED only once.
    const guard = await tx.proposal.updateMany({
      where: { id: proposalId, status: "SENT" },
      data: { status: "ACCEPTED", decidedAt: new Date() },
    });

    if (guard.count !== 1) {
      throw new Error("Proposal is already decided or not in SENT status");
    }

    const proposal = await tx.proposal.findUniqueOrThrow({
      where: { id: proposalId },
      include: {
        items: {
          include: {
            serviceItem: {
              include: {
                template: {
                  include: { steps: { orderBy: { position: "asc" } } },
                },
              },
            },
          },
        },
      },
    });

    await tx.client.update({
      where: { id: proposal.clientId },
      data: { status: "ACTIVE" },
    });

    let createdTasksCount = 0;
    for (const item of proposal.items) {
      const steps = item.serviceItem?.template?.steps ?? [];
      for (const step of steps) {
        await tx.task.create({
          data: {
            clientId: proposal.clientId,
            title: step.title,
            type: step.type,
            status: "DRAFT",
            createdById: actor.id,
          },
        });
        createdTasksCount += 1;
      }
    }

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "PROPOSAL_ACCEPTED",
        entity: "proposal",
        entityId: proposalId,
      },
    });

    return { proposalId, createdTasksCount };
  });
}

export async function rejectProposal(actor: Actor, proposalId: string) {
  assertAllowed(
    canEditClients(actor),
    "Only CEO or Manager can reject proposals",
  );

  return db.$transaction(async (tx) => {
    const guard = await tx.proposal.updateMany({
      where: { id: proposalId, status: "SENT" },
      data: { status: "REJECTED", decidedAt: new Date() },
    });

    if (guard.count !== 1) {
      throw new Error("Proposal is already decided or not in SENT status");
    }

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "PROPOSAL_REJECTED",
        entity: "proposal",
        entityId: proposalId,
      },
    });
  });
}
