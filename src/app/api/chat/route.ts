import { headers } from "next/headers";
import { z } from "zod";
import { auth } from '@/lib/auth';
import { db } from "@/server/db";
import type { Role } from "@/server/permissions";
import { streamOpenAI, buildSystemPrompt } from "@/server/assistant/openai";
import { answerCrmQuery } from "@/server/assistant/engine";

const chatRequestSchema = z.object({
  message: z.string().trim().min(1).max(1000),
});

function taskScopeWhere(role: string, userId: string, ledTeamIds: string[]) {
  if (role === "ceo" || role === "manager") {
    return {};
  }
  if (role === "team_lead") {
    return {
      OR: [
        { assignee: { teamId: { in: ledTeamIds } } },
        { reviewerId: userId },
        { createdById: userId },
        { assigneeId: userId },
      ],
    };
  }
  return { OR: [{ assigneeId: userId }, { createdById: userId }] };
}

async function buildCrmContext(userId: string, userRole: Role, ledTeamIds: string[]) {
  const taskWhere = taskScopeWhere(userRole, userId, ledTeamIds);
  
  // Define meeting scope based on role
  const meetingWhere = userRole === "ceo" || userRole === "manager"
    ? {} // Full access
    : {
        OR: [
          { createdById: userId }, // Meetings created by user
          { attendees: { some: { userId } } }, // Meetings where user is attendee
        ],
      };
  
  const [
    taskCount, 
    myTasksCount,
    clientCount, 
    projectCount,
    meetingCount,
    recentTasks, 
    recentClients,
    tasksByStatus,
    upcomingDeadlines,
    upcomingMeetings
  ] = await Promise.all([
    // Total active tasks
    db.task.count({
      where: {
        ...taskWhere,
        status: { notIn: ["DRAFT", "APPROVED", "CANCELLED"] },
      },
    }),
    // Tasks assigned to current user
    db.task.count({
      where: {
        assigneeId: userId,
        status: { notIn: ["APPROVED", "CANCELLED"] },
      },
    }),
    db.client.count({
      where: { deletedAt: null },
    }),
    db.project.count(),
    // Meeting count
    db.meeting.count({
      where: {
        ...meetingWhere,
        startsAt: { gte: new Date() },
      },
    }),
    // Recent/pending tasks with more details
    db.task.findMany({
      where: {
        ...taskWhere,
        status: { notIn: ["APPROVED", "CANCELLED"] },
      },
      select: {
        title: true,
        status: true,
        priority: true,
        dueAt: true,
        assignee: { select: { name: true } },
        client: { select: { company: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
    // Active clients
    db.client.findMany({
      where: { deletedAt: null, status: "ACTIVE" },
      select: { company: true, services: true, status: true },
      orderBy: { company: "asc" },
      take: 8,
    }),
    // Task breakdown by status
    db.task.groupBy({
      by: ['status'],
      where: {
        ...taskWhere,
        status: { notIn: ["APPROVED", "CANCELLED"] },
      },
      _count: true,
    }),
    // Upcoming deadlines (next 7 days)
    db.task.findMany({
      where: {
        ...taskWhere,
        status: { notIn: ["APPROVED", "CANCELLED"] },
        dueAt: {
          gte: new Date(),
          lte: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        },
      },
      select: {
        title: true,
        dueAt: true,
        assignee: { select: { name: true } },
        client: { select: { company: true } },
      },
      orderBy: { dueAt: 'asc' },
      take: 5,
    }),
    // Upcoming meetings (next 7 days)
    db.meeting.findMany({
      where: {
        ...meetingWhere,
        startsAt: {
          gte: new Date(),
          lte: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        },
      },
      select: {
        title: true,
        startsAt: true,
        endsAt: true,
        link: true,
        agenda: true,
        client: { select: { company: true } },
        attendees: {
          select: {
            user: { select: { name: true } },
          },
        },
      },
      orderBy: { startsAt: 'asc' },
      take: 10,
    }),
  ]);

  // Format task status breakdown
  const statusBreakdown = tasksByStatus.map(s => `${s.status}: ${s._count}`).join(', ');

  return {
    taskCount,
    myTasksCount,
    clientCount,
    projectCount,
    meetingCount,
    statusBreakdown,
    recentTasks: recentTasks.map(
      (t) =>
        `"${t.title}" - ${t.status}${t.priority ? ` (${t.priority} priority)` : ''}${t.client?.company ? ` for ${t.client.company}` : ''}${t.assignee?.name ? ` assigned to ${t.assignee.name}` : ''}${t.dueAt ? ` due ${new Date(t.dueAt).toLocaleDateString()}` : ''}`
    ),
    recentClients: recentClients.map(
      (c) => `${c.company} [${c.status}]${c.services.length ? ` - Services: ${c.services.join(", ")}` : ""}`
    ),
    upcomingDeadlines: upcomingDeadlines.map(
      (t) => `"${t.title}"${t.client?.company ? ` for ${t.client.company}` : ''} - Due ${new Date(t.dueAt!).toLocaleDateString()}${t.assignee?.name ? ` (${t.assignee.name})` : ''}`
    ),
    upcomingMeetings: upcomingMeetings.map(
      (m) => {
        const dateStr = new Date(m.startsAt).toLocaleDateString();
        const timeStr = new Date(m.startsAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
        const endTime = m.endsAt ? ` - ${new Date(m.endsAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}` : '';
        const attendeeNames = m.attendees.map(a => a.user.name).join(', ');
        const clientInfo = m.client?.company ? ` with ${m.client.company}` : '';
        const agendaInfo = m.agenda ? ` | Agenda: ${m.agenda}` : '';
        const linkInfo = m.link ? ` | Link: ${m.link}` : '';
        
        return `"${m.title}"${clientInfo} - ${dateStr} at ${timeStr}${endTime} | Attendees: ${attendeeNames || 'None'}${agendaInfo}${linkInfo}`;
      }
    ),
  };
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = chatRequestSchema.safeParse(body);

  if (!parsed.success) {
    return Response.json({ error: "Message is required" }, { status: 400 });
  }

  const session = await auth();
  
  if (!session?.user) {
    const encoder = new TextEncoder();
    const welcomeMessage = "Welcome to FTZ Agency CRM Assistant. Please sign in at /login to access your workspace data and get personalized assistance.";
    
    const stream = new ReadableStream({
      start(controller) {
        const words = welcomeMessage.split(/(\s+)/);
        let i = 0;
        const interval = setInterval(() => {
          if (i < words.length) {
            controller.enqueue(encoder.encode(words[i]));
            i++;
          } else {
            clearInterval(interval);
            controller.close();
          }
        }, 15);
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache",
      },
    });
  }

  // Get user from database
  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      teamId: true,
    },
  });

  if (!user) {
    return Response.json({ error: "User not found" }, { status: 404 });
  }

  // Get teams led by user (if team lead)
  const ledTeams = user.role === "team_lead"
    ? await db.team.findMany({
        where: { leadId: user.id },
        select: { id: true },
      })
    : [];
  const ledTeamIds = ledTeams.map((t) => t.id);
  const role = user.role as Role;

  try {
    // Try OpenAI first
    const context = await buildCrmContext(user.id, role, ledTeamIds);
    const systemPrompt = buildSystemPrompt(user.name, role, context);

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        try {
          for await (const chunk of streamOpenAI(systemPrompt, parsed.data.message)) {
            controller.enqueue(encoder.encode(chunk));
          }
          controller.close();
        } catch (error: any) {
          console.error("OpenAI error, falling back to label engine:", error.message);
          
          // Fall back to label-based engine
          const fallbackResponse = await answerCrmQuery(
            {
              id: user.id,
              role,
              teamId: user.teamId ?? null,
              ledTeamIds,
            },
            user.name,
            parsed.data.message,
          );
          
          // Stream the fallback response
          const words = fallbackResponse.split(/(\s+)/);
          for (const word of words) {
            controller.enqueue(encoder.encode(word));
            await new Promise((r) => setTimeout(r, 12));
          }
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache",
      },
    });
  } catch (error) {
    console.error("Chat API error:", error);
    return Response.json(
      { error: "Failed to process your request" },
      { status: 500 }
    );
  }
}
