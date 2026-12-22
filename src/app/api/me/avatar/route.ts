import { NextResponse } from "next/server";
import { requireUser } from "@/server/require-user";

export async function GET() {
  const { user } = await requireUser();
  return NextResponse.json({ image: user.image ?? null });
}
