import { db } from "../db";
import {
  canSeeClientFees,
  canViewAuditLog,
  clientViewScope,
  proposalPermission,
  type Actor,
} from "../permissions";
import { visibleDocumentsWhere } from "../documents/folders";
import { visibleNotesWhere } from "../notes";

const STOP_WORDS = new Set([
  "a",
  "an",
  "the",
  "is",
  "are",
  "was",
  "were",
  "am",
  "be",
  "been",
  "what",
  "which",
  "who",
  "whom",
  "where",
  "when",
  "how",
  "many",
  "much",
  "tell",
  "me",
  "about",
  "show",
  "give",
  "list",
  "get",
  "find",
  "check",
  "can",
  "you",
  "could",
  "please",
  "do",
  "does",
  "did",
  "we",
  "i",
  "my",
  "our",
  "their",
  "us",
  "have",
  "has",
  "had",
  "any",
  "all",
  "some",
  "right",
  "now",
  "currently",
  "with",
  "for",
  "on",
  "in",
  "at",
  "to",
  "of",
  "from",
  "by",
  "and",
  "or",
  "working",
  "doing",
  "going",
]);

export function extractKeywords(sentence: string): string[] {
  return sentence
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
}

function taskScopeWhere(actor: Actor) {
  if (actor.role === "ceo" || actor.role === "manager") {
    return {};
  }
  if (actor.role === "team_lead") {
    return {
      OR: [
        { assignee: { teamId: { in: actor.ledTeamIds ?? [] } } },
        { reviewerId: actor.id },
        { createdById: actor.id },
        { assigneeId: actor.id },
      ],
    };
  }
  return { OR: [{ assigneeId: actor.id }, { createdById: actor.id }] };
}

function clientScopeWhere(actor: Actor) {
  const scope = clientViewScope(actor);
  if (scope === "all") return { deletedAt: null };
  if (scope === "own_team_tasks") {
    return {
      deletedAt: null,
      tasks: { some: { assignee: { teamId: { in: actor.ledTeamIds ?? [] } } } },
    };
  }
  return {
    deletedAt: null,
    tasks: {
      some: { OR: [{ assigneeId: actor.id }, { createdById: actor.id }] },
    },
  };
}

