"use client";

import { useState } from "react";
import {
  FaArrowTrendUp,
  FaBuilding,
  FaChartColumn,
  FaChevronDown,
  FaDollarSign,
  FaInbox,
  FaList,
  FaPlus,
  FaTableCellsLarge,
  FaUser,
} from "react-icons/fa6";
import { DealCard } from "./deal-card";

interface Deal {
  id: string;
  company: string;
  value: string;
  owner: { name: string; avatar?: string };
  logo?: string;
}

interface Stage {
  id: string;
  name: string;
  count: number;
  totalValue: string;
  deals: Deal[];
}

export function DealsPipeline({ stages = [] }: { stages?: Stage[] }) {
  const [view, setView] = useState<"board" | "list">("board");
  const [ownerFilter, setOwnerFilter] = useState("All");
  const [stageFilter, setStageFilter] = useState("All");
  const [valueFilter, setValueFilter] = useState("All");
  const [industryFilter, setIndustryFilter] = useState("All");

  if (!stages || stages.length === 0) {
    return (
      <div className="space-y-8">
        <h1 className="text-[36px] font-bold text-purple-600 flex items-center gap-3">
          <FaChartColumn className="w-9 h-9" />
          Deals Pipeline
        </h1>
        <div className="rounded-2xl border-2 border-blue-300 bg-blue-50 p-12 text-center shadow-lg">
          <FaInbox className="w-20 h-20 mx-auto mb-6 text-blue-400" />
          <p className="text-[24px] font-semibold text-blue-800">No deals data available</p>
          <p className="text-lg text-blue-600 mt-3">Create your first deal to get started!</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-[36px] font-bold text-purple-600 flex items-center gap-3">
          <FaChartColumn className="w-9 h-9" />
          Deals Pipeline
        </h1>
      </div>

      {/* Filters and View Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          {/* Owner Filter */}
          <div className="relative">
            <button className="inline-flex items-center gap-2 rounded-xl border-2 border-blue-600 bg-blue-50 px-5 py-3 text-base font-semibold text-blue-600 hover:bg-blue-100 transition-colors shadow-md">
              <FaUser className="w-4 h-4" />
              Owner: {ownerFilter}
              <FaChevronDown className="h-4 w-4" />
            </button>
          </div>

          {/* Stage Filter */}
          <div className="relative">
            <button className="inline-flex items-center gap-2 rounded-xl border-2 border-green-600 bg-green-50 px-5 py-3 text-base font-semibold text-green-600 hover:bg-green-100 transition-colors shadow-md">
              <FaArrowTrendUp className="w-4 h-4" />
              Stage: {stageFilter}
              <FaChevronDown className="h-4 w-4" />
            </button>
          </div>

          {/* Value Filter */}
          <div className="relative">
            <button className="inline-flex items-center gap-2 rounded-xl border-2 border-yellow-600 bg-yellow-50 px-5 py-3 text-base font-semibold text-yellow-600 hover:bg-yellow-100 transition-colors shadow-md">
              <FaDollarSign className="w-4 h-4" />
              Value: {valueFilter}
              <FaChevronDown className="h-4 w-4" />
            </button>
          </div>

          {/* Industry Filter */}
          <div className="relative">
            <button className="inline-flex items-center gap-2 rounded-xl border-2 border-purple-600 bg-purple-50 px-5 py-3 text-base font-semibold text-purple-600 hover:bg-purple-100 transition-colors shadow-md">
              <FaBuilding className="w-4 h-4" />
              Industry: {industryFilter}
              <FaChevronDown className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* View Toggle */}
          <div className="flex items-center rounded-xl border-2 border-gray-300 bg-white p-2 shadow-md">
            <button
              onClick={() => setView("board")}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-base font-semibold transition-all ${
                view === "board"
                  ? "bg-blue-600 text-white shadow-lg"
                  : "text-gray-600 hover:bg-gray-100"
              }`}
            >
              <FaTableCellsLarge className="h-4 w-4" />
              Board
            </button>
            <button
              onClick={() => setView("list")}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-base font-semibold transition-all ${
                view === "list"
                  ? "bg-blue-600 text-white shadow-lg"
                  : "text-gray-600 hover:bg-gray-100"
              }`}
            >
              <FaList className="h-4 w-4" />
              List
            </button>
          </div>

          {/* New Deal Button */}
          <button className="inline-flex items-center gap-2 rounded-xl bg-green-600 px-6 py-3.5 text-base font-bold text-white transition-all hover:bg-green-700 shadow-lg hover:shadow-xl active:scale-95">
            <FaPlus className="h-4 w-4" />
            New Deal
          </button>
        </div>
      </div>

      {/* Pipeline Board */}
      {view === "board" && (
        <div className="overflow-x-auto">
          <div className="flex gap-6 pb-6" style={{ minWidth: "fit-content" }}>
            {stages.map((stage, idx) => {
              const colors = ['blue', 'yellow', 'orange', 'green', 'purple'];
              const color = colors[idx % colors.length];
              
              return (
                <div key={stage.id} className="w-[320px] flex-shrink-0">
                  <div className={`mb-4 rounded-2xl border-2 border-${color}-600 bg-${color}-50 p-5 shadow-lg`}>
                    <div className="flex items-center justify-between">
                      <h3 className={`text-[20px] font-bold text-${color}-600`}>
                        {stage.name}
                      </h3>
                      <span className={`px-3 py-1 rounded-lg bg-${color}-100 text-base font-bold text-${color}-700`}>
                        {stage.count}
                      </span>
                    </div>
                    <p className={`mt-2 text-[18px] font-bold text-${color}-700`}>
                      💵 {stage.totalValue}
                    </p>
                  </div>

                  <div className="space-y-4">
                    {stage.deals.map((deal) => (
                      <DealCard key={deal.id} deal={deal} />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* List View */}
      {view === "list" && (
        <div className="rounded-2xl border-2 border-gray-300 bg-white p-6 shadow-lg">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b-2 border-gray-300">
                  <th className="pb-4 text-left text-base font-bold text-gray-700">
                    🏢 Company
                  </th>
                  <th className="pb-4 text-left text-base font-bold text-gray-700">
                    💰 Value
                  </th>
                  <th className="pb-4 text-left text-base font-bold text-gray-700">
                    📊 Stage
                  </th>
                  <th className="pb-4 text-left text-base font-bold text-gray-700">
                    👤 Owner
                  </th>
                </tr>
              </thead>
              <tbody>
                {stages.flatMap((stage) =>
                  stage.deals.map((deal) => (
                    <tr key={deal.id} className="border-b-2 border-gray-200 last:border-0 hover:bg-blue-50 transition-colors">
                      <td className="py-4 text-base font-semibold text-gray-800">{deal.company}</td>
                      <td className="py-4 text-base font-bold text-green-600">
                        {deal.value}
                      </td>
                      <td className="py-4">
                        <span className="px-3 py-1.5 rounded-lg bg-blue-100 text-base font-semibold text-blue-700">
                          {stage.name}
                        </span>
                      </td>
                      <td className="py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-600 text-base font-bold text-white shadow-md">
                            {deal.owner.name.charAt(0)}
                          </div>
                          <span className="text-base font-semibold text-gray-800">
                            {deal.owner.name}
                          </span>
                        </div>
                      </td>
                    </tr>
                  )),
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
