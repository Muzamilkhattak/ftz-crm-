import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/server/db";
import type { Role } from "@/server/permissions";
import {
  getCeoLiveDashboard,
  type LivePeriod,
} from "@/server/dashboard/ceo-live";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const session = await auth();
  const user = session?.user as { id?: string; role?: string } | undefined;

  if (!user?.id || !user.role) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const role = user.role as Role;
  const rawPeriod = request.nextUrl.searchParams.get("period") ?? "month";
  const period: LivePeriod =
    rawPeriod === "week" ||
    rawPeriod === "month" ||
    rawPeriod === "quarter" ||
    rawPeriod === "all"
      ? rawPeriod
      : "month";

  const ledTeams =
    role === "team_lead"
      ? await db.team.findMany({
          where: { leadId: user.id },
          select: { id: true },
        })
      : [];

  const data = await getCeoLiveDashboard(
    {
      id: user.id,
      role,
      ledTeamIds: ledTeams.map((t) => t.id),
    },
    period,
  );

  return NextResponse.json(data, {
    headers: { "Cache-Control": "no-store" },
  });
}