export async function answerCrmQuery(
  actor: Actor,
  userName: string,
  rawQuery: string,
): Promise<string> {
  const q = rawQuery.trim().toLowerCase();
  const keywords = extractKeywords(rawQuery);
  const taskWhere = taskScopeWhere(actor);
  const clientWhere = clientScopeWhere(actor);
  const now = new Date();
  const startOfToday = new Date(now);
  startOfToday.setUTCHours(0, 0, 0, 0);
  const endOfToday = new Date(startOfToday);
  endOfToday.setUTCDate(endOfToday.getUTCDate() + 1);
  const endOfTomorrow = new Date(endOfToday);
  endOfTomorrow.setUTCDate(endOfTomorrow.getUTCDate() + 1);
  const endOfWeek = new Date(startOfToday);
  endOfWeek.setUTCDate(endOfWeek.getUTCDate() + 7);

  // 1. Audit log (CEO only)
  if (q.includes("audit") || (q.includes("log") && q.includes("history"))) {
    if (!canViewAuditLog(actor)) {
      return "Audit logs are restricted to the CEO role only.";
    }
    const logs = await db.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 8,
    });
    if (logs.length === 0) return "No audit log entries recorded yet.";
    return [
      `Latest ${logs.length} audit log events:`,
      ...logs.map(
        (l) =>
          `• ${l.action} on ${l.entity}${l.entityId ? ` (${l.entityId.slice(0, 8)})` : ""} — ${l.createdAt.toISOString().slice(0, 16).replace("T", " ")}`,
      ),
    ].join("\n");
  }

  // 2. Full agency / workspace overview
  if (
    q.includes("overview") ||
    q.includes("summary") ||
    q.includes("everything") ||
    q.includes("happening") ||
    q.includes("status of agency")
  ) {
    const [openTasks, lockedTasks, inReviewTasks, activeClients, openProposals] =
      await Promise.all([
        db.task.count({
          where: {
            ...taskWhere,
            status: { notIn: ["DRAFT", "APPROVED", "CANCELLED"] },
          },
        }),
        db.task.count({ where: { ...taskWhere, status: "LOCKED" } }),
        db.task.count({ where: { ...taskWhere, status: "IN_REVIEW" } }),
        db.client.count({ where: { ...clientWhere, status: "ACTIVE" } }),
        proposalPermission(actor) !== "none"
          ? db.proposal.count({ where: { status: { in: ["DRAFT", "SENT"] } } })
          : Promise.resolve(0),
      ]);

    return [
      `Workspace overview for ${userName} (${actor.role}):`,
      `• Active clients visible: ${activeClients}`,
      `• Open tasks: ${openTasks} (${inReviewTasks} waiting for review, ${lockedTasks} locked)`,
      ...(proposalPermission(actor) !== "none"
        ? [`• Open proposals (Draft/Sent): ${openProposals}`]
        : []),
    ].join("\n");
  }

  // 3. Entity-specific match (e.g. "tell me about Crescent Foods" or "what is Ali working on?")
  for (const kw of keywords) {
    if (
      [
        "client",
        "clients",
        "task",
        "tasks",
        "project",
        "projects",
        "proposal",
        "proposals",
        "meeting",
        "meetings",
        "note",
        "notes",
        "team",
        "report",
        "reports",
        "today",
        "tomorrow",
        "week",
        "locked",
        "review",
        "approved",
        "overdue",
        "late",
      ].includes(kw)
    ) {
      continue;
    }

    const [matchedClient, matchedUser, matchedProject] = await Promise.all([
      db.client.findFirst({
        where: {
          ...clientWhere,
          company: { contains: kw, mode: "insensitive" },
        },
        select: {
          id: true,
          company: true,
          status: true,
          services: true,
          ...(canSeeClientFees(actor) ? { retainerAmount: true } : {}),
        },
      }),
      db.user.findFirst({
        where: {
          banned: false,
          OR: [
            { name: { contains: kw, mode: "insensitive" } },
            { jobTitle: { contains: kw, mode: "insensitive" } },
          ],
        },
        select: {
          id: true,
          name: true,
          role: true,
          jobTitle: true,
          team: { select: { name: true } },
        },
      }),
      db.project.findFirst({
        where: { name: { contains: kw, mode: "insensitive" } },
        include: {
          client: { select: { company: true } },
          members: { include: { user: { select: { name: true } } } },
        },
      }),
    ]);

    if (matchedClient) {
      const clientTasks = await db.task.findMany({
        where: { ...taskWhere, clientId: matchedClient.id },
        select: { title: true, status: true, dueAt: true },
        orderBy: { createdAt: "desc" },
        take: 5,
      });
      const feeLine =
        canSeeClientFees(actor) &&
        "retainerAmount" in matchedClient &&
        matchedClient.retainerAmount
          ? `Retainer: ${String(matchedClient.retainerAmount)}`
          : null;
      return [
        `Client: ${matchedClient.company} [${matchedClient.status}]`,
        ...(matchedClient.services.length > 0
          ? [`Services: ${matchedClient.services.join(", ")}`]
          : []),
        ...(feeLine ? [feeLine] : []),
        clientTasks.length === 0
          ? "No tasks linked to this client yet."
          : `Recent tasks (${clientTasks.length}):\n${clientTasks
              .map((t) => `• ${t.title} [${t.status}]`)
              .join("\n")}`,
      ].join("\n");
    }

    if (matchedProject) {
      const members = matchedProject.members.map((m) => m.user.name).join(", ");
      return [
        `Project: ${matchedProject.name} [${matchedProject.status}]`,
        `Client: ${matchedProject.client?.company ?? "Internal"}`,
        `Members: ${members || "None assigned yet"}`,
      ].join("\n");
    }

    if (matchedUser) {
      const userTasks = await db.task.findMany({
        where: {
          ...taskWhere,
          assigneeId: matchedUser.id,
          status: { notIn: ["APPROVED", "CANCELLED"] },
        },
        select: { title: true, status: true, dueAt: true },
        take: 6,
      });
      return [
        `${matchedUser.name} — ${matchedUser.jobTitle ?? matchedUser.role}${matchedUser.team?.name ? ` (${matchedUser.team.name})` : ""}`,
        userTasks.length === 0
          ? "No open tasks assigned right now."
          : `Open tasks (${userTasks.length}):\n${userTasks
              .map(
                (t) =>
                  `• ${t.title} [${t.status}]${t.dueAt ? ` · Due ${t.dueAt.toISOString().slice(0, 10)}` : ""}`,
              )
              .join("\n")}`,
      ].join("\n");
    }
  }

  // 4. Reports / Performance / On-time % / Workload
  if (
    q.includes("report") ||
    q.includes("on-time") ||
    q.includes("ontime") ||
    q.includes("performance") ||
    q.includes("workload") ||
    q.includes("overloaded") ||
    q.includes("metric") ||
    q.includes("missed")
  ) {
    const [totalDue, onTime, openTasks, misses] = await Promise.all([
      db.task.count({
        where: {
          ...taskWhere,
          status: { not: "DRAFT" },
          originalDueAt: { lt: now },
        },
      }),
      db.task.count({
        where: {
          ...taskWhere,
          status: { not: "DRAFT" },
          originalDueAt: { lt: now },
          firstSubmittedAt: { not: null },
        },
      }),
      db.task.count({
        where: {
          ...taskWhere,
          status: { notIn: ["DRAFT", "APPROVED", "CANCELLED"] },
        },
      }),
      db.taskMiss.count({
        where:
          actor.role === "ceo" || actor.role === "manager"
            ? {}
            : { assigneeId: actor.id },
      }),
    ]);

    const pct = totalDue === 0 ? "—" : `${Math.round((onTime / totalDue) * 100)}%`;
    return [
      `Performance summary (${actor.role} scope):`,
      `• On-time rate: ${pct} (${onTime}/${totalDue} due tasks submitted)`,
      `• Open workload: ${openTasks} active task(s)`,
      `• Recorded misses: ${misses}`,
      `Open /reports for weekly & monthly member + client graphs.`,
    ].join("\n");
  }

  // 5. Clients & Retainers
  if (q.includes("client") || q.includes("retainer") || q.includes("lead")) {
    const showFees = canSeeClientFees(actor);
    const statusFilter = q.includes("active")
      ? { status: "ACTIVE" as const }
      : q.includes("lead")
        ? { status: "LEAD" as const }
        : {};
    const clients = await db.client.findMany({
      where: { ...clientWhere, ...statusFilter },
      select: {
        company: true,
        status: true,
        services: true,
        ...(showFees ? { retainerAmount: true } : {}),
      },
      orderBy: { company: "asc" },
      take: 15,
    });

    if (clients.length === 0) {
      return "No matching clients found in your scope.";
    }

    return [
      `Clients (${clients.length}):`,
      ...clients.map((c) => {
        const fee =
          showFees && "retainerAmount" in c && c.retainerAmount
            ? ` · Retainer: ${String(c.retainerAmount)}`
            : "";
        const svcs =
          c.services.length > 0 ? ` · Services: ${c.services.join(", ")}` : "";
        return `• ${c.company} [${c.status}]${svcs}${fee}`;
      }),
    ].join("\n");
  }

  // 6. Projects
  if (q.includes("project")) {
    const projects = await db.project.findMany({
      where:
        actor.role === "ceo" || actor.role === "manager"
          ? {}
          : {
              OR: [
                { createdById: actor.id },
                { members: { some: { userId: actor.id } } },
              ],
            },
      include: {
        client: { select: { company: true } },
        members: { include: { user: { select: { name: true, jobTitle: true } } } },
      },
      orderBy: { createdAt: "desc" },
      take: 10,
    });

    if (projects.length === 0) return "No projects found in your scope.";
    return [
      `Projects (${projects.length}):`,
      ...projects.map((p) => {
        const people = p.members
          .map((m) => `${m.user.name}${m.user.jobTitle ? ` (${m.user.jobTitle})` : ""}`)
          .join(", ");
        return `• ${p.name} [${p.status}] · Client: ${p.client?.company ?? "Internal"} · Team: ${people || "None"}`;
      }),
    ].join("\n");
  }

  // 7. Proposals
  if (q.includes("proposal") || q.includes("quote")) {
    const perm = proposalPermission(actor);
    if (perm === "none") {
      return "Proposals are not accessible for the Member role.";
    }
    const statusFilter = q.includes("draft")
      ? { status: "DRAFT" as const }
      : q.includes("sent") || q.includes("waiting")
        ? { status: "SENT" as const }
        : q.includes("accepted")
          ? { status: "ACCEPTED" as const }
          : {};
    const proposals = await db.proposal.findMany({
      where: {
        ...(perm === "draft" ? { createdById: actor.id } : {}),
        ...statusFilter,
      },
      include: { client: { select: { company: true } } },
      orderBy: { createdAt: "desc" },
      take: 10,
    });
    if (proposals.length === 0) return "No matching proposals found.";
    return [
      `Proposals (${proposals.length}):`,
      ...proposals.map(
        (p) =>
          `• #${p.number} ${p.title} (${p.client.company}) [${p.status}] — Total: ${p.total.toString()}`,
      ),
    ].join("\n");
  }

  // 8. Team / Departments / Employees
  if (
    q.includes("team") ||
    q.includes("employee") ||
    q.includes("member") ||
    q.includes("department") ||
    q.includes("staff") ||
    q.includes("people") ||
    q.includes("who")
  ) {
    const [teams, users] = await Promise.all([
      db.team.findMany({
        include: { _count: { select: { members: true } } },
        orderBy: { name: "asc" },
      }),
      db.user.findMany({
        where: { banned: false },
        select: {
          name: true,
          role: true,
          jobTitle: true,
          team: { select: { name: true } },
        },
        orderBy: { name: "asc" },
        take: 25,
      }),
    ]);

    return [
      `Departments (${teams.length}): ${teams.map((t) => `${t.name} (${t._count.members})`).join(", ")}`,
      `Active team (${users.length}):`,
      ...users.map(
        (u) =>
          `• ${u.name} — ${u.jobTitle ?? u.role}${u.team?.name ? ` (${u.team.name})` : ""}`,
      ),
    ].join("\n");
  }

  // 9. Meetings
  if (q.includes("meeting") || q.includes("call") || q.includes("sync")) {
    const meetings = await db.meeting.findMany({
      where:
        actor.role === "ceo" || actor.role === "manager"
          ? {}
          : {
              OR: [
                { createdById: actor.id },
                { attendees: { some: { userId: actor.id } } },
              ],
            },
      include: { client: { select: { company: true } } },
      orderBy: { startsAt: "desc" },
      take: 8,
    });
    if (meetings.length === 0) return "No meetings found in your scope.";
    return [
      `Meetings (${meetings.length}):`,
      ...meetings.map(
        (m) =>
          `• ${m.title} (${m.client?.company ?? "Internal"}) — ${m.startsAt.toISOString().slice(0, 16).replace("T", " ")}`,
      ),
    ].join("\n");
  }

  // 10. Notes & Documents & Notifications
  if (q.includes("note")) {
    const notes = await db.note.findMany({
      where: visibleNotesWhere(actor),
      orderBy: { createdAt: "desc" },
      take: 8,
    });
    if (notes.length === 0) return "No visible notes found.";
    return [
      `Visible notes (${notes.length}):`,
      ...notes.map((n) => `• [${n.visibility}] ${n.body}`),
    ].join("\n");
  }

  if (q.includes("doc") || q.includes("file") || q.includes("upload")) {
    const docs = await db.document.findMany({
      where: visibleDocumentsWhere(actor),
      include: { client: { select: { company: true } } },
      orderBy: { createdAt: "desc" },
      take: 10,
    });
    if (docs.length === 0) return "No documents found in your scope.";
    return [
      `Documents (${docs.length}):`,
      ...docs.map(
        (d) =>
          `• ${d.name} [${d.folder} · ${d.visibility}] — ${d.client?.company ?? "General"}`,
      ),
    ].join("\n");
  }

  if (q.includes("notif") || q.includes("message") || q.includes("alert")) {
    const notifs = await db.notification.findMany({
      where: { userId: actor.id },
      orderBy: { createdAt: "desc" },
      take: 8,
    });
    if (notifs.length === 0) return "You have no notifications right now.";
    return [
      `Recent notifications (${notifs.length}):`,
      ...notifs.map(
        (n) => `• ${n.readAt ? "[Read]" : "[Unread]"} ${n.title}`,
      ),
    ].join("\n");
  }

  // 11. Tasks (time-aware & status-aware)
  if (
    q.includes("task") ||
    q.includes("due") ||
    q.includes("deadline") ||
    q.includes("lock") ||
    q.includes("overdue") ||
    q.includes("late") ||
    q.includes("review") ||
    q.includes("approv") ||
    q.includes("today") ||
    q.includes("tomorrow") ||
    q.includes("week") ||
    q.includes("work") ||
    q.includes("post") ||
    q.includes("reel")
  ) {
    const statusFilter = q.includes("lock") || q.includes("overdue") || q.includes("late")
      ? { status: "LOCKED" as const }
      : q.includes("review") || q.includes("approv")
        ? { status: "IN_REVIEW" as const }
        : q.includes("tomorrow")
          ? {
              dueAt: { gte: endOfToday, lt: endOfTomorrow },
              status: { notIn: ["APPROVED" as const, "CANCELLED" as const] },
            }
          : q.includes("today")
            ? {
                dueAt: { gte: startOfToday, lt: endOfToday },
                status: { notIn: ["APPROVED" as const, "CANCELLED" as const] },
              }
            : q.includes("week")
              ? {
                  dueAt: { gte: startOfToday, lt: endOfWeek },
                  status: { notIn: ["APPROVED" as const, "CANCELLED" as const] },
                }
              : { status: { notIn: ["APPROVED" as const, "CANCELLED" as const] } };

    const tasks = await db.task.findMany({
      where: { ...taskWhere, ...statusFilter },
      select: {
        title: true,
        status: true,
        dueAt: true,
        assignee: { select: { name: true } },
        client: { select: { company: true } },
      },
      orderBy: { dueAt: "asc" },
      take: 12,
    });

    if (tasks.length === 0) {
      if (q.includes("today") || q.includes("tomorrow") || q.includes("week")) {
        const openTasks = await db.task.findMany({
          where: {
            ...taskWhere,
            status: { notIn: ["APPROVED", "CANCELLED"] },
          },
          select: {
            title: true,
            status: true,
            dueAt: true,
            assignee: { select: { name: true } },
            client: { select: { company: true } },
          },
          orderBy: [{ dueAt: "asc" }, { createdAt: "desc" }],
          take: 8,
        });
        if (openTasks.length === 0) {
          return "You have no tasks due for that period and no open active tasks right now.";
        }
        return [
          "No tasks are specifically due in that date window, but here are your current open tasks:",
          ...openTasks.map(
            (t) =>
              `• ${t.title} [${t.status}]${t.client?.company ? ` · ${t.client.company}` : ""}${t.assignee?.name ? ` · ${t.assignee.name}` : ""}${t.dueAt ? ` · Due ${t.dueAt.toISOString().slice(0, 16).replace("T", " ")}` : " · No due date"}`,
          ),
        ].join("\n");
      }
      return "There are no open tasks matching your request right now.";
    }
    return [
      `Tasks (${tasks.length}):`,
      ...tasks.map(
        (t) =>
          `• ${t.title} [${t.status}]${t.client?.company ? ` · ${t.client.company}` : ""}${t.assignee?.name ? ` · ${t.assignee.name}` : ""}${t.dueAt ? ` · Due ${t.dueAt.toISOString().slice(0, 16).replace("T", " ")}` : ""}`,
      ),
    ].join("\n");
  }

  return [
    `Hi ${userName} (${actor.role})! I checked your workspace for "${rawQuery}", and you can ask me full sentences about:`,
    `• Clients & services (e.g. "How many active clients do we have?" or "Tell me about Crescent Foods")`,
    `• Tasks & deadlines (e.g. "Do we have any deadlines tomorrow?" or "What is Ali working on?")`,
    `• Projects, team departments, proposals, meetings, notes, documents, and reports.`,
  ].join("\n");
}
