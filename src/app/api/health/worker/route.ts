import { NextResponse } from "next/server";
import { getLockOverdueHealth } from "@/worker/heartbeat";

export async function GET() {
  const health = getLockOverdueHealth();
  return NextResponse.json(health, { status: health.ok ? 200 : 503 });
}
