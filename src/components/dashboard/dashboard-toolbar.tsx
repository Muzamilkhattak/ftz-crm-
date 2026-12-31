"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FaCalendarDays, FaPlus } from "react-icons/fa6";
import {
  ColorSelect,
  DirectionFillLink,
  LetterRoll,
  SelectionHopTabs,
  SplitButton,
  ArrowRelay,
} from "@/components/ui/interactive-effects";

const VIEW_TABS = [
  { id: "overview", label: "Overview" },
  { id: "week", label: "This Week" },
  { id: "month", label: "This Month" },
  { id: "quarter", label: "Quarter" },
];

export function DashboardToolbar() {
  const router = useRouter();
  const [period, setPeriod] = useState("quarter");

  return (
    <div className="flex flex-wrap items-center gap-3">
      {/* Selection Hop tabs */}
      <SelectionHopTabs
        items={VIEW_TABS}
        value={period}
        onChange={(id) => {
          setPeriod(id);
          window.dispatchEvent(
            new CustomEvent("crm:dashboard-period", { detail: { period: id } }),
          );
        }}
      />

      {/* Color Select theme switcher */}
      <ColorSelect />

      {/* Split Button with Direction Fill + Letter Roll + Arrow Relay */}
      <SplitButton
        label="This Quarter"
        icon={<FaCalendarDays className="h-4 w-4" />}
        options={[
          {
            label: "This Week",
            description: "Last 7 days metrics",
            onSelect: () => setPeriod("week"),
          },
          {
            label: "This Month",
            description: "Current month overview",
            onSelect: () => setPeriod("month"),
          },
          {
            label: "This Quarter",
            description: "Quarterly performance",
            onSelect: () => setPeriod("quarter"),
          },
          {
            label: "Open Reports",
            description: "Export PDF / Excel",
            onSelect: () => router.push("/reports"),
          },
        ]}
      />

      {/* Direction Fill + Letter Roll + Arrow Relay CTA */}
      <DirectionFillLink
        href="/tasks/new"
        className="group inline-flex items-center gap-2 rounded-xl border-2 border-[var(--fx-accent)] bg-white px-4 py-2.5 text-sm font-bold text-[var(--fx-accent)] shadow-sm"
      >
        <FaPlus className="h-3.5 w-3.5" />
        <LetterRoll text="New Task" />
        <ArrowRelay />
      </DirectionFillLink>
    </div>
  );
}
