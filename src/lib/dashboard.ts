import type { Role } from "@/server/permissions";

export type DashboardWidgetKey =
  | "agency-on-time"
  | "active-clients"
  | "locked-tasks"
  | "proposal-pipeline"
  | "workload"
  | "pending-approvals"
  | "due-today"
  | "client-status"
  | "meetings"
  | "team-tasks"
  | "review-queue"
  | "changes-requested"
  | "today"
  | "this-week";

export type DashboardWidget = {
  key: DashboardWidgetKey;
  title: string;
};

const DASHBOARD_WIDGETS: Record<Role, DashboardWidget[]> = {
  ceo: [
    { key: "agency-on-time", title: "Agency on-time %" },
    { key: "locked-tasks", title: "Locked tasks" },
    { key: "workload", title: "Workload" },
    { key: "proposal-pipeline", title: "Proposal pipeline" },
    { key: "active-clients", title: "Active clients" },
  ],
  manager: [
    { key: "pending-approvals", title: "Pending approvals" },
    { key: "locked-tasks", title: "Locked tasks" },
    { key: "due-today", title: "Due today" },
    { key: "client-status", title: "Client status" },
    { key: "meetings", title: "Meetings" },
  ],
  team_lead: [
    { key: "team-tasks", title: "Team tasks" },
    { key: "review-queue", title: "Review queue" },
    { key: "workload", title: "Workload" },
  ],
  member: [
    { key: "locked-tasks", title: "Locked" },
    { key: "changes-requested", title: "Changes requested" },
    { key: "today", title: "Today" },
    { key: "this-week", title: "This week" },
    { key: "meetings", title: "Meetings" },
  ],
};

export function getDashboardWidgets(role: Role): DashboardWidget[] {
  return DASHBOARD_WIDGETS[role];
}
