import { revalidatePath } from "next/cache";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { ProposalBuilder } from "@/components/proposals/proposal-builder";
import { db } from "@/server/db";
import { proposalPermission, type Role } from "@/server/permissions";
import { createProposal } from "@/server/proposals";
import { requireUser } from "@/server/require-user";

async function addProposalAction(formData: FormData) {
  "use server";
  const { user } = await requireUser();
  const role = user.role as Role;
  let clientId = String(formData.get("clientId") ?? "").trim();
  const prospectCompany = String(formData.get("prospectCompany") ?? "").trim();
  const title = String(formData.get("title") ?? "").trim();
  const terms = String(formData.get("terms") ?? "").trim() || null;
  const itemsRaw = String(formData.get("itemsJson") ?? "[]");

  const items = JSON.parse(itemsRaw) as {
    description: string;
    quantity: string;
    unitPrice: string;
  }[];

  if (!title || items.length === 0) return;

  if (!clientId) {
    if (!prospectCompany) return;
    const lead = await db.client.create({
      data: {
        company: prospectCompany,
        status: "LEAD",
        ownerId: user.id,
        services: [],
      },
      select: { id: true },
    });
    clientId = lead.id;
  }

  await createProposal(
    { id: user.id, role },
    {
      clientId,
      title,
      terms,
      currency: "PKR",
      items,
    },
  );
  revalidatePath("/proposals");
}

export default async function ProposalsPage() {
  const { user } = await requireUser();
  const role = user.role as Role;

  if (proposalPermission({ id: user.id, role }) === "none") {
    notFound();
  }

  const [proposals, clients] = await Promise.all([
    db.proposal.findMany({
      where: role === "team_lead" ? { createdById: user.id } : {},
      include: {
        client: { select: { company: true } },
        items: { orderBy: { position: "asc" } },
      },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
    db.client.findMany({
      where: { deletedAt: null },
      select: { id: true, company: true },
      orderBy: { company: "asc" },
    }),
  ]);

  return (
    <AppShell role={role} userName={user.name}>
      <div className="space-y-6">
        <h1 className="text-[20px] font-semibold">Proposals</h1>

        <ProposalBuilder clients={clients} action={addProposalAction} />

        {proposals.length === 0 ? (
          <p className="rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-6 text-sm text-[var(--muted-foreground)]">
            No proposals yet.
          </p>
        ) : (
          <div className="space-y-3">
            {proposals.map((p) => (
              <details
                key={p.id}
                className="rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-4 text-sm"
              >
                <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2">
                  <div>
                    <Link
                      href={`/proposals/${p.id}`}
                      className="font-semibold hover:underline"
                    >
                      #{p.number} · {p.title}
                    </Link>
                    <span className="ml-2 text-xs text-[var(--muted-foreground)]">
                      ({p.client.company})
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-semibold tabular-nums text-[var(--primary)]">
                      {p.total.toString()}
                    </span>
                    <span className="rounded-[6px] bg-[var(--surface-muted)] px-2 py-0.5 text-xs font-medium">
                      {p.status}
                    </span>
                  </div>
                </summary>

                <div className="mt-4 space-y-3 border-t border-[var(--border)] pt-3">
                  <table className="w-full text-left text-xs">
                    <thead className="text-[var(--muted-foreground)]">
                      <tr className="border-b border-[var(--border)]">
                        <th className="py-1.5">Deliverable</th>
                        <th className="py-1.5">Qty</th>
                        <th className="py-1.5">Unit price</th>
                      </tr>
                    </thead>
                    <tbody>
                      {p.items.map((item) => (
                        <tr
                          key={item.id}
                          className="border-b border-[var(--border)] last:border-b-0"
                        >
                          <td className="py-1.5">{item.description}</td>
                          <td className="py-1.5 tabular-nums">
                            {item.quantity.toString()}
                          </td>
                          <td className="py-1.5 tabular-nums">
                            {item.unitPrice.toString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {p.terms && (
                    <p className="text-xs text-[var(--muted-foreground)]">
                      <strong>Terms:</strong> {p.terms}
                    </p>
                  )}
                </div>
              </details>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
