import { z } from "zod";
import type { ClientStatus, Prisma } from "../../generated/prisma/client";
import { db } from "../db";
import {
  assertAllowed,
  canEditClients,
  canSeeClientFees,
  clientViewScope,
  type Actor,
} from "../permissions";

export const createClientSchema = z.object({
  company: z.string().trim().min(1).max(200),
  status: z.enum(["LEAD", "ACTIVE", "PAUSED", "CLOSED"]).default("LEAD"),
  services: z.array(z.string().trim().min(1)).default([]),
  industry: z.string().trim().max(120).nullable().optional(),
  packageName: z.string().trim().max(120).nullable().optional(),
  startDate: z.string().trim().nullable().optional(),
  ownerId: z.string().min(1).optional(),
  retainerAmount: z.string().regex(/^\d+(\.\d{1,2})?$/).nullable().optional(),
  currency: z.string().trim().min(3).max(3).default("PKR"),
});

export const updateClientSchema = createClientSchema.partial();

export const contactSchema = z.object({
  name: z.string().trim().min(1).max(200),
  email: z.string().email().nullable().optional(),
  phone: z.string().trim().max(50).nullable().optional(),
});

export function clientSelectForActor(actor: Actor) {
  const base = {
    id: true,
    company: true,
    status: true,
    services: true,
    industry: true,
    packageName: true,
    startDate: true,
    ownerId: true,
    currency: true,
    createdAt: true,
    updatedAt: true,
    deletedAt: true,
    contacts: {
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
      },
    },
  } satisfies Prisma.ClientSelect;

  if (canSeeClientFees(actor)) {
    return {
      ...base,
      retainerAmount: true,
    } satisfies Prisma.ClientSelect;
  }

  return base;
}

function clientWhereForActor(actor: Actor): Prisma.ClientWhereInput {
  const scope = clientViewScope(actor);
  if (scope === "all") {
    return { deletedAt: null };
  }
  if (scope === "own_team_tasks") {
    return {
      deletedAt: null,
      tasks: {
        some: {
          assignee: { teamId: { in: actor.ledTeamIds ?? [] } },
        },
      },
    };
  }
  return {
    deletedAt: null,
    tasks: {
      some: {
        OR: [{ assigneeId: actor.id }, { createdById: actor.id }],
      },
    },
  };
}

export async function listClients(actor: Actor) {
  return db.client.findMany({
    where: clientWhereForActor(actor),
    select: clientSelectForActor(actor),
    orderBy: { company: "asc" },
  });
}

export async function getClientById(actor: Actor, id: string) {
  return db.client.findFirst({
    where: {
      id,
      ...clientWhereForActor(actor),
    },
    select: clientSelectForActor(actor),
  });
}

export async function createClient(
  actor: Actor,
  rawInput: z.input<typeof createClientSchema>,
) {
  assertAllowed(canEditClients(actor), "Only CEO or Manager can add clients");
  const input = createClientSchema.parse(rawInput);

  return db.$transaction(async (tx) => {
    const client = await tx.client.create({
      data: {
        company: input.company,
        status: input.status as ClientStatus,
        services: input.services,
        industry: input.industry ?? null,
        packageName: input.packageName ?? null,
        startDate: input.startDate ? new Date(input.startDate) : null,
        ownerId: input.ownerId ?? actor.id,
        retainerAmount: input.retainerAmount ?? null,
        currency: input.currency,
      },
      select: clientSelectForActor(actor),
    });

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "CLIENT_CREATED",
        entity: "client",
        entityId: client.id,
      },
    });

    return client;
  });
}

export async function updateClient(
  actor: Actor,
  id: string,
  rawInput: z.input<typeof updateClientSchema>,
) {
  assertAllowed(canEditClients(actor), "Only CEO or Manager can edit clients");
  const input = updateClientSchema.parse(rawInput);

  return db.$transaction(async (tx) => {
    const client = await tx.client.update({
      where: { id },
      data: {
        ...(input.company !== undefined ? { company: input.company } : {}),
        ...(input.status !== undefined
          ? { status: input.status as ClientStatus }
          : {}),
        ...(input.services !== undefined ? { services: input.services } : {}),
        ...(input.industry !== undefined ? { industry: input.industry } : {}),
        ...(input.packageName !== undefined
          ? { packageName: input.packageName }
          : {}),
        ...(input.startDate !== undefined
          ? { startDate: input.startDate ? new Date(input.startDate) : null }
          : {}),
        ...(input.ownerId !== undefined ? { ownerId: input.ownerId } : {}),
        ...(input.retainerAmount !== undefined
          ? { retainerAmount: input.retainerAmount }
          : {}),
        ...(input.currency !== undefined ? { currency: input.currency } : {}),
      },
      select: clientSelectForActor(actor),
    });

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "CLIENT_UPDATED",
        entity: "client",
        entityId: client.id,
      },
    });

    return client;
  });
}

export async function createContact(
  actor: Actor,
  clientId: string,
  rawInput: z.input<typeof contactSchema>,
) {
  assertAllowed(canEditClients(actor), "Only CEO or Manager can add contacts");
  const input = contactSchema.parse(rawInput);

  return db.contact.create({
    data: {
      clientId,
      name: input.name,
      email: input.email ?? null,
      phone: input.phone ?? null,
    },
  });
}

export async function deleteContact(actor: Actor, contactId: string) {
  assertAllowed(
    canEditClients(actor),
    "Only CEO or Manager can delete contacts",
  );
  return db.contact.delete({ where: { id: contactId } });
}
