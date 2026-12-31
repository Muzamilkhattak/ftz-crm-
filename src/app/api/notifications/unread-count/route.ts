import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/server/db";
import { getLiveVersion } from "@/server/live-version";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  // Read before counting, so a write in between is picked up by the next poll.
  const version = getLiveVersion();
  const count = await db.notification.count({
    where: { userId: session.user.id, readAt: null },
  });
  return NextResponse.json({ count, version });
}
