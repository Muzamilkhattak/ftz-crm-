import {
  FaBuilding,
  FaCloudArrowUp,
  FaDownload,
  FaFileLines,
  FaFolder,
  FaShareNodes,
  FaUser,
} from "react-icons/fa6";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { db } from "@/server/db";
import { visibleDocumentsWhere } from "@/server/documents/folders";
import type { Role } from "@/server/permissions";
import { requireUser } from "@/server/require-user";
import { uploadDocumentAction } from "./actions";

export default async function DocumentsPage() {
  const { user } = await requireUser();
  const role = user.role as Role;
  const actor = { id: user.id, role };

  const [documents, clients, users, sharedNotifs] = await Promise.all([
    db.document.findMany({
      where: visibleDocumentsWhere(actor),
      include: {
        client: { select: { company: true } },
        versions: {
          orderBy: { versionNo: "desc" },
          take: 1,
          include: { uploadedBy: { select: { name: true } } },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    db.client.findMany({
      where: { deletedAt: null },
      select: { id: true, company: true },
      orderBy: { company: "asc" },
    }),
    db.user.findMany({
      where: { banned: false, id: { not: user.id } },
      select: { id: true, name: true, jobTitle: true, role: true },
      orderBy: { name: "asc" },
    }),
    db.notification.findMany({
      where: { userId: user.id, type: "DOCUMENT_SHARED" },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
  ]);

  return (
    <AppShell role={role} userName={user.name}>
      <div className="space-y-8">
        <h1 className="text-[36px] font-bold text-blue-600 flex items-center gap-3">
          <FaFileLines className="w-9 h-9" />
          Documents
        </h1>

        <form
          id="add-document"
          action={uploadDocumentAction}
          className="rounded-2xl border-2 border-purple-600 bg-white p-8 shadow-lg"
        >
          <h2 className="text-[28px] font-bold text-purple-600 mb-6 flex items-center gap-2">
            <FaCloudArrowUp className="w-7 h-7" />
            Upload New Document
          </h2>
          
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <label className="block text-sm font-semibold text-gray-700 mb-2 flex items-center gap-2">
                <FaFileLines className="w-4 h-4 text-blue-600" />
                Choose File
              </label>
              <input
                name="file"
                type="file"
                required
                aria-label="Upload document"
                className="w-full h-12 rounded-xl border-2 border-gray-300 bg-white px-4 py-2 text-base font-medium focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-200 transition-all file:mr-3 file:rounded-lg file:border-0 file:bg-blue-100 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-blue-700 hover:file:bg-blue-200"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2 flex items-center gap-2">
                <FaBuilding className="w-4 h-4 text-green-600" />
                Client
              </label>
              <select
                name="clientId"
                defaultValue=""
                className="w-full h-12 rounded-xl border-2 border-gray-300 bg-white px-4 text-base font-medium focus:border-green-600 focus:outline-none focus:ring-2 focus:ring-green-200 transition-all"
              >
                <option value="">General / All clients</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.company}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2 flex items-center gap-2">
                <FaFolder className="w-4 h-4 text-orange-600" />
                Folder
              </label>
              <select
                name="folder"
                defaultValue="docs"
                className="w-full h-12 rounded-xl border-2 border-gray-300 bg-white px-4 text-base font-medium focus:border-orange-600 focus:outline-none focus:ring-2 focus:ring-orange-200 transition-all"
              >
                <option value="docs">docs</option>
                <option value="media">media</option>
                <option value="assets">assets</option>
                <option value="printing">printing</option>
                <option value="reports">reports</option>
                <option value="content">content</option>
                <option value="General">General</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2 flex items-center gap-2">
                <FaUser className="w-4 h-4 text-purple-600" />
                Share With User
              </label>
              <select
                name="shareWithUserId"
                defaultValue=""
                className="w-full h-12 rounded-xl border-2 border-gray-300 bg-white px-4 text-base font-medium focus:border-purple-600 focus:outline-none focus:ring-2 focus:ring-purple-200 transition-all"
              >
                <option value="">Optional</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.jobTitle ?? u.role})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-end gap-3">
              {(role === "ceo" || role === "manager") && (
                <div className="flex-1">
                  <label className="block text-sm font-semibold text-gray-700 mb-2">🔒 Visibility</label>
                  <select
                    name="visibility"
                    defaultValue="TEAM"
                    aria-label="Document visibility"
                    className="w-full h-12 rounded-xl border-2 border-gray-300 bg-white px-4 text-base font-medium focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-200 transition-all"
                  >
                    <option value="TEAM">👥 Team</option>
                    <option value="MANAGEMENT">👔 Management</option>
                  </select>
                </div>
              )}
              <Button type="submit" size="lg" className="h-12 px-8 rounded-xl bg-purple-600 hover:bg-purple-700 text-base font-bold shadow-lg">
                <FaCloudArrowUp className="w-5 h-5 mr-2" />
                Upload
              </Button>
            </div>
          </div>
        </form>

        {sharedNotifs.length > 0 && (
          <section className="rounded-2xl border-2 border-blue-600 bg-blue-50 p-6 shadow-lg">
            <h2 className="text-[24px] font-bold text-blue-600 mb-4 flex items-center gap-2">
              <FaShareNodes className="w-6 h-6" />
              Shared With You ({sharedNotifs.length})
            </h2>
            <ul className="space-y-2">
              {sharedNotifs.map((n) => (
                <li key={n.id} className="flex items-center justify-between p-3 rounded-xl border-2 border-blue-200 bg-white hover:bg-blue-100 transition-colors">
                  <span className="text-base font-semibold text-gray-800">{n.title}</span>
                  <span className="text-sm font-semibold text-gray-600 px-3 py-1 bg-gray-100 rounded-lg">
                    {n.createdAt.toISOString().slice(0, 10)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {documents.length === 0 ? (
          <div className="rounded-2xl border-2 border-blue-300 bg-blue-50 p-12 text-center shadow-lg">
            <FaFileLines className="w-20 h-20 mx-auto mb-6 text-blue-400" />
            <p className="text-[24px] font-semibold text-blue-800">
              No documents uploaded yet
            </p>
            <p className="text-lg text-blue-600 mt-3">
              Upload your first document to get started!
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border-2 border-gray-300 bg-white shadow-lg">
            <table className="w-full text-left">
              <thead className="bg-gray-100 border-b-2 border-gray-300">
                <tr className="h-14">
                  <th className="px-6 text-base font-bold text-gray-700">📄 Document</th>
                  <th className="px-6 text-base font-bold text-gray-700">🏢 Client</th>
                  <th className="px-6 text-base font-bold text-gray-700">📁 Folder</th>
                  <th className="px-6 text-base font-bold text-gray-700">👤 Uploaded By</th>
                  <th className="px-6 text-base font-bold text-gray-700">🔒 Access</th>
                  <th className="px-6 text-base font-bold text-gray-700">🔗 File</th>
                </tr>
              </thead>
              <tbody>
                {documents.map((d) => (
                  <tr
                    key={d.id}
                    className="h-14 border-b-2 border-gray-200 last:border-b-0 hover:bg-blue-50 transition-colors"
                  >
                    <td className="px-6 text-base font-semibold text-gray-800">
                      <div className="flex items-center gap-3">
                        {d.externalUrl &&
                          /\.(png|jpe?g|webp|svg|gif)$/i.test(d.name) && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={d.externalUrl}
                              alt={d.name}
                              className="h-10 w-10 shrink-0 rounded-lg border border-gray-200 bg-gray-50 object-contain p-0.5"
                            />
                          )}
                        <span className="truncate">{d.name}</span>
                      </div>
                    </td>
                    <td className="px-6 text-base font-medium text-gray-700">{d.client?.company ?? "General"}</td>
                    <td className="px-6">
                      <span className="px-3 py-1 rounded-lg bg-orange-100 text-sm font-semibold text-orange-700">
                        {d.folder}
                      </span>
                    </td>
                    <td className="px-6 text-base font-medium text-gray-600">
                      {d.versions[0]?.uploadedBy?.name ?? "—"}
                    </td>
                    <td className="px-6">
                      <span className={`px-3 py-1 rounded-lg text-sm font-semibold ${
                        d.visibility === 'MANAGEMENT' 
                          ? 'bg-purple-100 text-purple-700' 
                          : 'bg-blue-100 text-blue-700'
                      }`}>
                        {d.visibility === 'MANAGEMENT' ? '👔 Management' : '👥 Team'}
                      </span>
                    </td>
                    <td className="px-6">
                      {d.externalUrl ? (
                        <a
                          href={d.externalUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-bold hover:bg-blue-700 transition-colors"
                        >
                          <FaDownload className="w-4 h-4" />
                          Download
                        </a>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppShell>
  );
}
