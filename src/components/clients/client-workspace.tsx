"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  FaArrowLeft,
  FaBuilding,
  FaCalendarDays,
  FaChartColumn,
  FaChevronLeft,
  FaChevronRight,
  FaCloudArrowUp,
  FaDownload,
  FaEnvelope,
  FaFileLines,
  FaFilm,
  FaFolderOpen,
  FaImage,
  FaListCheck,
  FaPen,
  FaPhone,
  FaPlus,
  FaScissors,
  FaTrash,
  FaUser,
  FaVideo,
} from "react-icons/fa6";
import { getMonthCalendarDays } from "@/lib/task-views";

export type ClientTabKey =
  | "tasks"
  | "reports"
  | "progress"
  | "docs"
  | "media"
  | "assets"
  | "content-calendar";

export type ClientWorkspaceContact = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
};

export type ClientWorkspaceTask = {
  id: string;
  title: string;
  type: string;
  status: string;
  priority: string;
  dueAt: string | null;
  originalDueAt: string | null;
  firstSubmittedAt: string | null;
  revisionCount: number;
  assigneeName: string | null;
};

export type ClientWorkspaceFile = {
  id: string;
  name: string;
  folder: string;
  visibility: string;
  externalUrl: string | null;
  mimeType: string | null;
  sizeBytes: number | null;
  uploadedByName: string | null;
  createdAt: string;
};

export type ClientWorkspaceData = {
  id: string;
  company: string;
  status: string;
  services: string[];
  industry: string | null;
  packageName: string | null;
  startDate: string | null;
  retainerAmount: string | null;
  logoUrl: string | null;
  contacts: ClientWorkspaceContact[];
};

const TABS: {
  key: ClientTabKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { key: "tasks", label: "Tasks", icon: FaListCheck },
  { key: "reports", label: "Reports", icon: FaChartColumn },
  { key: "progress", label: "Progress", icon: FaBuilding },
  { key: "docs", label: "Docs", icon: FaFileLines },
  { key: "media", label: "Media", icon: FaFilm },
  { key: "assets", label: "Assets", icon: FaFolderOpen },
  { key: "content-calendar", label: "Content Calendar", icon: FaCalendarDays },
];

const STATUS_BADGE: Record<string, string> = {
  LEAD: "bg-blue-50 text-blue-700 border-blue-200",
  ACTIVE: "bg-emerald-50 text-emerald-700 border-emerald-200",
  PAUSED: "bg-amber-50 text-amber-700 border-amber-200",
  CLOSED: "bg-slate-100 text-slate-600 border-slate-200",
};

const TASK_STATUS_STYLE: Record<string, string> = {
  DRAFT: "bg-slate-100 text-slate-700",
  ASSIGNED: "bg-blue-100 text-blue-700",
  IN_PROGRESS: "bg-cyan-100 text-cyan-700",
  IN_REVIEW: "bg-purple-100 text-purple-700",
  CHANGES_REQUESTED: "bg-orange-100 text-orange-700",
  APPROVED: "bg-emerald-100 text-emerald-700",
  LOCKED: "bg-red-100 text-red-700",
  CANCELLED: "bg-slate-200 text-slate-600",
};

