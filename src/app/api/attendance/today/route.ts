import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getKarachiAttendanceDateKey } from "@/server/attendance";
import { db } from "@/server/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const dateKey = getKarachiAttendanceDateKey();
  const record = await db.attendance.findUnique({
    where: {
      userId_dateKey: {
        userId: session.user.id,
        dateKey,
      },
    },
    select: {
      status: true,
      checkInAt: true,
      checkOutAt: true,
    },
  });

  return NextResponse.json({
    dateKey,
    status: record?.status ?? null,
    checkInAt: record ? record.checkInAt.toISOString() : null,
    checkOutAt: record?.checkOutAt ? record.checkOutAt.toISOString() : null,
  });
}
