import type { ComponentType } from "react";
import { cn } from "@/lib/utils";

interface MetricCardProps {
  title: string;
  value?: string | number;
  change?: {
    value: string;
    isPositive: boolean;
  };
  icon: ComponentType<{ className?: string }>;
  iconBg?: string;
}

export function MetricCard({
  title,
  value,
  change,
  icon: Icon,
  iconBg = "bg-blue-100",
}: MetricCardProps) {
  return (
    <div className="group fx-tracing-outline rounded-2xl border-2 border-slate-200 bg-white p-6 shadow-lg transition-all hover:shadow-xl dark:border-slate-700 dark:bg-slate-800">
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <p className="text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            {title}
          </p>
          {value !== undefined ? (
            <>
              <p className="mt-3 text-4xl font-bold text-slate-900 dark:text-white">
                {value}
              </p>
              {change && (
                <div className="mt-3 flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-1.5 dark:bg-slate-700/50">
                  <span
                    className={cn(
                      "text-sm font-bold",
                      change.isPositive ? "text-green-600" : "text-red-600",
                    )}
                  >
                    {change.isPositive ? "↗" : "↘"} {change.value}
                  </span>
                  <span className="text-xs text-slate-500">vs last period</span>
                </div>
              )}
            </>
          ) : (
            <p className="mt-3 text-base font-medium text-slate-400">No data available</p>
          )}
        </div>
        <div className={cn("fx-square-fill rounded-xl p-4 shadow-md", iconBg)}>
          <Icon className="h-8 w-8 text-[var(--fx-accent)]" />
        </div>
      </div>
    </div>
  );
}
