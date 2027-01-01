import Link from "next/link";
import {
  FaArrowTrendUp,
  FaBell,
  FaBullseye,
  FaChartColumn,
  FaDollarSign,
  FaInbox,
  FaUsers,
} from "react-icons/fa6";
import { DashboardToolbar } from "./dashboard-toolbar";
import {
  ArrowRelay,
  DirectionFillLink,
  LetterRoll,
} from "@/components/ui/interactive-effects";
import { MetricCard } from "./metric-card";
import { RevenueChart } from "./revenue-chart";
import { DealsStageChart } from "./deals-stage-chart";
import { Chart3DRevenue } from "./3d-revenue-chart";
import { Chart3DPipelineFunnel } from "./3d-pipeline-funnel";
import { Chart3DDealsScatter } from "./3d-deals-scatter";
import { TasksWidget } from "./tasks-widget";
import { RecentDealsTable } from "./recent-deals-table";
import { OnboardingWidget } from "./onboarding-widget";
import type { DashboardDataMap } from "@/server/dashboard";
import type { Role } from "@/server/permissions";

export type DashboardNotification = {
  id: string;
  title: string;
  link: string;
  createdAt: Date;
  readAt: Date | null;
};

interface DashboardMetrics {
  revenue?: { value: string; change?: string };
  dealsWon?: { value: string; change?: string };
  newClients?: { value: string; change?: string };
  winRate?: { value: string; change?: string };
}

interface DashboardCharts {
  revenueData?: Array<{ month: string; revenue: number; previous: number }>;
  stagesData?: Array<{ stage: string; count: number; color: string }>;
  dealsData?: Array<{ id: string; name: string; value: number; probability: number; daysInStage: number; color: string }>;
}

interface TaskItem {
  id: string;
  title: string;
  status: "Done" | "Today" | "Tomorrow";
  statusColor: string;
}

interface DealItem {
  id: string;
  name: string;
  company: string;
  value: string;
  stage: string;
  stageColor: string;
  owner: { name: string; avatar?: string };
}

export function DashboardView({
  role,
  data = {},
  notifications = [],
  metrics = {},
  charts = {},
  tasks = [],
  deals = [],
}: {
  role: Role;
  data?: DashboardDataMap;
  notifications?: DashboardNotification[];
  metrics?: DashboardMetrics;
  charts?: DashboardCharts;
  tasks?: TaskItem[];
  deals?: DealItem[];
}) {
  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[36px] font-bold text-[var(--fx-accent)] flex items-center gap-3">
            <span className="fx-square-fill inline-flex rounded-xl bg-[var(--fx-accent-soft)] p-2.5 text-[var(--fx-accent)]">
              <FaChartColumn className="w-7 h-7" />
            </span>
            <LetterRoll text="Sales Dashboard" />
          </h1>
          <p className="mt-2 text-lg font-medium text-gray-600">Track your performance and key metrics</p>
        </div>
        <DashboardToolbar />
      </div>

      {/* Metrics Cards */}
      {role !== "member" && (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          <MetricCard
            title="Revenue"
            value={metrics.revenue?.value}
            change={
              metrics.revenue?.change
                ? {
                    value: metrics.revenue.change,
                    isPositive: !metrics.revenue.change.startsWith("-"),
                  }
                : undefined
            }
            icon={FaDollarSign}
            iconBg="bg-blue-100 dark:bg-blue-900/50"
          />
          <MetricCard
            title="Deals Won"
            value={metrics.dealsWon?.value}
            change={
              metrics.dealsWon?.change
                ? {
                    value: metrics.dealsWon.change,
                    isPositive: !metrics.dealsWon.change.startsWith("-"),
                  }
                : undefined
            }
            icon={FaBullseye}
            iconBg="bg-purple-100 dark:bg-purple-900/50"
          />
          <MetricCard
            title="New Clients"
            value={metrics.newClients?.value}
            change={
              metrics.newClients?.change
                ? {
                    value: metrics.newClients.change,
                    isPositive: !metrics.newClients.change.startsWith("-"),
                  }
                : undefined
            }
            icon={FaUsers}
            iconBg="bg-green-100 dark:bg-green-900/50"
          />
          <MetricCard
            title="Win Rate"
            value={metrics.winRate?.value}
            change={
              metrics.winRate?.change
                ? {
                    value: metrics.winRate.change,
                    isPositive: !metrics.winRate.change.startsWith("-"),
                  }
                : undefined
            }
            icon={FaArrowTrendUp}
            iconBg="bg-orange-100 dark:bg-orange-900/50"
          />
        </div>
      )}

      {/* Charts Row */}
      <div className="grid gap-6 lg:grid-cols-2">
        <RevenueChart data={charts.revenueData} />
        <DealsStageChart data={charts.stagesData} />
      </div>

      {/* 3D Visualizations Row 1 */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Chart3DRevenue data={charts.revenueData ?? []} />
        <Chart3DPipelineFunnel data={charts.stagesData ?? []} />
      </div>

      {/* 3D Deals Scatter */}
      <Chart3DDealsScatter data={charts.dealsData ?? []} />

      {/* Onboarding and Tasks Row */}
      <div className="grid gap-6 lg:grid-cols-2">
        <OnboardingWidget />
        <TasksWidget tasks={tasks} />
      </div>

      {/* Recent Deals Table */}
      <RecentDealsTable deals={deals} />

      {/* Notifications widget present across all role dashboards */}
      <section
        data-widget="notifications"
        className="group fx-tracing-outline rounded-2xl border-2 border-slate-200 bg-white p-8 shadow-lg"
      >
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-4">
            <div className="fx-square-fill rounded-xl bg-[var(--fx-accent-soft)] p-4 text-[var(--fx-accent)]">
              <FaBell className="h-7 w-7" />
            </div>
            <h2 className="text-[28px] font-bold text-[var(--fx-accent)]">
              Recent Notifications
            </h2>
          </div>
          <DirectionFillLink
            href="/notifications"
            className="group inline-flex items-center gap-2 rounded-xl border-2 border-[var(--fx-accent)] bg-white px-5 py-2.5 text-base font-bold text-[var(--fx-accent)] shadow-sm"
          >
            <LetterRoll text="View All" />
            <ArrowRelay />
          </DirectionFillLink>
        </div>

        {notifications.length === 0 ? (
          <div className="mt-4 rounded-2xl bg-blue-50 border-2 border-blue-200 p-8 text-center">
            <FaInbox className="w-14 h-14 mx-auto mb-4 text-blue-400" />
            <p className="text-lg font-semibold text-blue-600">
              All caught up! No new notifications.
            </p>
          </div>
        ) : (
          <ul className="mt-4 space-y-2">
            {notifications.map((n) => (
              <li
                key={n.id}
                className="flex items-center justify-between gap-4 p-4 rounded-xl border-2 border-gray-200 bg-white hover:bg-blue-50 hover:border-blue-400 transition-all"
              >
                <Link
                  href={n.link}
                  className={
                    n.readAt 
                      ? "flex-1 text-base font-medium text-gray-500 hover:text-gray-700 hover:underline" 
                      : "flex-1 text-base font-bold text-gray-900 hover:text-blue-600 hover:underline"
                  }
                >
                  {!n.readAt && "🔵 "}
                  {n.title}
                </Link>
                <span className="text-sm font-semibold text-gray-500 px-3 py-1 bg-gray-100 rounded-lg">
                  {n.createdAt.toISOString().slice(0, 10)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
