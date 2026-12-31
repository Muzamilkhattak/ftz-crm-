import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { db } from "@/server/db";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  title: z.string().trim().min(2, "Title is required").max(160),
  message: z.string().trim().min(2, "Message is required").max(4000),
  priority: z.enum(["INFO", "IMPORTANT", "URGENT"]).default("IMPORTANT"),
  isActive: z.boolean().default(true),
});

export async function GET(request: NextRequest) {
  const session = await auth();
  const user = session?.user as { id?: string; role?: string } | undefined;

  if (!user?.id || !user.role) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const activeOnly = request.nextUrl.searchParams.get("active") === "1";

  if (activeOnly) {
    const items = await db.announcement.findMany({
      where: { isActive: true },
      orderBy: [{ createdAt: "desc" }],
      select: {
        id: true,
        title: true,
        message: true,
        priority: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
        createdBy: { select: { name: true, image: true, role: true } },
        dismissals: {
          where: { userId: user.id },
          select: { dismissedAt: true },
        },
      },
    });

    // Show if never dismissed, OR if CEO edited it after user dismissed it
    const pending = items
      .filter((item) => {
        const d = item.dismissals[0];
        if (!d) return true;
        return item.updatedAt > d.dismissedAt;
      })
      .map(({ dismissals: _d, ...rest }) => rest);

    return NextResponse.json({ announcements: pending });
  }

  // Full list (CEO only for management)
  if (user.role !== "ceo") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const all = await db.announcement.findMany({
    orderBy: [{ createdAt: "desc" }],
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

  return NextResponse.json({ announcements: all });
}

export async function POST(request: NextRequest) {
  const session = await auth();
  const user = session?.user as { id?: string; role?: string } | undefined;

  if (!user?.id || !user.role) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (user.role !== "ceo") {
    return NextResponse.json(
      { error: "Only the CEO can create announcements" },
      { status: 403 },
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 },
    );
  }

  const created = await db.announcement.create({
    data: {
      title: parsed.data.title,
      message: parsed.data.message,
      priority: parsed.data.priority,
      isActive: parsed.data.isActive,
      createdById: user.id,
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

  return NextResponse.json({ announcement: created }, { status: 201 });
}
