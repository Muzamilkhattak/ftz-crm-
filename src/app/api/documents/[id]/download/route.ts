import { NextResponse } from "next/server";
import { requireUser } from "@/server/require-user";
import { getDocumentDownloadUrl } from "@/server/documents";
import { ForbiddenError, type Role } from "@/server/permissions";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { user } = await requireUser();
  const { id } = await context.params;

  try {
    const signedUrl = await getDocumentDownloadUrl(
      {
        id: user.id,
        role: user.role as Role,
        teamId: user.teamId ?? null,
      },
      id,
    );
    return NextResponse.redirect(signedUrl, 302);
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    throw err;
  }
}
