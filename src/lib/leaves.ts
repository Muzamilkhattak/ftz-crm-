export type LeaveTypeValue =
  | "SICK"
  | "CASUAL"
  | "ANNUAL"
  | "HALF_DAY"
  | "UNPAID"
  | "EMERGENCY"
  | "OTHER";

export type LeaveStatusValue = "PENDING" | "APPROVED" | "REJECTED";

export interface LeaveRecordItem {
  id: string;
  userId: string;
  userName: string;
  userJobTitle: string | null;
  userTeamName: string | null;
  type: LeaveTypeValue;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  daysCount: number;
  reason: string;
  status: LeaveStatusValue;
  decidedById: string | null;
  decidedByName: string | null;
  decidedAt: string | null;
  rejectionReason: string | null;
  createdAt: string;
}

export interface EmployeeLeaveLite {
  id: string;
  name: string;
  jobTitle: string | null;
  teamName: string | null;
  role: string;
}

export interface EmployeeLeaveSummary {
  userId: string;
  name: string;
  jobTitle: string;
  teamName: string;
  totalApprovedDays: number;
  totalRequests: number;
  pendingCount: number;
  pendingDays: number;
  rejectedCount: number;
  sickDays: number;
  casualDays: number;
  annualDays: number;
  halfDays: number;
  unpaidDays: number;
  emergencyDays: number;
  otherDays: number;
  onLeaveToday: boolean;
  lastLeaveDate: string | null;
}

export const LEAVE_TYPE_OPTIONS: {
  value: LeaveTypeValue;
  label: string;
  shortLabel: string;
  badgeClass: string;
}[] = [
  {
    value: "CASUAL",
    label: "Casual Leave",
    shortLabel: "Casual",
    badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
  },
  {
    value: "SICK",
    label: "Sick Leave",
    shortLabel: "Sick",
    badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
  },
  {
    value: "ANNUAL",
    label: "Annual Leave",
    shortLabel: "Annual",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  {
    value: "HALF_DAY",
    label: "Half Day",
    shortLabel: "Half Day",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
  },
  {
    value: "EMERGENCY",
    label: "Emergency Leave",
    shortLabel: "Emergency",
    badgeClass: "bg-orange-50 text-orange-800 border-orange-200",
  },
  {
    value: "UNPAID",
    label: "Unpaid Leave",
    shortLabel: "Unpaid",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
  },
  {
    value: "OTHER",
    label: "Other",
    shortLabel: "Other",
    badgeClass: "bg-purple-50 text-purple-700 border-purple-200",
  },
];

export const LEAVE_STATUS_META: Record<
  LeaveStatusValue,
  { label: string; badgeClass: string }
> = {
  PENDING: {
    label: "Pending",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-300",
  },
  APPROVED: {
    label: "Approved",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-300",
  },
  REJECTED: {
    label: "Rejected",
    badgeClass: "bg-red-50 text-red-700 border-red-300",
  },
};

export function getLeaveTypeMeta(type: string) {
  return (
    LEAVE_TYPE_OPTIONS.find((o) => o.value === type) ??
    LEAVE_TYPE_OPTIONS[LEAVE_TYPE_OPTIONS.length - 1]
  );
}

export function canApproveLeaves(role: string): boolean {
  return role === "ceo" || role === "manager";
}

export function canApplyForLeave(role: string): boolean {
  return role !== "ceo";
}

export function calculateLeaveDays(
  startDateIso: string,
  endDateIso: string,
  type: LeaveTypeValue,
): number {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(startDateIso) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(endDateIso)
  ) {
    throw new Error("Invalid leave dates");
  }
  const startMs = Date.parse(`${startDateIso}T00:00:00.000Z`);
  const endMs = Date.parse(`${endDateIso}T00:00:00.000Z`);
  if (Number.isNaN(startMs) || Number.isNaN(endMs)) {
    throw new Error("Invalid leave dates");
  }
  if (endMs < startMs) {
    throw new Error("End date cannot be before start date");
  }
  if (type === "HALF_DAY") {
    if (startDateIso !== endDateIso) {
      throw new Error("Half day leave must have the same start and end date");
    }
    return 0.5;
  }
  const diffDays = Math.round((endMs - startMs) / (24 * 60 * 60 * 1000)) + 1;
  if (diffDays > 60) {
    throw new Error("Single leave request cannot exceed 60 days");
  }
  return diffDays;
}

