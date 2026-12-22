import { z } from "zod";
import { db } from "../db";
import {
  assertAllowed,
  canEditClients,
  proposalPermission,
  type Actor,
} from "../permissions";

export const decimalStringSchema = z
  .string()
  .regex(/^\d+(\.\d{1,2})?$/, "Invalid decimal amount");

export const serviceItemSchema = z.object({
  name: z.string().trim().min(1).max(200),
  unitPrice: decimalStringSchema,
  templateId: z.string().min(1).nullable().optional(),
  active: z.boolean().default(true),
});

export const proposalItemInputSchema = z.object({
  serviceItemId: z.string().min(1).nullable().optional(),
  description: z.string().trim().min(1),
  quantity: decimalStringSchema,
  unitPrice: decimalStringSchema,
});

export const createProposalSchema = z.object({
  clientId: z.string().min(1),
  title: z.string().trim().min(1).max(200),
  currency: z.enum(["PKR", "USD"]).default("PKR"),
  terms: z.string().nullable().optional(),
  validUntil: z.coerce.date().nullable().optional(),
  items: z.array(proposalItemInputSchema).min(1),
  // Ignored on the server:
  total: z.unknown().optional(),
});

// Exact integer-cent (10^-2) arithmetic to avoid floating-point errors.
function toScaledCents(decimalStr: string): bigint {
  const [whole, frac = ""] = decimalStr.split(".");
  return BigInt(whole) * BigInt(100) + BigInt(frac.padEnd(2, "0").slice(0, 2));
}

export function calculateProposalTotal(
  items: { quantity: string; unitPrice: string }[],
): string {
  // quantity (2 decimals) * unitPrice (2 decimals) => 4 decimals
  let sumTenThousandths = BigInt(0);
  for (const item of items) {
    sumTenThousandths +=
      toScaledCents(item.quantity) * toScaledCents(item.unitPrice);
  }
  const roundedCents = (sumTenThousandths + BigInt(50)) / BigInt(100);
  const whole = roundedCents / BigInt(100);
  const frac = (roundedCents % BigInt(100)).toString().padStart(2, "0");
  return `${whole}.${frac}`;
}

export async function createServiceItem(
  actor: Actor,
  rawInput: z.input<typeof serviceItemSchema>,
) {
  assertAllowed(
    canEditClients(actor),
    "Only CEO or Manager can manage service items",
  );
  const input = serviceItemSchema.parse(rawInput);

  return db.serviceItem.create({
    data: {
      name: input.name,
      unitPrice: input.unitPrice,
      templateId: input.templateId ?? null,
      active: input.active,
    },
  });
}

export async function createProposal(
  actor: Actor,
  rawInput: z.input<typeof createProposalSchema>,
) {
  const perm = proposalPermission(actor);
  assertAllowed(perm !== "none", "Members cannot access proposals");
  const input = createProposalSchema.parse(rawInput);

  // Server always recalculates total from line items and ignores client total.
  const serverTotal = calculateProposalTotal(input.items);

  return db.proposal.create({
    data: {
      clientId: input.clientId,
      createdById: actor.id,
      title: input.title,
      status: "DRAFT",
      currency: input.currency,
      total: serverTotal,
      terms: input.terms ?? null,
      validUntil: input.validUntil ?? null,
      items: {
        create: input.items.map((item, idx) => ({
          serviceItemId: item.serviceItemId ?? null,
          description: item.description,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          position: idx,
        })),
      },
    },
    include: { items: { orderBy: { position: "asc" } } },
  });
}

export async function updateDraftProposal(
  actor: Actor,
  proposalId: string,
  rawInput: z.input<typeof createProposalSchema>,
) {
  const perm = proposalPermission(actor);
  assertAllowed(perm !== "none", "Members cannot access proposals");
  const input = createProposalSchema.parse(rawInput);
  const serverTotal = calculateProposalTotal(input.items);

  return db.$transaction(async (tx) => {
    const existing = await tx.proposal.findUniqueOrThrow({
      where: { id: proposalId },
      select: { id: true, status: true, createdById: true },
    });

    if (existing.status !== "DRAFT") {
      throw new Error("A sent proposal cannot be edited; duplicate it instead");
    }
    if (perm === "draft" && existing.createdById !== actor.id) {
      throw new Error("Team Lead can only edit own draft proposals");
    }

    await tx.proposalItem.deleteMany({ where: { proposalId } });

    return tx.proposal.update({
      where: { id: proposalId },
      data: {
        title: input.title,
        currency: input.currency,
        total: serverTotal,
        terms: input.terms ?? null,
        validUntil: input.validUntil ?? null,
        items: {
          create: input.items.map((item, idx) => ({
            serviceItemId: item.serviceItemId ?? null,
            description: item.description,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            position: idx,
          })),
        },
      },
      include: { items: { orderBy: { position: "asc" } } },
    });
  });
}
