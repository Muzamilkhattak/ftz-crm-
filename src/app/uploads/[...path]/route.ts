import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { auth } from "@/lib/auth";
import { db } from "@/server/db";
import { parseRange } from "@/server/documents/range";

// `next start` only serves files that were in public/ at build time, so files
// uploaded while the app is running have to be served from here.
const UPLOAD_ROOT = path.join(process.cwd(), "public", "uploads");

const CONTENT_TYPES: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
  ".pdf": "application/pdf",
  ".txt": "text/plain; charset=utf-8",
  ".csv": "text/csv; charset=utf-8",
  ".zip": "application/zip",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};

const notFound = () => new Response("File not found", { status: 404 });

export async function GET(
  request: Request,
  context: { params: Promise<{ path: string[] }> },
) {
  const session = await auth();
  if (!session?.user) return new Response("Unauthorized", { status: 401 });

  const { path: segments } = await context.params;
  const filePath = path.join(UPLOAD_ROOT, ...segments);
  if (!filePath.startsWith(UPLOAD_ROOT + path.sep)) return notFound();

  // AI reports have their own route, which checks who may read them.
  if (path.dirname(filePath) === path.join(UPLOAD_ROOT, "reports")) {
    const name = encodeURIComponent(path.basename(filePath));
    return new Response(null, {
      status: 307,
      headers: { Location: `/api/assistant/download/${name}?inline=1` },
    });
  }

  // Management-only documents stay management-only when opened by URL.
  const version = await db.documentVersion.findUnique({
    where: { storageKey: path.basename(filePath) },
    select: { document: { select: { visibility: true } } },
  });
  if (version?.document.visibility === "MANAGEMENT") {
    const user = await db.user.findUnique({
      where: { id: session.user.id },
      select: { role: true, banned: true },
    });
    if (!user || user.banned || (user.role !== "ceo" && user.role !== "manager")) {
      return notFound();
    }
  }

  const contentType = CONTENT_TYPES[path.extname(filePath).toLowerCase()];
  if (!contentType) return notFound();

  const info = await stat(filePath).catch(() => null);
  if (!info?.isFile()) return notFound();

  const headers = new Headers({
    "Content-Type": contentType,
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, max-age=3600",
  });

  // Video players ask for byte ranges to seek (Safari won't play without it).
  const range = parseRange(request.headers.get("range"), info.size);
  if (range === "unsatisfiable") {
    headers.set("Content-Range", `bytes */${info.size}`);
    return new Response(null, { status: 416, headers });
  }

  const { start, end } = range ?? { start: 0, end: info.size - 1 };
  headers.set("Content-Length", String(end - start + 1));
  if (range) headers.set("Content-Range", `bytes ${start}-${end}/${info.size}`);

  const stream = createReadStream(filePath, range ? { start, end } : undefined);
  return new Response(Readable.toWeb(stream) as ReadableStream, {
    status: range ? 206 : 200,
    headers,
  });
}
