import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { db } from "@/server/db";
import {
  canEditClients,
  proposalPermission,
  type Role,
} from "@/server/permissions";
import {
  acceptProposal,
  rejectProposal,
  sendProposal,
} from "@/server/proposals/lifecycle";
import { requireUser } from "@/server/require-user";

async function sendProposalAction(formData: FormData) {
  "use server";
  const { user } = await requireUser();
  const proposalId = String(formData.get("proposalId") ?? "");
  const recipientEmail = String(formData.get("recipientEmail") ?? "").trim();
  if (!proposalId || !recipientEmail) return;
  await sendProposal(
    { id: user.id, role: user.role as Role },
    proposalId,
    recipientEmail,
  );
  revalidatePath(`/proposals/${proposalId}`);
}

async function acceptProposalAction(formData: FormData) {
  "use server";
  const { user } = await requireUser();
  const proposalId = String(formData.get("proposalId") ?? "");
  await acceptProposal({ id: user.id, role: user.role as Role }, proposalId);
  revalidatePath(`/proposals/${proposalId}`);
}

async function rejectProposalAction(formData: FormData) {
  "use server";
  const { user } = await requireUser();
  const proposalId = String(formData.get("proposalId") ?? "");
  await rejectProposal({ id: user.id, role: user.role as Role }, proposalId);
  revalidatePath(`/proposals/${proposalId}`);
}

export default async function ProposalDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { user } = await requireUser();
  const role = user.role as Role;
  const perm = proposalPermission({ id: user.id, role });
  if (perm === "none") notFound();

  const { id } = await params;
  const proposal = await db.proposal.findUnique({
    where: { id },
    include: {
      client: { select: { company: true } },
      items: { orderBy: { position: "asc" } },
    },
  });

  if (!proposal) notFound();
  if (perm === "draft" && proposal.createdById !== user.id) {
    notFound();
  }

  const canDecide = canEditClients({ id: user.id, role });

  return (
    <AppShell role={role} userName={user.name}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-5">
          <div>
            <h1 className="text-[20px] font-semibold">
              #{proposal.number} · {proposal.title}
            </h1>
            <div className="mt-1 text-xs text-[var(--muted-foreground)]">
              Client: {proposal.client.company} · Status: {proposal.status}
            </div>
          </div>
          <div className="text-[24px] font-semibold tabular-nums text-[var(--primary)]">
            {proposal.total.toString()}
          </div>
        </div>

        {/* Actions */}
        {canDecide && proposal.status === "DRAFT" && (
          <form
            action={sendProposalAction}
            className="flex flex-wrap items-center gap-2 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-4"
          >
            <input type="hidden" name="proposalId" value={proposal.id} />
            <input
              name="recipientEmail"
              type="email"
              required
              placeholder="Client email to send proposal..."
              className="h-9 flex-1 rounded-[6px] border border-[var(--input)] px-3 text-sm"
            />
            <Button type="submit" size="sm">
              Send proposal
            </Button>
          </form>
        )}

        {canDecide && proposal.status === "SENT" && (
          <div className="flex flex-wrap gap-3">
            <form action={acceptProposalAction}>
              <input type="hidden" name="proposalId" value={proposal.id} />
              <Button type="submit" size="sm">
                Mark accepted
              </Button>
            </form>
            <form action={rejectProposalAction}>
              <input type="hidden" name="proposalId" value={proposal.id} />
              <Button type="submit" size="sm" variant="destructive">
                Mark rejected
              </Button>
            </form>
          </div>
        )}

        {/* Line Items */}
        <div className="overflow-x-auto rounded-[8px] border border-[var(--border)] bg-[var(--surface)]">
          <table className="w-full text-left text-sm">
            <thead className="bg-[var(--surface-muted)] text-xs font-medium text-[var(--muted-foreground)]">
              <tr className="h-10 border-b border-[var(--border)]">
                <th className="px-3">Description</th>
                <th className="px-3">Quantity</th>
                <th className="px-3">Unit price</th>
              </tr>
            </thead>
            <tbody>
              {proposal.items.map((item) => (
                <tr
                  key={item.id}
                  className="h-11 border-b border-[var(--border)] last:border-b-0"
                >
                  <td className="px-3">{item.description}</td>
                  <td className="px-3 tabular-nums">
                    {item.quantity.toString()}
                  </td>
                  <td className="px-3 tabular-nums">
                    {item.unitPrice.toString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
