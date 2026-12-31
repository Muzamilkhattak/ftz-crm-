export type SocialContentType = "POST" | "REEL" | "EDIT" | "SHOOT";
export type SocialPriority = "LOW" | "NORMAL" | "HIGH" | "URGENT";

export type CreativeRoleGroup =
  | "designer"
  | "editor"
  | "videographer"
  | "smm"
  | "other";

export type TeamMemberLite = {
  id: string;
  name: string;
  jobTitle: string | null;
  role?: string;
};

export const SOCIAL_PLATFORMS = [
  "Instagram",
  "Facebook",
  "TikTok",
  "LinkedIn",
  "YouTube",
  "X",
] as const;

export const SOCIAL_TYPES: {
  value: SocialContentType;
  label: string;
  shortLabel: string;
  defaultRole: CreativeRoleGroup;
}[] = [
  {
    value: "POST",
    label: "Post / Graphic",
    shortLabel: "Post",
    defaultRole: "designer",
  },
  {
    value: "REEL",
    label: "Reel / Short Video",
    shortLabel: "Reel",
    defaultRole: "editor",
  },
  {
    value: "EDIT",
    label: "Video Edit",
    shortLabel: "Edit",
    defaultRole: "editor",
  },
  {
    value: "SHOOT",
    label: "Shoot / Footage",
    shortLabel: "Shoot",
    defaultRole: "videographer",
  },
];

export const SOCIAL_STAGE_OPTIONS = [
  { value: "POST_TASK", label: "Post Task" },
  { value: "EDITING", label: "Editing Phase" },
  { value: "PENDING_APPROVAL", label: "Pending Approval" },
  { value: "REVIEW", label: "In Review" },
  { value: "REVISION", label: "Revision" },
  { value: "APPROVED", label: "Approved" },
  { value: "PUBLISHED", label: "Published" },
] as const;

export const CREATIVE_ROLE_META: Record<
  CreativeRoleGroup,
  { label: string; shortLabel: string; chipClass: string }
> = {
  designer: {
    label: "Graphic Designers",
    shortLabel: "Designer",
    chipClass: "bg-pink-50 text-pink-700 border-pink-200",
  },
  editor: {
    label: "Video Editors",
    shortLabel: "Editor",
    chipClass: "bg-purple-50 text-purple-700 border-purple-200",
  },
  videographer: {
    label: "Videographers",
    shortLabel: "Shoot Team",
    chipClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  smm: {
    label: "Social Media Managers",
    shortLabel: "SMM",
    chipClass: "bg-blue-50 text-blue-700 border-blue-200",
  },
  other: {
    label: "Other Team Members",
    shortLabel: "Team",
    chipClass: "bg-slate-100 text-slate-700 border-slate-200",
  },
};

export function isSocialMediaManagerJob(
  jobTitle: string | null | undefined,
): boolean {
  const jt = (jobTitle ?? "").toLowerCase();
  return (
    jt.includes("social") ||
    jt.includes("smm") ||
    jt.includes("content manager") ||
    jt.includes("content lead")
  );
}

export function isSocialOrManagement(user: {
  role: string;
  jobTitle?: string | null;
}): boolean {
  return (
    user.role === "ceo" ||
    user.role === "manager" ||
    user.role === "team_lead" ||
    isSocialMediaManagerJob(user.jobTitle)
  );
}

export function classifyCreativeRole(
  jobTitle: string | null | undefined,
): CreativeRoleGroup {
  const jt = (jobTitle ?? "").toLowerCase();
  if (
    jt.includes("editor") ||
    jt.includes("editing") ||
    jt.includes("motion") ||
    jt.includes("reel")
  ) {
    return "editor";
  }
  if (
    jt.includes("design") ||
    jt.includes("graphic") ||
    jt.includes("creative") ||
    jt.includes("illustrator")
  ) {
    return "designer";
  }
  if (
    jt.includes("videographer") ||
    jt.includes("camera") ||
    jt.includes("shoot") ||
    jt.includes("photo") ||
    jt.includes("dop")
  ) {
    return "videographer";
  }
  if (isSocialMediaManagerJob(jobTitle) || jt.includes("copywriter")) {
    return "smm";
  }
  return "other";
}

export function groupUsersByCreativeRole(users: TeamMemberLite[]) {
  const groups: Record<CreativeRoleGroup, TeamMemberLite[]> = {
    designer: [],
    editor: [],
    videographer: [],
    smm: [],
    other: [],
  };
  for (const u of users) {
    groups[classifyCreativeRole(u.jobTitle)].push(u);
  }
  return groups;
}

export function formatMonthKey(year: number, monthZeroIndexed: number): string {
  const m = String(monthZeroIndexed + 1).padStart(2, "0");
  return `${year}-${m}`;
}

export function parseMonthKey(
  monthKey: string | null | undefined,
  fallback = new Date(),
): { year: number; month: number } {
  if (monthKey && /^\d{4}-\d{2}$/.test(monthKey)) {
    const [yStr, mStr] = monthKey.split("-");
    const y = Number(yStr);
    const m = Number(mStr) - 1;
    if (y >= 2020 && y <= 2100 && m >= 0 && m <= 11) {
      return { year: y, month: m };
    }
  }
  return { year: fallback.getUTCFullYear(), month: fallback.getUTCMonth() };
}

export function getMonthLabel(year: number, monthZeroIndexed: number): string {
  return new Date(Date.UTC(year, monthZeroIndexed, 1)).toLocaleDateString(
    "en-US",
    {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    },
  );
}

export function daysInMonthUTC(year: number, monthZeroIndexed: number): number {
  return new Date(Date.UTC(year, monthZeroIndexed + 1, 0)).getUTCDate();
}

export function shiftMonthKey(
  year: number,
  monthZeroIndexed: number,
  delta: number,
): { year: number; month: number } {
  const d = new Date(Date.UTC(year, monthZeroIndexed + delta, 1));
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() };
}

