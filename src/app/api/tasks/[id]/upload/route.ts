import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/server/db";
import {
  sanitizeUploadExtension,
  validateUploadMeta,
} from "@/server/documents/r2";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await db.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, role: true, banned: true },
    });
    if (!user || user.banned) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: taskId } = await params;

    const task = await db.task.findUnique({
      where: { id: taskId },
      select: {
        id: true,
        clientId: true,
        assigneeId: true,
        reviewerId: true,
        createdById: true,
        assignee: { select: { teamId: true } },
      },
    });
    if (!task) {
      return NextResponse.json({ error: "Task not found" }, { status: 404 });
    }

    const isManagement = user.role === "ceo" || user.role === "manager";
    const isParticipant =
      task.assigneeId === user.id ||
      task.reviewerId === user.id ||
      task.createdById === user.id;

    let isTeamLeadOfTask = false;
    if (!isManagement && !isParticipant && user.role === "team_lead" && task.assignee?.teamId) {
      const team = await db.team.findFirst({
        where: { id: task.assignee.teamId, leadId: user.id },
        select: { id: true },
      });
      isTeamLeadOfTask = Boolean(team);
    }

    if (!isManagement && !isParticipant && !isTeamLeadOfTask) {
      return NextResponse.json(
        { error: "Not authorized to upload files to this task" },
        { status: 403 },
      );
    }

    const formData = await req.formData();
    const files = formData
      .getAll("files")
      .filter((f): f is File => f instanceof File && f.size > 0);

    if (files.length === 0) {
      return NextResponse.json({ error: "No files selected" }, { status: 400 });
    }

    const uploadDir = path.join(process.cwd(), "public", "uploads", "tasks", taskId);
    await mkdir(uploadDir, { recursive: true });

    const uploaded: { id: string; name: string; url: string }[] = [];
    for (const file of files) {
      const mimeType = file.type || "application/octet-stream";
      validateUploadMeta(mimeType, file.size);
      const ext = sanitizeUploadExtension(file.name, mimeType);
      const safeKey = `${randomUUID()}${ext}`;
      const buffer = Buffer.from(await file.arrayBuffer());
      await writeFile(path.join(uploadDir, safeKey), buffer);

      const url = `/uploads/tasks/${taskId}/${safeKey}`;
      const doc = await db.$transaction(async (tx) => {
        const created = await tx.document.create({
          data: {
            clientId: task.clientId,
            taskId,
            name: file.name,
            folder: "media",
            externalUrl: url,
            visibility: "TEAM",
          },
        });
        await tx.documentVersion.create({
          data: {
            documentId: created.id,
            versionNo: 1,
            storageKey: safeKey,
            mimeType,
            sizeBytes: file.size,
            uploadedById: user.id,
          },
        });
        await tx.taskEvent.create({
          data: {
            taskId,
            actorId: user.id,
            action: "SUBMISSION_FILE_UPLOADED",
            toValue: file.name,
          },
        });
        return created;
      });
      uploaded.push({ id: doc.id, name: doc.name, url });
    }

    return NextResponse.json({ success: true, files: uploaded });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Upload failed" },
      { status: 400 },
    );
  }
}
