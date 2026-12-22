import {
  FaCloudArrowUp,
  FaDownload,
  FaFileLines,
  FaPrint,
} from "react-icons/fa6";
import { AppShell } from "@/components/app-shell";
import { db } from "@/server/db";
import type { Role } from "@/server/permissions";
import { requireUser } from "@/server/require-user";
import { uploadPrintingAssetAction } from "./actions";

function formatBytes(bytes: number | null): string {
  if (!bytes) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default async function PrintingPanelPage() {
  const { user } = await requireUser();
  const role = user.role as Role;

  const [assets, clients] = await Promise.all([
    db.document.findMany({
      where: { folder: "printing", deletedAt: null },
      include: {
        client: { select: { company: true } },
        versions: {
          orderBy: { versionNo: "desc" },
          take: 1,
          include: { uploadedBy: { select: { name: true } } },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    db.client.findMany({
      where: { deletedAt: null },
      select: { id: true, company: true },
      orderBy: { company: "asc" },
    }),
  ]);

  return (
    <AppShell role={role} userName={user.name}>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="flex items-center gap-3 text-3xl font-bold text-slate-900">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-white shadow-md">
                <FaPrint className="h-5 w-5" />
              </span>
              Printing Assets &amp; Designs
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              All print-ready posters, flyers, banners, brochures, packaging &amp; design files
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-center shadow-sm">
            <div className="text-[11px] font-semibold uppercase text-slate-500">
              Total Files
            </div>
            <div className="text-xl font-bold tabular-nums text-blue-600">
              {assets.length}
            </div>
          </div>
        </div>

        {/* Upload Form */}
        <form
          action={uploadPrintingAssetAction}
          className="grid gap-4 rounded-2xl border-2 border-dashed border-blue-300 bg-white p-6 shadow-sm sm:grid-cols-2 lg:grid-cols-4"
        >
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Design / Asset Title
            </label>
            <input
              name="label"
              placeholder="e.g. Ramadan Standee v2"
              className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Client
            </label>
            <select
              name="clientId"
              defaultValue=""
              className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
            >
              <option value="">General / Agency</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.company}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Print File (PNG, JPG, PDF, WEBP — max 50 MB)
            </label>
            <input
              name="file"
              type="file"
              required
              accept="image/png,image/jpeg,image/webp,application/pdf"
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2 text-xs file:mr-2 file:rounded-lg file:border-0 file:bg-blue-100 file:px-3 file:py-1 file:text-xs file:font-semibold file:text-blue-700"
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-bold text-white shadow-sm hover:bg-blue-700"
            >
              <FaCloudArrowUp className="h-4 w-4" />
              Upload to Printing
            </button>
          </div>
        </form>

        {/* Assets Gallery */}
        {assets.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <FaPrint className="mx-auto mb-3 h-10 w-10 text-slate-300" />
            <p className="font-semibold text-slate-700">
              No printing assets uploaded yet
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Upload posters, flyers, banners, or print-ready PDFs above.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {assets.map((a) => {
              const mime = a.versions[0]?.mimeType ?? "";
              const size = a.versions[0]?.sizeBytes ?? null;
              const uploader = a.versions[0]?.uploadedBy?.name ?? "Unknown";
              const isImage =
                mime.startsWith("image/") ||
                /\.(png|jpe?g|webp|svg)$/i.test(a.externalUrl ?? "");
              return (
                <div
                  key={a.id}
                  className="flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
                >
                  <div className="flex h-48 items-center justify-center bg-slate-50 p-2">
                    {a.externalUrl && isImage ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={a.externalUrl}
                        alt={a.name}
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      <FaFileLines className="h-12 w-12 text-slate-300" />
                    )}
                  </div>
                  <div className="space-y-1.5 border-t border-slate-100 p-4">
                    <div className="truncate text-sm font-bold text-slate-900">
                      {a.name}
                    </div>
                    <div className="text-xs text-slate-500">
                      {a.client?.company ?? "Agency"} · {uploader} ·{" "}
                      {formatBytes(size)}
                    </div>
                    {a.externalUrl && (
                      <a
                        href={a.externalUrl}
                        target="_blank"
                        rel="noreferrer"
                        download
                        className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-100"
                      >
                        <FaDownload className="h-3 w-3" />
                        Preview / Download
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