export function normalizeSocialStage(raw: string | null | undefined): string {
  switch (raw) {
    case "POST_TASK":
      return "POST_TASK";
    case "EDITING":
      return "EDITING";
    case "REVIEW":
    case "PENDING_APPROVAL":
      return raw;
    case "REVISION":
    case "CHANGES_REQUESTED":
      return "REVISION";
    case "APPROVED":
      return "APPROVED";
    case "PUBLISHED":
    case "COMPLETED":
      return "PUBLISHED";
    default:
      return "POST_TASK";
  }
}

export function stageLabel(raw: string | null | undefined): string {
  const val = raw ?? "POST_TASK";
  const match = SOCIAL_STAGE_OPTIONS.find((o) => o.value === val);
  if (match) return match.label;
  if (val === "DRAFT") return "Draft";
  if (val === "CHANGES_REQUESTED") return "Revision";
  return val.replaceAll("_", " ");
}

export type MonthlyTemplateId =
  | "standard_12_8"
  | "basic_8_4"
  | "daily_reels"
  | "weekday_mix";

export type MonthlyTemplateOption = {
  id: MonthlyTemplateId;
  name: string;
  description: string;
  posts: number;
  reels: number;
  shoots: number;
};

export const MONTHLY_TEMPLATES: MonthlyTemplateOption[] = [
  {
    id: "standard_12_8",
    name: "Standard (12 Posts + 8 Reels)",
    description: "5 items per week: graphics for Designer, reels for Editor",
    posts: 12,
    reels: 8,
    shoots: 1,
  },
  {
    id: "basic_8_4",
    name: "Starter (8 Posts + 4 Reels)",
    description: "3 items per week across Mon, Wed, Fri",
    posts: 8,
    reels: 4,
    shoots: 1,
  },
  {
    id: "daily_reels",
    name: "Daily Reels (20 Reels + 4 Posts)",
    description: "High-frequency short video schedule for Mon–Sat",
    posts: 4,
    reels: 20,
    shoots: 2,
  },
  {
    id: "weekday_mix",
    name: "Full Month (Mon–Sat Mix)",
    description: "Alternating Posts & Reels every working day",
    posts: 13,
    reels: 11,
    shoots: 2,
  },
];

export type GeneratedCalendarRow = {
  tempId: string;
  date: string; // YYYY-MM-DD
  title: string;
  type: SocialContentType;
  platform: string;
  assigneeId: string;
  priority: SocialPriority;
  brief: string;
};

function getWorkingDaysInMonth(
  year: number,
  monthZeroIndexed: number,
  includeSaturday = true,
): string[] {
  const count = daysInMonthUTC(year, monthZeroIndexed);
  const out: string[] = [];
  for (let d = 1; d <= count; d++) {
    const dt = new Date(Date.UTC(year, monthZeroIndexed, d));
    const dow = dt.getUTCDay(); // 0=Sun..6=Sat
    if (dow === 0) continue;
    if (!includeSaturday && dow === 6) continue;
    out.push(dt.toISOString().slice(0, 10));
  }
  return out;
}

