import { AppShell } from "@/components/app-shell";
import {
  ClientsListView,
  type ClientListItem,
} from "@/components/clients/clients-list-view";
import { listClients } from "@/server/clients";
import { db } from "@/server/db";
import {
  canEditClients,
  canSeeClientFees,
  type Role,
} from "@/server/permissions";
import { requireUser } from "@/server/require-user";
import {
  addClientAction,
  deleteClientAction,
  editClientAction,
} from "./actions";

export default async function ClientsPage() {
  const { user } = await requireUser();
  const role = user.role as Role;

  const ledTeams =
    role === "team_lead"
      ? await db.team.findMany({
          where: { leadId: user.id },
          select: { id: true },
        })
      : [];

  const actor = {
    id: user.id,
    role,
    teamId: user.teamId ?? null,
    ledTeamIds: ledTeams.map((t) => t.id),
  };

  const [clients, brandDocs] = await Promise.all([
    listClients(actor),
    db.document.findMany({
      where: {
        folder: { in: ["assets", "Brand Assets"] },
        name: "Client Logo",
        deletedAt: null,
        externalUrl: { not: null },
      },
      select: { clientId: true, externalUrl: true },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const logoByClientId = new Map<string, string>();
  for (const d of brandDocs) {
    if (d.clientId && d.externalUrl && !logoByClientId.has(d.clientId)) {
      logoByClientId.set(d.clientId, d.externalUrl);
    }
  }

  const showFees = canSeeClientFees(actor);
  const canEdit = canEditClients(actor);

  const items: ClientListItem[] = clients.map((c) => {
    const primary = c.contacts[0] ?? null;
    return {
      id: c.id,
      company: c.company,
      status: c.status,
      services: c.services,
      industry: c.industry ?? null,
      packageName: c.packageName ?? null,
      startDate: c.startDate ? c.startDate.toISOString().slice(0, 10) : null,
      retainerAmount:
        showFees && "retainerAmount" in c && c.retainerAmount
          ? String(c.retainerAmount)
          : null,
      logoUrl: logoByClientId.get(c.id) ?? null,
      primaryContact: primary
        ? {
            name: primary.name,
            email: primary.email ?? null,
            phone: primary.phone ?? null,
          }
        : null,
    };
  });

  return (
    <AppShell role={role} userName={user.name}>
      <ClientsListView
        clients={items}
        showFees={showFees}
        canEdit={canEdit}
        addAction={addClientAction}
        editAction={editClientAction}
        deleteAction={deleteClientAction}
      />
    </AppShell>
  );
}
