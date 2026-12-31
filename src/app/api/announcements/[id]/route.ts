import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { db } from "@/server/db";

export const dynamic = "force-dynamic";

const updateSchema = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  message: z.string().trim().min(2).max(4000).optional(),
  priority: z.enum(["INFO", "IMPORTANT", "URGENT"]).optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  const user = session?.user as { id?: string; role?: string } | undefined;

  if (!user?.id || !user.role) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (user.role !== "ceo") {
    return NextResponse.json(
      { error: "Only the CEO can edit or pause announcements" },
      { status: 403 },
    );
  }

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 },
    );
  }

  const existing = await db.announcement.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json(
      { error: "Announcement not found" },
      { status: 404 },
    );
  }

  const updated = await db.announcement.update({
    where: { id },
    data: {
      ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
      ...(parsed.data.message !== undefined
        ? { message: parsed.data.message }
        : {}),
      ...(parsed.data.priority !== undefined
        ? { priority: parsed.data.priority }
        : {}),
      ...(parsed.data.isActive !== undefined
        ? { isActive: parsed.data.isActive }
        : {}),
    },
    select: {
      id: true,
      title: true,
      message: true,
      priority: true,
      isActive: true,
      createdAt: true,
      updatedAt: true,
      createdBy: { select: { name: true, image: true } },
      _count: { select: { dismissals: true } },
    },
  });

  return NextResponse.json({ announcement: updated });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  const user = session?.user as { id?: string; role?: string } | undefined;

  if (!user?.id || !user.role) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (user.role !== "ceo") {
    return NextResponse.json(
      { error: "Only the CEO can delete announcements" },
      { status: 403 },
    );
  }

  const { id } = await context.params;
  await db.announcement.delete({ where: { id } }).catch(() => null);
  return NextResponse.json({ ok: true });
}