export function generateMonthlyPlanRows(params: {
  year: number;
  month: number; // 0-indexed
  templateId: MonthlyTemplateId;
  clientName: string;
  theme?: string;
  platforms: string[];
  designerId: string;
  editorId: string;
  videographerId: string;
  defaultPriority?: SocialPriority;
}): GeneratedCalendarRow[] {
  const tpl =
    MONTHLY_TEMPLATES.find((t) => t.id === params.templateId) ??
    MONTHLY_TEMPLATES[0];
  const platforms =
    params.platforms.length > 0 ? params.platforms : ["Instagram"];
  const workingDays = getWorkingDaysInMonth(
    params.year,
    params.month,
    tpl.id !== "basic_8_4",
  );
  const prefix = params.theme?.trim()
    ? params.theme.trim()
    : params.clientName.trim() || "Brand";
  const priority = params.defaultPriority ?? "NORMAL";

  const rows: GeneratedCalendarRow[] = [];

  // Place shoot days near the start / mid-month
  for (let s = 0; s < tpl.shoots; s++) {
    const idx =
      s === 0 ? 0 : Math.min(workingDays.length - 1, Math.floor(workingDays.length / 2));
    const date = workingDays[idx] ?? `${formatMonthKey(params.year, params.month)}-01`;
    rows.push({
      tempId: `shoot-${s}-${date}`,
      date,
      title: `${prefix} Shoot Day #${s + 1}`,
      type: "SHOOT",
      platform: platforms[0],
      assigneeId: params.videographerId || params.editorId || params.designerId,
      priority: "HIGH",
      brief: `Capture raw video & photo footage for ${getMonthLabel(params.year, params.month)} content.`,
    });
  }

  // Spread posts + reels evenly across working days
  const totalDeliverables = tpl.posts + tpl.reels;
  const sequence: SocialContentType[] = [];
  let pLeft = tpl.posts;
  let rLeft = tpl.reels;
  while (pLeft > 0 || rLeft > 0) {
    if (pLeft > 0 && (rLeft === 0 || pLeft >= rLeft)) {
      sequence.push("POST");
      pLeft--;
    } else if (rLeft > 0) {
      sequence.push("REEL");
      rLeft--;
    }
  }

  let postNum = 0;
  let reelNum = 0;
  for (let i = 0; i < totalDeliverables; i++) {
    const dayIdx =
      totalDeliverables === 1
        ? 0
        : Math.min(
            workingDays.length - 1,
            Math.round((i * (workingDays.length - 1)) / (totalDeliverables - 1)),
          );
    const date =
      workingDays[dayIdx] ?? `${formatMonthKey(params.year, params.month)}-01`;
    const type = sequence[i];
    const platform = platforms[i % platforms.length];
    if (type === "POST") {
      postNum++;
      rows.push({
        tempId: `post-${postNum}-${date}`,
        date,
        title: `${prefix} Graphic Post #${postNum}`,
        type: "POST",
        platform,
        assigneeId: params.designerId,
        priority,
        brief: "Static post / carousel design ready for caption & publishing.",
      });
    } else {
      reelNum++;
      rows.push({
        tempId: `reel-${reelNum}-${date}`,
        date,
        title: `${prefix} Reel #${reelNum}`,
        type: "REEL",
        platform,
        assigneeId: params.editorId || params.designerId,
        priority,
        brief: "Short-form edited reel with subtitles, hook, and brand outro.",
      });
    }
  }

  return rows.sort((a, b) => a.date.localeCompare(b.date));
}

export function csvEscape(value: string | null | undefined): string {
  const s = String(value ?? "");
  if (/[",\n\r]/.test(s)) {
    return `"${s.replaceAll('"', '""')}"`;
  }
  return s;
}

export function buildSocialSheetCsv(
  rows: {
    dueAt: string;
    clientName: string | null;
    title: string;
    type: string;
    platform: string | null;
    assigneeName: string | null;
    assigneeJobTitle?: string | null;
    priority: string;
    postApprovalStatus: string;
    description: string | null;
    caption: string | null;
  }[],
): string {
  const header = [
    "Date",
    "Client",
    "Title / Deliverable",
    "Type",
    "Platform",
    "Assigned To",
    "Role",
    "Priority",
    "Stage",
    "Brief / Notes",
    "Caption",
  ];
  const lines = [header.map(csvEscape).join(",")];
  for (const r of rows) {
    lines.push(
      [
        r.dueAt.slice(0, 10),
        r.clientName ?? "General",
        r.title,
        r.type,
        r.platform ?? "",
        r.assigneeName ?? "Unassigned",
        r.assigneeJobTitle ?? "",
        r.priority,
        stageLabel(r.postApprovalStatus),
        r.description ?? "",
        r.caption ?? "",
      ]
        .map(csvEscape)
        .join(","),
    );
  }
  return lines.join("\r\n");
}