function formatBytes(bytes: number | null): string {
  if (!bytes) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function FolderSection({
  clientId,
  folder,
  title,
  description,
  files,
  showPreviews,
  isManagement,
  uploadAction,
}: {
  clientId: string;
  folder: "docs" | "media" | "assets";
  title: string;
  description: string;
  files: ClientWorkspaceFile[];
  showPreviews: boolean;
  isManagement: boolean;
  uploadAction: (formData: FormData) => Promise<void>;
}) {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-slate-900">{title}</h3>
          <p className="text-xs text-slate-500">{description}</p>
        </div>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600 tabular-nums">
          {files.length} file{files.length === 1 ? "" : "s"}
        </span>
      </div>

      {/* Upload Form */}
      <form
        action={uploadAction}
        className="flex flex-wrap items-end gap-3 rounded-xl border border-dashed border-blue-300 bg-blue-50/40 p-4"
      >
        <input type="hidden" name="clientId" value={clientId} />
        <input type="hidden" name="folder" value={folder} />
        <div className="min-w-[200px] flex-1">
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Upload to /{folder} (max 50 MB)
          </label>
          <input
            name="file"
            type="file"
            required
            className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs file:mr-2 file:rounded-md file:border-0 file:bg-blue-100 file:px-3 file:py-1 file:text-xs file:font-semibold file:text-blue-700"
          />
        </div>
        {isManagement && (
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Access
            </label>
            <select
              name="visibility"
              defaultValue="TEAM"
              className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium"
            >
              <option value="TEAM">Team</option>
              <option value="MANAGEMENT">Management Only</option>
            </select>
          </div>
        )}
        <button
          type="submit"
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-blue-600 px-4 text-xs font-bold text-white shadow-sm hover:bg-blue-700"
        >
          <FaCloudArrowUp className="h-4 w-4" />
          Upload
        </button>
      </form>

      {files.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-8 text-center text-sm text-slate-500">
          No files in /{folder} yet.
        </div>
      ) : showPreviews ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {files.map((f) => {
            const isImage =
              (f.mimeType ?? "").startsWith("image/") ||
              /\.(png|jpe?g|webp|svg|gif)$/i.test(f.name);
            const isVideo =
              (f.mimeType ?? "").startsWith("video/") ||
              /\.mp4$/i.test(f.name);
            return (
              <div
                key={f.id}
                className="flex flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
              >
                <div className="flex h-40 items-center justify-center bg-slate-50 p-2">
                  {f.externalUrl && isImage ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={f.externalUrl}
                      alt={f.name}
                      className="h-full w-full object-contain"
                    />
                  ) : f.externalUrl && isVideo ? (
                    <video
                      src={f.externalUrl}
                      controls
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <FaFileLines className="h-10 w-10 text-slate-300" />
                  )}
                </div>
                <div className="space-y-1.5 border-t border-slate-100 p-3">
                  <div className="truncate text-sm font-semibold text-slate-900">
                    {f.name}
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>
                      {f.uploadedByName ?? "Unknown"} · {formatBytes(f.sizeBytes)}
                    </span>
                    <span className="tabular-nums">{f.createdAt.slice(0, 10)}</span>
                  </div>
                  {f.externalUrl && (
                    <a
                      href={f.externalUrl}
                      target="_blank"
                      rel="noreferrer"
                      download
                      className="mt-1 inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 hover:underline"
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
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <tr className="h-10">
                <th className="px-4">File</th>
                <th className="px-4">Uploaded By</th>
                <th className="px-4">Size</th>
                <th className="px-4">Date</th>
                <th className="px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {files.map((f) => (
                <tr key={f.id} className="h-12 hover:bg-slate-50">
                  <td className="px-4 font-medium text-slate-900">{f.name}</td>
                  <td className="px-4 text-xs text-slate-600">
                    {f.uploadedByName ?? "—"}
                  </td>
                  <td className="px-4 text-xs tabular-nums text-slate-600">
                    {formatBytes(f.sizeBytes)}
                  </td>
                  <td className="px-4 text-xs tabular-nums text-slate-500">
                    {f.createdAt.slice(0, 10)}
                  </td>
                  <td className="px-4 text-right">
                    {f.externalUrl ? (
                      <a
                        href={f.externalUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-100"
                      >
                        <FaDownload className="h-3 w-3" />
                        Open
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
  );
}

export function ClientWorkspace({
  client,
  tasks,
  files,
  missedCount,
  initialTab,
  showFees,
  canEdit,
  isManagement,
  uploadFolderAction,
  addContactAction,
  deleteContactAction,
  editClientAction,
  deleteClientAction,
}: {
  client: ClientWorkspaceData;
  tasks: ClientWorkspaceTask[];
  files: ClientWorkspaceFile[];
  missedCount: number;
  initialTab: ClientTabKey;
  showFees: boolean;
  canEdit: boolean;
  isManagement: boolean;
  uploadFolderAction: (formData: FormData) => Promise<void>;
  addContactAction: (formData: FormData) => Promise<void>;
  deleteContactAction: (formData: FormData) => Promise<void>;
  editClientAction: (formData: FormData) => Promise<void>;
  deleteClientAction: (formData: FormData) => Promise<void>;
}) {
  const [tab, setTab] = useState<ClientTabKey>(initialTab);
  const [showEditPanel, setShowEditPanel] = useState(false);
  const today = useMemo(() => new Date(), []);
  const [calYear, setCalYear] = useState(today.getUTCFullYear());
  const [calMonth, setCalMonth] = useState(today.getUTCMonth());

  // KPI calculations
  const totalTasks = tasks.length;
  const approvedTasks = tasks.filter((t) => t.status === "APPROVED").length;
  const activeTasks = tasks.filter((t) =>
    ["ASSIGNED", "IN_PROGRESS", "IN_REVIEW", "CHANGES_REQUESTED"].includes(
      t.status,
    ),
  ).length;
  const overdueTasks = tasks.filter(
    (t) =>
      t.dueAt &&
      new Date(t.dueAt) < today &&
      !["APPROVED", "CANCELLED"].includes(t.status),
  ).length;
  const progressPct =
    totalTasks === 0 ? 0 : Math.round((approvedTasks / totalTasks) * 100);

  const dueCount = tasks.filter(
    (t) => t.originalDueAt !== null && t.status !== "DRAFT",
  ).length;
  const onTimeCount = tasks.filter(
    (t) =>
      t.firstSubmittedAt &&
      t.originalDueAt &&
      new Date(t.firstSubmittedAt) <= new Date(t.originalDueAt),
  ).length;
  const onTimePct =
    dueCount === 0 ? null : Math.round((onTimeCount / dueCount) * 100);
  const revisionRounds = tasks.reduce((s, t) => s + t.revisionCount, 0);

  // Folders
  const docsFiles = files.filter((f) => f.folder === "docs" || f.folder === "General");
  const mediaFiles = files.filter((f) => f.folder === "media" || f.folder === "content");
  const assetFiles = files.filter(
    (f) => f.folder === "assets" || f.folder === "Brand Assets",
  );

  // Content calendar
  const socialTasks = useMemo(
    () =>
      tasks.filter(
        (t) =>
          ["POST", "REEL", "EDIT", "SHOOT"].includes(t.type) && t.dueAt !== null,
      ),
    [tasks],
  );
  const calDays = useMemo(
    () => getMonthCalendarDays(calYear, calMonth),
    [calYear, calMonth],
  );
  const calMonthLabel = new Date(
    Date.UTC(calYear, calMonth, 1),
  ).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

  const statusBreakdown = [
    { key: "DRAFT", label: "Draft", color: "bg-slate-400" },
    { key: "ASSIGNED", label: "Assigned", color: "bg-blue-500" },
    { key: "IN_PROGRESS", label: "In Progress", color: "bg-cyan-500" },
    { key: "IN_REVIEW", label: "In Review", color: "bg-purple-500" },
    { key: "CHANGES_REQUESTED", label: "Changes Requested", color: "bg-orange-500" },
    { key: "APPROVED", label: "Approved", color: "bg-emerald-500" },
    { key: "LOCKED", label: "Locked", color: "bg-red-500" },
  ];

  return (
    <div className="space-y-6">
      <Link
        href="/clients"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-blue-600"
      >
        <FaArrowLeft className="h-3 w-3" />
        Back to Clients
      </Link>

      {/* Client Header Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:gap-5">
            {/* Uncropped Logo (object-contain) */}
            <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 p-2 sm:h-24 sm:w-24">
              {client.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={client.logoUrl}
                  alt={`${client.company} logo`}
                  className="h-full w-full object-contain"
                />
              ) : (
                <span className="text-2xl font-bold text-blue-600">
                  {client.company.slice(0, 2).toUpperCase()}
                </span>
              )}
            </div>

            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="break-words text-2xl font-bold text-slate-900 sm:text-3xl">
                  {client.company}
                </h1>
                <span
                  className={`rounded-full border px-3 py-0.5 text-xs font-semibold ${
                    STATUS_BADGE[client.status] ?? STATUS_BADGE.LEAD
                  }`}
                >
                  {client.status}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-slate-600">
                {client.industry && <span>Industry: {client.industry}</span>}
                {client.packageName && (
                  <span>Package: {client.packageName}</span>
                )}
                {client.startDate && (
                  <span className="inline-flex items-center gap-1">
                    <FaCalendarDays className="h-3 w-3 text-slate-400" />
                    Start: {client.startDate}
                  </span>
                )}
              </div>

              {client.services.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {client.services.map((svc) => (
                    <span
                      key={svc}
                      className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700"
                    >
                      {svc}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center lg:flex-col lg:items-end">
            {showFees && client.retainerAmount && (
              <div className="w-full rounded-xl border border-blue-200 bg-blue-50 px-5 py-3 text-left sm:w-auto lg:text-right">
                <div className="text-[11px] font-semibold uppercase text-blue-700">
                  Monthly Retainer
                </div>
                <div className="text-2xl font-bold tabular-nums text-blue-800">
                  {client.retainerAmount}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/tasks/new?clientId=${client.id}`}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 text-xs font-bold text-white shadow-sm hover:bg-blue-700"
              >
                <FaPlus className="h-3 w-3" />
                New Task
              </Link>
              {canEdit && (
                <>
                  <button
                    type="button"
                    onClick={() => setShowEditPanel((v) => !v)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <FaPen className="h-3 w-3" />
                    {showEditPanel ? "Close Edit" : "Edit Client"}
                  </button>
                  <form action={deleteClientAction}>
                    <input type="hidden" name="clientId" value={client.id} />
                    <button
                      type="submit"
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                    >
                      <FaTrash className="h-3 w-3" />
                      Delete
                    </button>
                  </form>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Inline Edit Client Panel */}
        {canEdit && showEditPanel && (
          <form
            action={editClientAction}
            className="mt-5 grid gap-3 rounded-xl border border-blue-200 bg-blue-50/40 p-4 sm:grid-cols-2 lg:grid-cols-4"
          >
            <input type="hidden" name="clientId" value={client.id} />
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-600">
                Company Name
              </label>
              <input
                name="company"
                defaultValue={client.company}
                required
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-600">
                Industry
              </label>
              <input
                name="industry"
                defaultValue={client.industry ?? ""}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-600">
                Package
              </label>
              <input
                name="packageName"
                defaultValue={client.packageName ?? ""}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-600">
                Start Date
              </label>
              <input
                name="startDate"
                type="date"
                defaultValue={client.startDate ?? ""}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-600">
                Status
              </label>
              <select
                name="status"
                defaultValue={client.status}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
              >
                <option value="LEAD">Lead</option>
                <option value="ACTIVE">Active</option>
                <option value="PAUSED">Paused</option>
                <option value="CLOSED">Closed</option>
              </select>
            </div>
            {showFees && (
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-600">
                  Monthly Retainer
                </label>
                <input
                  name="retainerAmount"
                  type="number"
                  step="0.01"
                  defaultValue={client.retainerAmount ?? ""}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs"
                />
              </div>
            )}
            <div className="space-y-1 sm:col-span-2">
              <label className="text-[11px] font-semibold text-slate-600">
                Replace Logo (uncropped preview)
              </label>
              <input
                name="logoFile"
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs file:mr-2 file:rounded-md file:border-0 file:bg-blue-100 file:px-2.5 file:py-1 file:text-[11px] file:font-semibold file:text-blue-700"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2 sm:col-span-2 lg:col-span-4">
              {["SMM", "SEO", "Ads", "Web", "Video", "Graphic Design"].map(
                (svc) => (
                  <label
                    key={svc}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium"
                  >
                    <input
                      type="checkbox"
                      name="services"
                      value={svc}
                      defaultChecked={client.services.includes(svc)}
                      className="h-3.5 w-3.5 rounded text-blue-600"
                    />
                    {svc}
                  </label>
                ),
              )}
              <button
                type="submit"
                className="ml-auto rounded-lg bg-blue-600 px-5 py-2 text-xs font-bold text-white hover:bg-blue-700"
              >
                Save Client
              </button>
            </div>
          </form>
        )}

        {/* Contacts Strip */}
        <div className="mt-5 border-t border-slate-100 pt-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Contacts ({client.contacts.length})
            </span>
          </div>
          <div className="flex flex-wrap gap-2.5">
            {client.contacts.map((ct) => (
              <div
                key={ct.id}
                className="inline-flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs"
              >
                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
                  <FaUser className="h-3 w-3 text-slate-400" />
                  {ct.name}
                </span>
                {ct.email && (
                  <span className="inline-flex items-center gap-1 text-slate-600">
                    <FaEnvelope className="h-3 w-3 text-slate-400" />
                    {ct.email}
                  </span>
                )}
                {ct.phone && (
                  <span className="inline-flex items-center gap-1 text-slate-600">
                    <FaPhone className="h-3 w-3 text-slate-400" />
                    {ct.phone}
                  </span>
                )}
                {canEdit && (
                  <form action={deleteContactAction}>
                    <input type="hidden" name="clientId" value={client.id} />
                    <input type="hidden" name="contactId" value={ct.id} />
                    <button
                      type="submit"
                      aria-label={`Remove ${ct.name}`}
                      className="text-red-500 hover:text-red-700"
                    >
                      <FaTrash className="h-3 w-3" />
                    </button>
                  </form>
                )}
              </div>
            ))}
            {client.contacts.length === 0 && (
              <span className="text-xs text-slate-400">No contacts added yet.</span>
            )}
          </div>

          {canEdit && (
            <form
              action={addContactAction}
              className="mt-3 flex flex-wrap items-center gap-2"
            >
              <input type="hidden" name="clientId" value={client.id} />
              <input
                name="name"
                required
                placeholder="Contact name"
                className="h-8 rounded-lg border border-slate-200 px-2.5 text-xs"
              />
              <input
                name="email"
                type="email"
                placeholder="Email"
                className="h-8 rounded-lg border border-slate-200 px-2.5 text-xs"
              />
              <input
                name="phone"
                placeholder="Phone"
                className="h-8 rounded-lg border border-slate-200 px-2.5 text-xs"
              />
              <button
                type="submit"
                className="inline-flex h-8 items-center gap-1 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <FaPlus className="h-3 w-3" />
                Add Contact
              </button>
            </form>
          )}
        </div>
      </div>

      {/* KPI Summary Strip + Always-Visible Progress Bar */}
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-xs font-medium text-slate-500">Total Tasks</div>
            <div className="mt-1 text-2xl font-bold tabular-nums text-slate-900">
              {totalTasks}
            </div>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 shadow-sm">
            <div className="text-xs font-medium text-emerald-700">Approved</div>
            <div className="mt-1 text-2xl font-bold tabular-nums text-emerald-700">
              {approvedTasks}
            </div>
          </div>
          <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 shadow-sm">
            <div className="text-xs font-medium text-blue-700">In Progress</div>
            <div className="mt-1 text-2xl font-bold tabular-nums text-blue-700">
              {activeTasks}
            </div>
          </div>
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 shadow-sm">
            <div className="text-xs font-medium text-red-700">Overdue</div>
            <div className="mt-1 text-2xl font-bold tabular-nums text-red-700">
              {overdueTasks}
            </div>
          </div>
          <div className="col-span-2 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:col-span-1">
            <div className="text-xs font-medium text-slate-500">On-Time Rate</div>
            <div className="mt-1 text-2xl font-bold tabular-nums text-blue-600">
              {onTimePct !== null ? `${onTimePct}%` : "—"}
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-700">
            <span>
              Delivery Progress ({approvedTasks} / {totalTasks} tasks approved)
            </span>
            <span className="tabular-nums text-blue-600">{progressPct}%</span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-blue-600 transition-all duration-500"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Responsive Scrollable Tabs */}
      <div className="flex flex-nowrap gap-1.5 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2 text-xs font-bold transition-all sm:text-sm ${
                active
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        {tab === "tasks" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                Client Tasks ({tasks.length})
              </h2>
              <Link
                href="/tasks/new"
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-700"
              >
                <FaPlus className="h-3 w-3" />
                New Task
              </Link>
            </div>
            {tasks.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">
                No tasks assigned for this client yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <tr className="h-10">
                      <th className="px-3">Title</th>
                      <th className="px-3">Type</th>
                      <th className="px-3">Assignee</th>
                      <th className="px-3">Due</th>
                      <th className="px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {tasks.map((t) => (
                      <tr key={t.id} className="h-12 hover:bg-slate-50">
                        <td className="px-3 font-medium">
                          <Link
                            href={`/tasks/${t.id}`}
                            className="text-slate-900 hover:text-blue-600 hover:underline"
                          >
                            {t.title}
                          </Link>
                        </td>
                        <td className="px-3 text-xs text-slate-600">{t.type}</td>
                        <td className="px-3 text-xs text-slate-600">
                          {t.assigneeName ?? "Unassigned"}
                        </td>
                        <td className="px-3 text-xs tabular-nums text-slate-600">
                          {t.dueAt ? t.dueAt.slice(0, 10) : "—"}
                        </td>
                        <td className="px-3">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              TASK_STATUS_STYLE[t.status] ??
                              "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {t.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {tab === "reports" && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900">
                Client Performance Report
              </h2>
              <Link
                href="/reports"
                className="text-xs font-bold text-blue-600 hover:underline"
              >
                Open Full Reports &amp; Exports →
              </Link>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="text-xs text-slate-500">Completion %</div>
                <div className="mt-1 text-2xl font-bold tabular-nums text-blue-600">
                  {progressPct}%
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="text-xs text-slate-500">On-Time %</div>
                <div className="mt-1 text-2xl font-bold tabular-nums text-emerald-600">
                  {onTimePct !== null ? `${onTimePct}%` : "—"}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="text-xs text-slate-500">Missed Deadlines</div>
                <div className="mt-1 text-2xl font-bold tabular-nums text-red-600">
                  {missedCount}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="text-xs text-slate-500">Revision Rounds</div>
                <div className="mt-1 text-2xl font-bold tabular-nums text-amber-600">
                  {revisionRounds}
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === "progress" && (
          <div className="space-y-6">
            <div>
              <div className="mb-2 flex items-center justify-between text-sm font-bold text-slate-800">
                <span>Overall Completion Progress</span>
                <span className="tabular-nums text-blue-600">{progressPct}%</span>
              </div>
              <div className="h-4 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-blue-600 transition-all duration-500"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <p className="mt-1.5 text-xs text-slate-500">
                {approvedTasks} of {totalTasks} tasks approved
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {statusBreakdown.map((s) => {
                const count = tasks.filter((t) => t.status === s.key).length;
                const pct =
                  totalTasks === 0 ? 0 : Math.round((count / totalTasks) * 100);
                return (
                  <div
                    key={s.key}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-4"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-600">
                        {s.label}
                      </span>
                      <span className="text-lg font-bold tabular-nums text-slate-900">
                        {count}
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        className={`h-full rounded-full ${s.color}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === "docs" && (
          <FolderSection
            clientId={client.id}
            folder="docs"
            title="Client Documents (/docs)"
            description="Briefs, contracts, PDFs, spreadsheets, and reports."
            files={docsFiles}
            showPreviews={false}
            isManagement={isManagement}
            uploadAction={uploadFolderAction}
          />
        )}

        {tab === "media" && (
          <FolderSection
            clientId={client.id}
            folder="media"
            title="Media Library (/media)"
            description="Reels, videos, photos, and social content media with inline previews."
            files={mediaFiles}
            showPreviews={true}
            isManagement={isManagement}
            uploadAction={uploadFolderAction}
          />
        )}

        {tab === "assets" && (
          <FolderSection
            clientId={client.id}
            folder="assets"
            title="Brand Assets (/assets)"
            description="Logos, brand kits, color guides, and reusable graphics."
            files={assetFiles}
            showPreviews={true}
            isManagement={isManagement}
            uploadAction={uploadFolderAction}
          />
        )}

        {tab === "content-calendar" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (calMonth === 0) {
                      setCalYear((y) => y - 1);
                      setCalMonth(11);
                    } else setCalMonth((m) => m - 1);
                  }}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 hover:bg-slate-100"
                >
                  <FaChevronLeft className="h-3.5 w-3.5" />
                </button>
                <span className="min-w-[140px] text-center text-sm font-bold">
                  {calMonthLabel}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (calMonth === 11) {
                      setCalYear((y) => y + 1);
                      setCalMonth(0);
                    } else setCalMonth((m) => m + 1);
                  }}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 hover:bg-slate-100"
                >
                  <FaChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/social-calendar?clientId=${client.id}&view=sheet`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100"
                >
                  Open Task Sheet
                </Link>
                <Link
                  href={`/social-calendar?clientId=${client.id}&view=calendar&builder=1`}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-700"
                >
                  Build Monthly Calendar →
                </Link>
              </div>
            </div>

            <div className="overflow-hidden rounded-xl border border-slate-200">
              <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50">
                {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
                  <div
                    key={d}
                    className="px-2 py-2 text-[11px] font-bold uppercase text-slate-500"
                  >
                    {d}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 divide-x divide-y divide-slate-200">
                {calDays.map((day) => {
                  const isoDay = day.toISOString().slice(0, 10);
                  const inMonth = day.getUTCMonth() === calMonth;
                  const dayItems = socialTasks.filter(
                    (t) => t.dueAt?.slice(0, 10) === isoDay,
                  );
                  return (
                    <div
                      key={isoDay}
                      className={`min-h-[92px] p-1.5 text-xs ${
                        inMonth ? "bg-white" : "bg-slate-50/70"
                      }`}
                    >
                      <div
                        className={`mb-1 text-[11px] font-semibold tabular-nums ${
                          inMonth ? "text-slate-700" : "text-slate-400"
                        }`}
                      >
                        {day.getUTCDate()}
                      </div>
                      <div className="space-y-1">
                        {dayItems.map((t) => {
                          const Icon =
                            t.type === "REEL"
                              ? FaFilm
                              : t.type === "EDIT"
                                ? FaScissors
                                : t.type === "SHOOT"
                                  ? FaVideo
                                  : FaImage;
                          return (
                            <Link
                              key={t.id}
                              href={`/tasks/${t.id}`}
                              className="flex items-center gap-1 truncate rounded-md border border-blue-200 bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700 hover:bg-blue-100"
                            >
                              <Icon className="h-2.5 w-2.5 shrink-0" />
                              <span className="truncate">{t.title}</span>
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
