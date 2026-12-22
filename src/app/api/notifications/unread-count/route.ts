import { NextResponse } from "next/server";
import { db } from "@/server/db";
import { requireUser } from "@/server/require-user";

export async function GET() {
  const { user } = await requireUser();
  const count = await db.notification.count({
    where: { userId: user.id, readAt: null },
  });
  return NextResponse.json({ count });
}
