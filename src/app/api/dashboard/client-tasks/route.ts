import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/server/db";
import type { Role } from "@/server/permissions";

export const dynamic = "force-dynamic";

export interface DashboardClientTaskItem {
  id: string;
  title: string;
  type: string;
  platform: string | null;
  status: string;
  priority: string;
  dueAt: string | null;
  createdAt: string;
  revisionCount: number;
  assigneeId: string | null;
  assigneeName: string;
  assigneeImage: string | null;
  reviewerName: string | null;
  mediaCount: number;
  hasSubmission: boolean;
  checklistDone: number;
  checklistTotal: number;
}

export async function GET(request: Request) {
  const session = await auth();
  const sessionUser = session?.user as { id?: string; role?: string } | undefined;
  if (!sessionUser?.id || !sessionUser.role) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const clientId = searchParams.get("clientId")?.trim();
  if (!clientId) {
    return NextResponse.json(
      { error: "clientId is required" },
      { status: 400 },
    );
  }

  const role = sessionUser.role as Role;
  const client = await db.client.findFirst({
    where: { id: clientId, deletedAt: null },
    select: {
      id: true,
      company: true,
      status: true,
      industry: true,
      packageName: true,
      services: true,
    },
  });

  if (!client) {
    return NextResponse.json({ error: "Client not found" }, { status: 404 });
  }

  // Members only see their own assigned tasks unless management / team_lead
  const taskWhere =
    role === "member"
      ? { clientId, assigneeId: sessionUser.id }
      : { clientId };

  const tasks = await db.task.findMany({
    where: taskWhere,
    select: {
      id: true,
      title: true,
      type: true,
      platform: true,
      status: true,
      priority: true,
      dueAt: true,
      createdAt: true,
      revisionCount: true,
      assigneeId: true,
      assignee: { select: { name: true, image: true } },
      reviewer: { select: { name: true } },
      checklist: { select: { done: true } },
      submission: { select: { id: true } },
      _count: { select: { documents: true } },
    },
    orderBy: [{ dueAt: "asc" }, { createdAt: "desc" }],
    take: 250,
  });

  const items: DashboardClientTaskItem[] = tasks.map((t) => ({
    id: t.id,
    title: t.title,
    type: t.type,
    platform: t.platform,
    status: t.status,
    priority: t.priority,
    dueAt: t.dueAt ? t.dueAt.toISOString() : null,
    createdAt: t.createdAt.toISOString(),
    revisionCount: t.revisionCount,
    assigneeId: t.assigneeId,
    assigneeName: t.assignee?.name ?? "Unassigned",
    assigneeImage: t.assignee?.image ?? null,
    reviewerName: t.reviewer?.name ?? null,
    mediaCount: t._count.documents,
    hasSubmission: Boolean(t.submission),
    checklistDone: t.checklist.filter((c) => c.done).length,
    checklistTotal: t.checklist.length,
  }));

  return NextResponse.json({
    client,
    tasks: items,
  });
}
