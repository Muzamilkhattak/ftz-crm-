import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { auth } from '@/lib/auth';
import { db } from "@/server/db";
import {
  sanitizeUploadExtension,
  validateUploadMeta,
} from "@/server/documents/r2";
import type { Role } from "@/server/permissions";
import { streamOpenAI, buildSystemPrompt } from "@/server/assistant/openai";
import { streamGemini } from "@/server/assistant/gemini";
import { streamVaaya } from "@/server/assistant/vaaya";
import {
  tryExecuteAssistantAction,
  type AssistantAttachment,
} from "@/server/assistant/actions";
import { answerCrmQuery } from "@/server/assistant/engine";

const MAX_CHAT_FILES = 5;
const MAX_TEXT_PREVIEW_CHARS = 12_000;

const chatRequestSchema = z.object({
  message: z.string().trim().min(1).max(2000),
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

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export async function POST(req: Request) {
  const contentType = req.headers.get("content-type") ?? "";
  const isMultipart = contentType.includes("multipart/form-data");

  let messageText = "";
  let uploadedRawFiles: File[] = [];

  if (isMultipart) {
    const formData = await req.formData().catch(() => null);
    if (!formData) {
      return Response.json({ error: "Invalid form data" }, { status: 400 });
    }
    messageText = String(formData.get("message") ?? "").trim();
    uploadedRawFiles = formData
      .getAll("files")
      .filter((f): f is File => f instanceof File && f.size > 0);

    if (uploadedRawFiles.length > MAX_CHAT_FILES) {
      return Response.json(
        { error: `Maximum ${MAX_CHAT_FILES} files per message` },
        { status: 400 },
      );
    }
    if (!messageText && uploadedRawFiles.length === 0) {
      return Response.json(
        { error: "Message or file attachment is required" },
        { status: 400 },
      );
    }
    if (!messageText) {
      messageText = "Please review and summarize the attached file(s).";
    }
  } else {
    const body = await req.json().catch(() => null);
    const parsed = chatRequestSchema.safeParse(body);

    if (!parsed.success) {
      return Response.json({ error: "Message is required" }, { status: 400 });
    }
    messageText = parsed.data.message;
  }

  const session = await auth();
  
  if (!session?.user) {
    if (uploadedRawFiles.length > 0) {
      return Response.json(
        { error: "Please sign in to upload files." },
        { status: 401 },
      );
    }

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
      jobTitle: true,
      teamId: true,
    },
  });

  if (!user) {
    return Response.json({ error: "User not found" }, { status: 404 });
  }

  // Save validated attachments safely to protected uploads folder
  const attachments: AssistantAttachment[] = [];
  const fileTextSnippets: string[] = [];

  if (uploadedRawFiles.length > 0) {
    const uploadDir = path.join(process.cwd(), "public", "uploads", "assistant");
    await mkdir(uploadDir, { recursive: true });

    try {
      for (const file of uploadedRawFiles) {
        const mimeType = file.type || "application/octet-stream";
        validateUploadMeta(mimeType, file.size);
        const ext = sanitizeUploadExtension(file.name, mimeType);
        const safeKey = `${randomUUID()}${ext}`;
        const buffer = Buffer.from(await file.arrayBuffer());
        await writeFile(path.join(uploadDir, safeKey), buffer);

        attachments.push({
          name: file.name,
          storageKey: safeKey,
          mimeType,
          sizeBytes: file.size,
          url: `/uploads/assistant/${safeKey}`,
        });

        if (mimeType === "text/plain" || mimeType === "text/csv") {
          const text = buffer.toString("utf8").slice(0, MAX_TEXT_PREVIEW_CHARS);
          fileTextSnippets.push(
            `--- FILE: ${file.name} (${mimeType}, ${formatFileSize(file.size)}) ---\n${text}`,
          );
        }
      }
    } catch (err) {
      return Response.json(
        { error: err instanceof Error ? err.message : "Invalid file upload" },
        { status: 400 },
      );
    }
  }

  const enrichedMessage =
    attachments.length > 0
      ? [
          messageText,
          "",
          "ATTACHED FILES:",
          ...attachments.map(
            (a) => `- ${a.name} (${a.mimeType}, ${formatFileSize(a.sizeBytes)})`,
          ),
          ...(fileTextSnippets.length > 0
            ? ["", "EXTRACTED TEXT CONTENT:", ...fileTextSnippets]
            : []),
        ].join("\n")
      : messageText;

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
    // Try AI-powered CRM action execution (e.g., CEO creates/assigns a task via chat)
    const actionResult = await tryExecuteAssistantAction({
      actor: {
        id: user.id,
        name: user.name,
        role,
        jobTitle: user.jobTitle,
        teamId: user.teamId,
        ledTeamIds,
      },
      message: messageText,
      attachments,
    });

    if (actionResult?.handled) {
      return new Response(actionResult.reply, {
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "no-cache",
          ...(actionResult.actionType
            ? { "X-CRM-Action": actionResult.actionType }
            : actionResult.created
              ? { "X-CRM-Action": "task_created" }
              : {}),
        },
      });
    }

    // Standard Q&A streaming with real CRM context (+ attached files/text preview)
    const context = await buildCrmContext(user.id, role, ledTeamIds);
    const systemPrompt = buildSystemPrompt(user.name, role, context);

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        try {
          // Try every configured provider in turn, so one outage does not stop the chat.
          const providers = [
            { key: process.env.VAAYA_API_KEY, stream: streamVaaya },
            { key: process.env.GEMINI_API_KEY, stream: streamGemini },
            { key: process.env.OPENAI_API_KEY, stream: streamOpenAI },
          ].filter((p) => p.key);
          if (providers.length === 0) {
            throw new Error("No external AI key configured");
          }
          let answered = false;
          let lastError: unknown;
          for (const provider of providers) {
            try {
              for await (const chunk of provider.stream(systemPrompt, enrichedMessage)) {
                answered = true;
                controller.enqueue(encoder.encode(chunk));
              }
              if (answered) break;
            } catch (error) {
              // A half-sent answer cannot be restarted with another provider.
              if (answered) throw error;
              lastError = error;
              console.error("AI provider failed, trying next:", error);
            }
          }
          if (!answered) throw lastError ?? new Error("Empty AI response");
          controller.close();
        } catch (error: unknown) {
          const errMsg = error instanceof Error ? error.message : String(error);
          console.error("AI provider error, falling back to CRM engine:", errMsg);
          
          const fallbackResponse = await answerCrmQuery(
            {
              id: user.id,
              role,
              teamId: user.teamId ?? null,
              ledTeamIds,
            },
            user.name,
            messageText,
          );
          
          const suffix =
            attachments.length > 0
              ? `\n\n📎 Attached file(s): ${attachments.map((f) => f.name).join(", ")}`
              : "";
          const notice =
            "⚠️ AI service is temporarily unavailable, so this is a basic answer from CRM data. Please try again in a few minutes.\n\n";
          const words = `${notice}${fallbackResponse}${suffix}`.split(/(\s+)/);
          for (const word of words) {
            controller.enqueue(encoder.encode(word));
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
