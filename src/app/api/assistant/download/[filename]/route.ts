import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/server/db";

const SAFE_FILE_RE = /^[a-f0-9-]+\.(html|pdf|docx|xlsx)$/i;

const MIME_BY_EXT: Record<string, string> = {
  html: "text/html; charset=utf-8",
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};

export async function GET(
  request: Request,
  context: { params: Promise<{ filename: string }> },
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { filename } = await context.params;
  if (!SAFE_FILE_RE.test(filename)) {
    return NextResponse.json({ error: "Invalid filename" }, { status: 400 });
  }

  const ext = filename.split(".").pop()?.toLowerCase() ?? "";
  const mimeType = MIME_BY_EXT[ext];
  if (!mimeType) {
    return NextResponse.json({ error: "Unsupported format" }, { status: 400 });
  }

  const reportsDir = path.join(process.cwd(), "public", "uploads", "reports");
  const fullPath = path.join(reportsDir, filename);

  // Enforce strict visibility check from DB or sidecar metadata
  const docVersion = await db.documentVersion.findFirst({
    where: { storageKey: filename },
    select: {
      document: { select: { name: true, visibility: true } },
    },
  });

  let docName = docVersion?.document.name ?? null;
  let docVisibility = docVersion?.document.visibility ?? null;
  if (!docName || !docVisibility) {
    try {
      const metaRaw = await readFile(`${fullPath}.meta.json`, "utf8");
      const meta = JSON.parse(metaRaw) as { name?: string; visibility?: string };
      if (meta.name) docName = meta.name;
      if (meta.visibility) docVisibility = meta.visibility as "TEAM" | "MANAGEMENT";
    } catch {
      // Sidecar optional for legacy files
    }
  }

  if (docVisibility === "MANAGEMENT") {
    const user = await db.user.findUnique({
      where: { id: session.user.id },
      select: { role: true, banned: true },
    });
    if (!user || user.banned || (user.role !== "ceo" && user.role !== "manager")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  let data: Buffer;
  try {
    data = await readFile(fullPath);
  } catch {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  const url = new URL(request.url);
  const inlineParam = url.searchParams.get("inline") === "1";
  const friendlyBase = (docName ?? filename)
    .replace(/[^\w.\- ()#]/g, "_")
    .trim();
  const downloadName = friendlyBase.toLowerCase().endsWith(`.${ext}`)
    ? friendlyBase
    : `${friendlyBase}.${ext}`;
  const disposition =
    ext === "html" && inlineParam ? "inline" : `attachment; filename="${downloadName}"`;

  return new NextResponse(new Uint8Array(data), {
    status: 200,
    headers: {
      "Content-Type": mimeType,
      "Content-Disposition": disposition,
      "Content-Length": String(data.byteLength),
      "Cache-Control": "private, max-age=0, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
