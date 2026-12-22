"use client";

import Link from "next/link";
import { useState } from "react";
import {
  FaCalendarDays,
  FaCommentDots,
  FaEllipsis,
  FaEnvelope,
  FaGlobe,
  FaLocationDot,
  FaPenToSquare,
  FaPhone,
  FaPlus,
  FaSquareCheck,
  FaVideo,
} from "react-icons/fa6";

type TabKey = "overview" | "interactions" | "deals" | "tasks" | "documents";

interface ClientDetailProps {
  client: {
    id: string;
    company: string;
    status: string;
    services: string[];
    email?: string;
    phone?: string;
    website?: string;
    location?: string;
    since?: string;
  };
  interactions?: Array<{
    id: string;
    type: "email" | "call" | "meeting" | "note";
    title: string;
    description: string;
    date: string;
    participants?: string[];
  }>;
  deals?: Array<{
    id: string;
    name: string;
    value: string;
    stage: string;
  }>;
  tasks?: Array<{
    id: string;
    title: string;
    status: string;
    dueAt?: Date | null;
  }>;
}

export function ClientDetailView({
  client,
  interactions = [],
  deals = [],
  tasks = [],
}: ClientDetailProps) {
  const [activeTab, setActiveTab] = useState<TabKey>("overview");

  const displayInteractions = interactions;

  const statusColor =
    client.status === "Active"
      ? "bg-green-100 text-green-700"
      : client.status === "Pending"
        ? "bg-yellow-100 text-yellow-700"
        : "bg-gray-100 text-gray-700";

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-[14px] text-[var(--muted-foreground)]">
        <Link href="/clients" className="hover:text-[var(--primary)]">
          Clients
        </Link>
        <span>/</span>
        <span className="text-[var(--foreground)]">{client.company}</span>
      </div>

      {/* Header Card */}
      <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-6">
        <div className="flex items-start justify-between">
          <div className="flex items-start gap-4">
            {/* Company Logo/Initial */}
            <div className="flex h-16 w-16 items-center justify-center rounded-[12px] bg-gradient-to-br from-blue-500 to-blue-600">
              <span className="text-[24px] font-bold text-white">
                {client.company.charAt(0)}
              </span>
            </div>

            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-[24px] font-semibold text-[var(--foreground)]">
                  {client.company}
                </h1>
                <span
                  className={`rounded-full px-3 py-1 text-[13px] font-medium ${statusColor}`}
                >
                  {client.status}
                </span>
              </div>
              <p className="mt-1 text-[14px] text-[var(--muted-foreground)]">
                Technology · Client since {client.since || "Apr 2024"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button className="inline-flex items-center gap-2 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-[14px] text-[var(--foreground)] hover:bg-[var(--surface-muted)]">
              <FaPenToSquare className="h-4 w-4" />
              Edit
            </button>
            <button className="inline-flex items-center gap-2 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-[14px] text-[var(--foreground)] hover:bg-[var(--surface-muted)]">
              <FaCalendarDays className="h-4 w-4" />
              Add Activity
            </button>
            <button className="inline-flex items-center gap-2 rounded-[8px] bg-[var(--primary)] px-4 py-2 text-[14px] font-medium text-white hover:bg-[var(--primary-hover)]">
              <FaPlus className="h-4 w-4" />
              New Deal
            </button>
            <button className="inline-flex h-10 w-10 items-center justify-center rounded-[8px] border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-muted)]">
              <FaEllipsis className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-[var(--border)]">
        {[
          { key: "overview" as const, label: "Overview" },
          { key: "interactions" as const, label: "Interactions (3)" },
          { key: "deals" as const, label: "Deals (3)" },
          { key: "tasks" as const, label: "Tasks" },
          { key: "documents" as const, label: "Documents" },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`border-b-2 px-4 py-3 text-[14px] font-medium transition-colors ${
              activeTab === tab.key
                ? "border-[var(--primary)] text-[var(--primary)]"
                : "border-transparent text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content Area */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Main Content (2/3 width) */}
        <div className="lg:col-span-2">
          {activeTab === "overview" && (
            <div className="space-y-6">
              {/* Client Details */}
              <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5">
                <h3 className="mb-4 text-[16px] font-semibold">Client Details</h3>
                <div className="space-y-3">
                  {client.email && (
                    <div className="flex items-center gap-3">
                      <FaEnvelope className="h-4 w-4 text-[var(--muted-foreground)]" />
                      <div>
                        <p className="text-[13px] text-[var(--muted-foreground)]">Email</p>
                        <p className="text-[14px] text-[var(--foreground)]">
                          {client.email}
                        </p>
                      </div>
                    </div>
                  )}
                  {client.phone && (
                    <div className="flex items-center gap-3">
                      <FaPhone className="h-4 w-4 text-[var(--muted-foreground)]" />
                      <div>
                        <p className="text-[13px] text-[var(--muted-foreground)]">Phone</p>
                        <p className="text-[14px] text-[var(--foreground)]">
                          {client.phone}
                        </p>
                      </div>
                    </div>
                  )}
                  {client.website && (
                    <div className="flex items-center gap-3">
                      <FaGlobe className="h-4 w-4 text-[var(--muted-foreground)]" />
                      <div>
                        <p className="text-[13px] text-[var(--muted-foreground)]">Website</p>
                        <a
                          href={client.website}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[14px] text-[var(--primary)] hover:underline"
                        >
                          {client.website}
                        </a>
                      </div>
                    </div>
                  )}
                  {client.location && (
                    <div className="flex items-center gap-3">
                      <FaLocationDot className="h-4 w-4 text-[var(--muted-foreground)]" />
                      <div>
                        <p className="text-[13px] text-[var(--muted-foreground)]">Location</p>
                        <p className="text-[14px] text-[var(--foreground)]">
                          {client.location}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Enterprise Badge */}
              <div className="rounded-[12px] border border-blue-200 bg-gradient-to-r from-blue-50 to-indigo-50 p-5">
                <div className="flex items-center gap-3">
                  <div className="rounded-[8px] bg-blue-100 p-2">
                    <FaSquareCheck className="h-5 w-5 text-blue-600" />
                  </div>
                  <div>
                    <p className="text-[14px] font-semibold text-[var(--foreground)]">
                      Enterprise
                    </p>
                    <p className="text-[13px] text-[var(--muted-foreground)]">Priority</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === "interactions" && (
            <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-[16px] font-semibold">Interaction Timeline</h3>
                <button className="text-[13px] font-medium text-[var(--primary)] hover:underline">
                  Show More ↓
                </button>
              </div>

              {displayInteractions.length === 0 ? (
                <p className="text-sm text-[var(--muted-foreground)]">No interactions recorded</p>
              ) : (
                <div className="space-y-4">
                  {displayInteractions.map((interaction) => {
                    const Icon =
                      interaction.type === "email"
                        ? FaEnvelope
                        : interaction.type === "call"
                          ? FaPhone
                          : interaction.type === "meeting"
                            ? FaVideo
                            : FaCommentDots;

                    const iconBg =
                      interaction.type === "email"
                        ? "bg-blue-100"
                        : interaction.type === "call"
                          ? "bg-green-100"
                          : interaction.type === "meeting"
                            ? "bg-purple-100"
                            : "bg-orange-100";

                    return (
                      <div key={interaction.id} className="flex gap-3">
                        <div className={`flex h-10 w-10 items-center justify-center rounded-full ${iconBg}`}>
                          <Icon className="h-5 w-5 text-[var(--primary)]" />
                        </div>
                        <div className="flex-1">
                          <div className="flex items-start justify-between">
                            <div>
                              <h4 className="text-[14px] font-semibold text-[var(--foreground)]">
                                {interaction.title}
                              </h4>
                              <p className="mt-1 text-[13px] text-[var(--muted-foreground)]">
                                {interaction.description}
                              </p>
                              {interaction.participants && interaction.participants.length > 0 && (
                                <p className="mt-1 text-[12px] text-[var(--muted-foreground)]">
                                  {interaction.participants.join(", ")}
                                </p>
                              )}
                            </div>
                            <span className="text-[13px] text-[var(--muted-foreground)]">
                              {interaction.date}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {(activeTab === "deals" || activeTab === "tasks" || activeTab === "documents") && (
            <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5">
              <p className="text-[14px] text-[var(--muted-foreground)]">
                {activeTab === "deals" && "Deals content will be displayed here."}
                {activeTab === "tasks" && "Tasks content will be displayed here."}
                {activeTab === "documents" && "Documents content will be displayed here."}
              </p>
            </div>
          )}
        </div>

        {/* Sidebar (1/3 width) */}
        <div className="space-y-6">
          {/* Notes Section */}
          <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-[16px] font-semibold">Notes</h3>
              <button className="text-[13px] font-medium text-[var(--primary)] hover:underline">
                + Add Note
              </button>
            </div>

            <div className="space-y-3">
              {/* Notes will be populated from data */}
              <p className="text-sm text-[var(--muted-foreground)]">No notes available</p>
            </div>
          </div>

          {/* Next Meeting */}
          <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5">
            <h3 className="mb-3 text-[16px] font-semibold">Next Meeting</h3>
            <div className="rounded-[8px] bg-blue-50 p-3">
              <p className="text-sm text-[var(--muted-foreground)]">No upcoming meetings</p>
            </div>
          </div>

          {/* Deal Details */}
          <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5">
            <h3 className="mb-4 text-[16px] font-semibold">Deal Details</h3>
            <button className="w-full rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-3 text-left hover:bg-[var(--surface-muted)]">
              <p className="text-[13px] text-[var(--muted-foreground)]">No deals available</p>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
