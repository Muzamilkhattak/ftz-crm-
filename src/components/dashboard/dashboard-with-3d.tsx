'use client';

import { useRealtimeDashboard } from '@/lib/hooks/use-realtime-dashboard';
import { DashboardView } from './dashboard-view';
import type { Role } from '@/server/permissions';

export function DashboardWith3D({
  role,
  initialData,
  initialNotifications,
}: {
  role: Role;
  initialData?: Record<string, any>;
  initialNotifications?: any[];
}) {
  const { metrics, revenueData, pipelineData, dealsData, isLoading } =
    useRealtimeDashboard();

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="text-center">
          <div className="mb-4 inline-block">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-[var(--border)] border-t-[var(--primary)]" />
          </div>
          <p className="text-[var(--muted-foreground)]">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <DashboardView
      role={role}
      data={initialData}
      notifications={initialNotifications ?? []}
      metrics={metrics}
      charts={{
        revenueData,
        stagesData: pipelineData,
        dealsData,
      }}
      tasks={[]}
      deals={[]}
    />
  );
}
