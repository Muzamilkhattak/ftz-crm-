import { NextResponse } from "next/server";
import { db } from "@/server/db";
import { visibleNotesWhere } from "@/server/notes";
import { type Role } from "@/server/permissions";
import { requireUser } from "@/server/require-user";

export async function GET(req: Request) {
  const { user } = await requireUser();
  const role = user.role as Role;
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") ?? "").trim();

  if (q.length < 2) {
    return NextResponse.json({
      clients: [],
      tasks: [],
      projects: [],
      notes: [],
    });
  }

  const isManagement = role === "ceo" || role === "manager";
  const ledTeams =
    role === "team_lead"
      ? await db.team.findMany({
          where: { leadId: user.id },
          select: { id: true },
        })
      : [];
  const ledTeamIds = ledTeams.map((t) => t.id);

  const [clients, tasks, projects, notes] = await Promise.all([
    db.client.findMany({
      where: {
        deletedAt: null,
        OR: [
          { company: { contains: q, mode: "insensitive" } },
          { industry: { contains: q, mode: "insensitive" } },
        ],
        ...(isManagement
          ? {}
          : {
              tasks: {
                some: {
                  OR: [{ assigneeId: user.id }, { createdById: user.id }],
                },
              },
            }),
      },
      select: { id: true, company: true, status: true },
      take: 5,
    }),
    db.task.findMany({
      where: {
        title: { contains: q, mode: "insensitive" },
        ...(isManagement
          ? {}
          : role === "team_lead"
            ? {
                OR: [
                  { assignee: { teamId: { in: ledTeamIds } } },
                  { assigneeId: user.id },
                  { createdById: user.id },
                  { reviewerId: user.id },
                ],
              }
            : { OR: [{ assigneeId: user.id }, { createdById: user.id }] }),
      },
      select: { id: true, title: true, status: true },
      take: 5,
    }),
    db.project.findMany({
      where: {
        name: { contains: q, mode: "insensitive" },
        ...(isManagement
          ? {}
          : {
              OR: [
                { createdById: user.id },
                { members: { some: { userId: user.id } } },
              ],
            }),
      },
      select: { id: true, name: true, status: true },
      take: 5,
    }),
    db.note.findMany({
      where: {
        body: { contains: q, mode: "insensitive" },
        ...visibleNotesWhere({ id: user.id, role }),
      },
      select: { id: true, body: true, visibility: true },
      take: 5,
    }),
  ]);

  return NextResponse.json({
    clients: clients.map((c) => ({
      id: c.id,
      title: c.company,
      subtitle: c.status,
      href: `/clients/${c.id}`,
    })),
    tasks: tasks.map((t) => ({
      id: t.id,
      title: t.title,
      subtitle: t.status,
      href: `/tasks/${t.id}`,
    })),
    projects: projects.map((p) => ({
      id: p.id,
      title: p.name,
      subtitle: p.status,
      href: `/projects`,
    })),
    notes: notes.map((n) => ({
      id: n.id,
      title: n.body.slice(0, 60),
      subtitle: n.visibility,
      href: `/notes`,
    })),
  });
}
