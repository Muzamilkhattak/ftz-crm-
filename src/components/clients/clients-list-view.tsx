"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  FaBriefcase,
  FaCalendarDays,
  FaEnvelope,
  FaFilter,
  FaMagnifyingGlass,
  FaPen,
  FaPhone,
  FaPlus,
  FaTrash,
  FaUser,
} from "react-icons/fa6";

export type ClientListItem = {
  id: string;
  company: string;
  status: "LEAD" | "ACTIVE" | "PAUSED" | "CLOSED";
  services: string[];
  industry: string | null;
  packageName: string | null;
  startDate: string | null;
  retainerAmount?: string | null;
  logoUrl: string | null;
  primaryContact: {
    name: string;
    email: string | null;
    phone: string | null;
  } | null;
};

const SERVICE_OPTIONS = [
  "SMM",
  "SEO",
  "Ads",
  "Web",
  "Video",
  "Graphic Design",
];

const STATUS_BADGE: Record<string, string> = {
  LEAD: "bg-blue-50 text-blue-700 border-blue-200",
  ACTIVE: "bg-emerald-50 text-emerald-700 border-emerald-200",
  PAUSED: "bg-amber-50 text-amber-700 border-amber-200",
  CLOSED: "bg-slate-100 text-slate-600 border-slate-200",
};