export function formatDaysLabel(days: number): string {
  if (days === 0.5) return "0.5 day";
  return `${days} day${days === 1 ? "" : "s"}`;
}

export function buildEmployeeLeaveSummaries(
  employees: EmployeeLeaveLite[],
  records: LeaveRecordItem[],
  year: number,
  todayIso: string,
): EmployeeLeaveSummary[] {
  const yearPrefix = `${year}-`;
  const map = new Map<string, EmployeeLeaveSummary>();

  for (const emp of employees) {
    map.set(emp.id, {
      userId: emp.id,
      name: emp.name,
      jobTitle: emp.jobTitle ?? emp.role.replaceAll("_", " "),
      teamName: emp.teamName ?? "—",
      totalApprovedDays: 0,
      totalRequests: 0,
      pendingCount: 0,
      pendingDays: 0,
      rejectedCount: 0,
      sickDays: 0,
      casualDays: 0,
      annualDays: 0,
      halfDays: 0,
      unpaidDays: 0,
      emergencyDays: 0,
      otherDays: 0,
      onLeaveToday: false,
      lastLeaveDate: null,
    });
  }

  for (const r of records) {
    const entry = map.get(r.userId);
    if (!entry) continue;

    // Check if employee is on approved leave today regardless of year filter
    if (
      r.status === "APPROVED" &&
      r.startDate <= todayIso &&
      r.endDate >= todayIso
    ) {
      entry.onLeaveToday = true;
    }

    if (!r.startDate.startsWith(yearPrefix) && !r.endDate.startsWith(yearPrefix)) {
      continue;
    }

    entry.totalRequests += 1;
    if (!entry.lastLeaveDate || r.startDate > entry.lastLeaveDate) {
      entry.lastLeaveDate = r.startDate;
    }

    if (r.status === "PENDING") {
      entry.pendingCount += 1;
      entry.pendingDays += r.daysCount;
    } else if (r.status === "REJECTED") {
      entry.rejectedCount += 1;
    } else if (r.status === "APPROVED") {
      entry.totalApprovedDays += r.daysCount;
      switch (r.type) {
        case "SICK":
          entry.sickDays += r.daysCount;
          break;
        case "CASUAL":
          entry.casualDays += r.daysCount;
          break;
        case "ANNUAL":
          entry.annualDays += r.daysCount;
          break;
        case "HALF_DAY":
          entry.halfDays += r.daysCount;
          break;
        case "UNPAID":
          entry.unpaidDays += r.daysCount;
          break;
        case "EMERGENCY":
          entry.emergencyDays += r.daysCount;
          break;
        default:
          entry.otherDays += r.daysCount;
      }
    }
  }

  return Array.from(map.values()).sort(
    (a, b) =>
      Number(b.onLeaveToday) - Number(a.onLeaveToday) ||
      b.pendingCount - a.pendingCount ||
      b.totalApprovedDays - a.totalApprovedDays ||
      a.name.localeCompare(b.name),
  );
}

function csvEsc(value: string | number | null | undefined): string {
  const s = String(value ?? "");
  if (/[",\n\r]/.test(s)) {
    return `"${s.replaceAll('"', '""')}"`;
  }
  return s;
}

export function buildLeavesCsv(records: LeaveRecordItem[]): string {
  const header = [
    "Employee",
    "Job Title",
    "Department",
    "Leave Type",
    "Start Date",
    "End Date",
    "Days",
    "Status",
    "Reason",
    "Decided By",
    "Decision Note",
    "Applied At",
  ];
  const lines = [header.map(csvEsc).join(",")];
  for (const r of records) {
    lines.push(
      [
        r.userName,
        r.userJobTitle ?? "",
        r.userTeamName ?? "",
        getLeaveTypeMeta(r.type).label,
        r.startDate,
        r.endDate,
        r.daysCount,
        r.status,
        r.reason,
        r.decidedByName ?? "",
        r.rejectionReason ?? "",
        r.createdAt.slice(0, 10),
      ]
        .map(csvEsc)
        .join(","),
    );
  }
  return lines.join("\r\n");
}
