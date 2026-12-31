import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/server/db";

export const dynamic = "force-dynamic";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  const user = session?.user as { id?: string } | undefined;

  if (!user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const now = new Date();

  await db.announcementDismissal.upsert({
    where: {
      announcementId_userId: {
        announcementId: id,
        userId: user.id,
      },
    },
    update: { dismissedAt: now },
    create: {
      announcementId: id,
      userId: user.id,
      dismissedAt: now,
    },
  });

  return NextResponse.json({ ok: true });
}
