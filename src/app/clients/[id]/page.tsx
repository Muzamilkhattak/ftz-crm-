import { notFound } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import {
  ClientWorkspace,
  type ClientTabKey,
  type ClientWorkspaceFile,
  type ClientWorkspaceTask,
} from "@/components/clients/client-workspace";
import { getClientById } from "@/server/clients";
import { db } from "@/server/db";
import { visibleDocumentsWhere } from "@/server/documents/folders";
import {
  canEditClients,
  canSeeClientFees,
  type Role,
} from "@/server/permissions";
import { requireUser } from "@/server/require-user";
import {
  addClientContactAction,
  deleteClientAndRedirectAction,
  deleteClientContactAction,
  editClientAction,
  uploadClientFolderFileAction,
} from "../actions";

const VALID_TABS: ClientTabKey[] = [
  "tasks",
  "reports",
  "progress",
  "docs",
  "media",
  "assets",
  "content-calendar",
];

export default async function ClientDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { user } = await requireUser();
  const role = user.role as Role;
  const { id } = await params;
  const sp = await searchParams;
  const initialTab: ClientTabKey = VALID_TABS.includes(sp.tab as ClientTabKey)
    ? (sp.tab as ClientTabKey)
    : "tasks";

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

  const client = await getClientById(actor, id);
  if (!client) {
    notFound();
  }

  const showFees = canSeeClientFees(actor);
  const canEdit = canEditClients(actor);
  const isManagement = role === "ceo" || role === "manager";

  const [tasks, files, missedCount] = await Promise.all([
    db.task.findMany({
      where: { clientId: id },
      select: {
        id: true,
        title: true,
        type: true,
        status: true,
        priority: true,
        dueAt: true,
        originalDueAt: true,
        firstSubmittedAt: true,
        revisionCount: true,
        assignee: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    db.document.findMany({
      where: visibleDocumentsWhere(actor, id),
      include: {
        versions: {
          orderBy: { versionNo: "desc" },
          take: 1,
          include: { uploadedBy: { select: { name: true } } },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    db.taskMiss.count({
      where: { task: { clientId: id } },
    }),
  ]);

  const logoDoc = files.find(
    (f) =>
      f.name === "Client Logo" &&
      (f.folder === "assets" || f.folder === "Brand Assets") &&
      f.externalUrl,
  );

  const taskItems: ClientWorkspaceTask[] = tasks.map((t) => ({
    id: t.id,
    title: t.title,
    type: t.type,
    status: t.status,
    priority: t.priority,
    dueAt: t.dueAt ? t.dueAt.toISOString() : null,
    originalDueAt: t.originalDueAt ? t.originalDueAt.toISOString() : null,
    firstSubmittedAt: t.firstSubmittedAt
      ? t.firstSubmittedAt.toISOString()
      : null,
    revisionCount: t.revisionCount,
    assigneeName: t.assignee?.name ?? null,
  }));

  const fileItems: ClientWorkspaceFile[] = files.map((f) => ({
    id: f.id,
    name: f.name,
    folder: f.folder,
    visibility: f.visibility,
    externalUrl: f.externalUrl,
    mimeType: f.versions[0]?.mimeType ?? null,
    sizeBytes: f.versions[0]?.sizeBytes ?? null,
    uploadedByName: f.versions[0]?.uploadedBy?.name ?? null,
    createdAt: f.createdAt.toISOString(),
  }));

  return (
    <AppShell role={role} userName={user.name}>
      <ClientWorkspace
        client={{
          id: client.id,
          company: client.company,
          status: client.status,
          services: client.services,
          industry: client.industry ?? null,
          packageName: client.packageName ?? null,
          startDate: client.startDate
            ? client.startDate.toISOString().slice(0, 10)
            : null,
          retainerAmount:
            showFees && "retainerAmount" in client && client.retainerAmount
              ? String(client.retainerAmount)
              : null,
          logoUrl: logoDoc?.externalUrl ?? null,
          contacts: client.contacts.map((ct) => ({
            id: ct.id,
            name: ct.name,
            email: ct.email ?? null,
            phone: ct.phone ?? null,
          })),
        }}
        tasks={taskItems}
        files={fileItems}
        missedCount={missedCount}
        initialTab={initialTab}
        showFees={showFees}
        canEdit={canEdit}
        isManagement={isManagement}
        uploadFolderAction={uploadClientFolderFileAction}
        addContactAction={addClientContactAction}
        deleteContactAction={deleteClientContactAction}
        editClientAction={editClientAction}
        deleteClientAction={deleteClientAndRedirectAction}
      />
    </AppShell>
  );
}