export function ClientsListView({
  clients,
  showFees,
  canEdit,
  addAction,
  editAction,
  deleteAction,
}: {
  clients: ClientListItem[];
  showFees: boolean;
  canEdit: boolean;
  addAction: (formData: FormData) => Promise<void>;
  editAction: (formData: FormData) => Promise<void>;
  deleteAction: (formData: FormData) => Promise<void>;
}) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [serviceFilter, setServiceFilter] = useState("ALL");
  const [showAddForm, setShowAddForm] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clients.filter((c) => {
      if (statusFilter !== "ALL" && c.status !== statusFilter) return false;
      if (serviceFilter !== "ALL" && !c.services.includes(serviceFilter)) {
        return false;
      }
      if (!q) return true;
      return (
        c.company.toLowerCase().includes(q) ||
        (c.industry ?? "").toLowerCase().includes(q) ||
        (c.packageName ?? "").toLowerCase().includes(q) ||
        (c.primaryContact?.name ?? "").toLowerCase().includes(q) ||
        (c.primaryContact?.email ?? "").toLowerCase().includes(q)
      );
    });
  }, [clients, search, statusFilter, serviceFilter]);

  const activeCount = clients.filter((c) => c.status === "ACTIVE").length;
  const leadCount = clients.filter((c) => c.status === "LEAD").length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-3 text-3xl font-bold text-slate-900 dark:text-white">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-white shadow-md">
              <FaBriefcase className="h-5 w-5" />
            </span>
            Clients
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage client profiles, packages, brand assets, and folders
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-center shadow-sm">
            <div className="text-[11px] font-semibold uppercase text-slate-500">
              Total
            </div>
            <div className="text-xl font-bold text-slate-900 tabular-nums">
              {clients.length}
            </div>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-center shadow-sm">
            <div className="text-[11px] font-semibold uppercase text-emerald-700">
              Active
            </div>
            <div className="text-xl font-bold text-emerald-700 tabular-nums">
              {activeCount}
            </div>
          </div>
          <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-center shadow-sm">
            <div className="text-[11px] font-semibold uppercase text-blue-700">
              Leads
            </div>
            <div className="text-xl font-bold text-blue-700 tabular-nums">
              {leadCount}
            </div>
          </div>
          {canEdit && (
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-bold text-white shadow-md transition-all hover:bg-blue-700 active:scale-95"
            >
              <FaPlus className="h-4 w-4" />
              {showAddForm ? "Close Form" : "Add Client"}
            </button>
          )}
        </div>
      </div>

      {/* Add Client Form */}
      {canEdit && showAddForm && (
        <form
          id="add-client"
          action={addAction}
          className="space-y-5 rounded-2xl border-2 border-blue-200 bg-white p-6 shadow-md dark:border-slate-700 dark:bg-slate-800"
        >
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white">
            <FaPlus className="h-4 w-4 text-blue-600" />
            Add New Client
          </h2>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600">
                Company Name *
              </label>
              <input
                name="company"
                required
                placeholder="e.g. Crescent Foods"
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600">
                Industry
              </label>
              <input
                name="industry"
                placeholder="e.g. Food & Beverage"
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600">
                Package
              </label>
              <input
                name="packageName"
                placeholder="e.g. 360 Growth Retainer"
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600">
                Start Date
              </label>
              <input
                name="startDate"
                type="date"
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600">
                Status
              </label>
              <select
                name="status"
                defaultValue="LEAD"
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              >
                <option value="LEAD">Lead</option>
                <option value="ACTIVE">Active</option>
                <option value="PAUSED">Paused</option>
                <option value="CLOSED">Closed</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600">
                Client Logo (PNG/JPG/WEBP/SVG)
              </label>
              <input
                name="logoFile"
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                aria-label="Client logo image"
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs file:mr-2 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-blue-700"
              />
            </div>

            {showFees && (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600">
                  Monthly Retainer
                </label>
                <input
                  name="retainerAmount"
                  type="number"
                  step="0.01"
                  placeholder="e.g. 50000"
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>
            )}
          </div>

          {/* Primary Contact */}
          <div className="grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600">
                Primary Contact Name
              </label>
              <input
                name="contactName"
                placeholder="e.g. Ali Raza"
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600">
                Contact Email
              </label>
              <input
                name="contactEmail"
                type="email"
                placeholder="ali@client.com"
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600">
                Contact Phone
              </label>
              <input
                name="contactPhone"
                placeholder="+92 300 0000000"
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
              />
            </div>
          </div>

          {/* Services */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-slate-600">
              Services Provided
            </label>
            <div className="flex flex-wrap gap-2">
              {SERVICE_OPTIONS.map((svc) => (
                <label
                  key={svc}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium hover:border-blue-400 hover:bg-blue-50"
                >
                  <input
                    type="checkbox"
                    name="services"
                    value={svc}
                    className="h-4 w-4 rounded text-blue-600"
                  />
                  <span>{svc}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-bold text-white shadow-md hover:bg-blue-700"
            >
              <FaPlus className="h-3.5 w-3.5" />
              Save Client
            </button>
          </div>
        </form>
      )}

      {/* Search & Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="relative min-w-[220px] flex-1">
          <FaMagnifyingGlass className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by client name, industry, package, or contact..."
            className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 text-sm focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <FaFilter className="h-3.5 w-3.5 text-slate-400" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700"
          >
            <option value="ALL">All Statuses</option>
            <option value="LEAD">Lead</option>
            <option value="ACTIVE">Active</option>
            <option value="PAUSED">Paused</option>
            <option value="CLOSED">Closed</option>
          </select>

          <select
            value={serviceFilter}
            onChange={(e) => setServiceFilter(e.target.value)}
            aria-label="Filter by service"
            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700"
          >
            <option value="ALL">All Services</option>
            {SERVICE_OPTIONS.map((svc) => (
              <option key={svc} value={svc}>
                {svc}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Results */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <FaBriefcase className="mx-auto mb-3 h-10 w-10 text-slate-300" />
          <p className="text-base font-semibold text-slate-700">
            No matching clients found
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Try adjusting your search or filters.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((c) => (
            <div
              key={c.id}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-all hover:border-blue-300 hover:shadow-md"
            >
              <div className="space-y-3">
                <div className="flex items-start gap-4">
                  {/* Uncropped logo container (object-contain) */}
                  <Link
                    href={`/clients/${c.id}`}
                    className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-1.5"
                  >
                    {c.logoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={c.logoUrl}
                        alt={`${c.company} logo`}
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      <span className="text-xl font-bold text-blue-600">
                        {c.company.slice(0, 2).toUpperCase()}
                      </span>
                    )}
                  </Link>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <h2 className="truncate text-base font-bold text-slate-900">
                      <Link
                        href={`/clients/${c.id}`}
                        className="hover:text-blue-600 hover:underline"
                      >
                        {c.company}
                      </Link>
                    </h2>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                          STATUS_BADGE[c.status] ?? STATUS_BADGE.LEAD
                        }`}
                      >
                        {c.status}
                      </span>
                      {c.industry && (
                        <span className="truncate rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                          {c.industry}
                        </span>
                      )}
                    </div>
                    {c.packageName && (
                      <div className="truncate text-xs font-medium text-slate-600">
                        Package: {c.packageName}
                      </div>
                    )}
                    {showFees && c.retainerAmount && (
                      <div className="text-xs font-bold text-blue-700 tabular-nums">
                        Retainer: {c.retainerAmount}
                      </div>
                    )}
                  </div>
                </div>

                {/* Primary Contact & Start Date */}
                <div className="space-y-1 border-t border-slate-100 pt-2.5 text-xs text-slate-600">
                  {c.primaryContact && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                        <FaUser className="h-3 w-3 text-slate-400" />
                        {c.primaryContact.name}
                      </span>
                      {c.primaryContact.email && (
                        <span className="inline-flex items-center gap-1 truncate">
                          <FaEnvelope className="h-3 w-3 text-slate-400" />
                          {c.primaryContact.email}
                        </span>
                      )}
                      {c.primaryContact.phone && (
                        <span className="inline-flex items-center gap-1">
                          <FaPhone className="h-3 w-3 text-slate-400" />
                          {c.primaryContact.phone}
                        </span>
                      )}
                    </div>
                  )}
                  {c.startDate && (
                    <div className="inline-flex items-center gap-1 text-slate-500">
                      <FaCalendarDays className="h-3 w-3 text-slate-400" />
                      Started {c.startDate}
                    </div>
                  )}
                </div>

                {/* Services */}
                <div className="flex flex-wrap gap-1.5">
                  {c.services.length > 0 ? (
                    c.services.map((svc) => (
                      <span
                        key={svc}
                        className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                      >
                        {svc}
                      </span>
                    ))
                  ) : (
                    <span className="text-[11px] text-slate-400">
                      No services assigned
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                <Link
                  href={`/clients/${c.id}`}
                  className="text-xs font-bold text-blue-600 hover:underline"
                >
                  Open client workspace →
                </Link>

                {canEdit && (
                  <details className="relative text-xs">
                    <summary className="inline-flex cursor-pointer list-none items-center gap-1 rounded-lg px-2 py-1 font-semibold text-slate-600 hover:bg-slate-100">
                      <FaPen className="h-3 w-3" />
                      Edit
                    </summary>
                    <div className="mt-2 w-72 space-y-2.5 rounded-xl border border-slate-200 bg-white p-3 shadow-lg">
                      <form action={editAction} className="space-y-2">
                        <input type="hidden" name="clientId" value={c.id} />
                        <input
                          name="company"
                          defaultValue={c.company}
                          required
                          className="h-8 w-full rounded-lg border border-slate-200 px-2.5 text-xs"
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            name="industry"
                            defaultValue={c.industry ?? ""}
                            placeholder="Industry"
                            className="h-8 rounded-lg border border-slate-200 px-2 text-xs"
                          />
                          <input
                            name="packageName"
                            defaultValue={c.packageName ?? ""}
                            placeholder="Package"
                            className="h-8 rounded-lg border border-slate-200 px-2 text-xs"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <select
                            name="status"
                            defaultValue={c.status}
                            className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs"
                          >
                            <option value="LEAD">Lead</option>
                            <option value="ACTIVE">Active</option>
                            <option value="PAUSED">Paused</option>
                            <option value="CLOSED">Closed</option>
                          </select>
                          <input
                            name="startDate"
                            type="date"
                            defaultValue={c.startDate ?? ""}
                            className="h-8 rounded-lg border border-slate-200 px-2 text-xs"
                          />
                        </div>
                        {showFees && (
                          <input
                            name="retainerAmount"
                            defaultValue={c.retainerAmount ?? ""}
                            placeholder="Retainer"
                            className="h-8 w-full rounded-lg border border-slate-200 px-2 text-xs"
                          />
                        )}
                        <input
                          name="logoFile"
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/svg+xml"
                          className="w-full text-[11px]"
                        />
                        <button
                          type="submit"
                          className="w-full rounded-lg bg-blue-600 py-1.5 text-xs font-bold text-white hover:bg-blue-700"
                        >
                          Save Changes
                        </button>
                      </form>
                      <form action={deleteAction}>
                        <input type="hidden" name="clientId" value={c.id} />
                        <button
                          type="submit"
                          className="inline-flex w-full items-center justify-center gap-1 rounded-lg border border-red-200 bg-red-50 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                        >
                          <FaTrash className="h-3 w-3" />
                          Delete Client
                        </button>
                      </form>
                    </div>
                  </details>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
