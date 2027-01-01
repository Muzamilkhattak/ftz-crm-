import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { put } from "@vercel/blob";

export function isBlobStorageEnabled(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN?.trim());
}

/**
 * Save an uploaded file buffer permanently to Vercel Blob when
 * `BLOB_READ_WRITE_TOKEN` is configured (production/Vercel), or fall back
 * to `public/uploads/` for local development.
 */
export async function saveUploadedFile({
  key,
  buffer,
  contentType,
  localSubdir = "",
}: {
  key: string;
  buffer: Buffer;
  contentType?: string;
  localSubdir?: string;
}): Promise<string> {
  if (isBlobStorageEnabled()) {
    const cleanSubdir = localSubdir.replace(/^\/+|\/+$/g, "");
    const pathname = cleanSubdir ? `${cleanSubdir}/${key}` : `uploads/${key}`;
    const blob = await put(pathname, buffer, {
      access: "public",
      contentType: contentType || "application/octet-stream",
      addRandomSuffix: true,
    });
    return blob.url;
  }

  if (process.env.VERCEL) {
    throw new Error(
      "File storage is not configured on Vercel. Please ensure BLOB_READ_WRITE_TOKEN is added in Vercel Environment Variables and redeploy.",
    );
  }

  const uploadDir = localSubdir
    ? path.join(process.cwd(), "public", "uploads", localSubdir)
    : path.join(process.cwd(), "public", "uploads");
  await mkdir(uploadDir, { recursive: true });
  await writeFile(path.join(uploadDir, key), buffer);
  return localSubdir ? `/uploads/${localSubdir}/${key}` : `/uploads/${key}`;
}
