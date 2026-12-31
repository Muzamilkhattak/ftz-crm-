import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { db } from "@/server/db";
import type { Role } from "@/server/permissions";

export function escapeHtml(value: string | number | null | undefined): string {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export interface MemberPerformanceRow {
  userId: string;
  name: string;
  jobTitle: string;
  totalAssigned: number;
  approved: number;
  inReview: number;
  overdue: number;
  onTimeCount: number;
  dueCheckedCount: number;
  onTimePct: number;
  revisions: number;
  misses: number;
  hoursLogged: number;
  score: number;
}

export interface ClientSummaryRow {
  clientId: string;
  company: string;
  totalTasks: number;
  approved: number;
  overdue: number;
  completionPct: number;
}

export interface MonthlyAnalytics {
  monthKey: string; // YYYY-MM
  monthLabel: string; // e.g. December 2026
  focusMemberName?: string | null;
  focusClientName?: string | null;
  focusClientId?: string | null;
  generatedAtPkt: string;
  isManagement: boolean;
  totals: {
    totalTasks: number;
    approved: number;
    inProgress: number;
    inReview: number;
    overdue: number;
    completionPct: number;
    onTimePct: number | null;
    totalRevisions: number;
    totalMisses: number;
    activeClients: number;
    totalHours: number;
    paidRevenue: number;
    openInvoicesTotal: number;
    acceptedProposals: number;
    totalProposals: number;
  };
  leaderboard: MemberPerformanceRow[];
  bestPerformer: MemberPerformanceRow | null;
  clients: ClientSummaryRow[];
  recommendations: string[];
  overdueHighlights: {
    id: string;
    title: string;
    assigneeName: string;
    clientName: string;
    dueDate: string;
  }[];
}

export function resolveMonthWindow(monthKey?: string | null): {
  monthKey: string;
  monthLabel: string;
  start: Date;
  end: Date;
} {
  const now = new Date();
  let year = now.getUTCFullYear();
  let month = now.getUTCMonth();
  if (monthKey && /^\d{4}-\d{2}$/.test(monthKey.trim())) {
    const [y, m] = monthKey.trim().split("-").map(Number);
    if (y >= 2020 && y <= 2100 && m >= 1 && m <= 12) {
      year = y;
      month = m - 1;
    }
  }
  const start = new Date(Date.UTC(year, month, 1, 0, 0, 0));
  const end = new Date(Date.UTC(year, month + 1, 1, 0, 0, 0));
  const normalizedKey = `${year}-${String(month + 1).padStart(2, "0")}`;
  const monthLabel = start.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  return { monthKey: normalizedKey, monthLabel, start, end };
}

export async function computeMonthlyAnalytics(
  actor: { id: string; role: Role },
  monthKey?: string | null,
  focusMember?: { id: string; name: string } | null,
  focusClient?: { id: string; company: string } | null,
): Promise<MonthlyAnalytics> {
  const { monthKey: mk, monthLabel, start, end } = resolveMonthWindow(monthKey);
  const now = new Date();
  const isManagement = actor.role === "ceo" || actor.role === "manager";

  const [tasks, users, timeEntries, misses, clientsCount, invoices, proposals] =
    await Promise.all([
      db.task.findMany({
        where: {
          status: { not: "CANCELLED" },
          OR: [
            { dueAt: { gte: start, lt: end } },
            { createdAt: { gte: start, lt: end } },
          ],
          ...(focusClient ? { clientId: focusClient.id } : {}),
          ...(focusMember
            ? { assigneeId: focusMember.id }
            : !focusClient && !isManagement
              ? {
                  OR: [
                    { assigneeId: actor.id },
                    { reviewerId: actor.id },
                    { createdById: actor.id },
                  ],
                }
              : {}),
        },
        select: {
          id: true,
          title: true,
          status: true,
          type: true,
          priority: true,
          dueAt: true,
          originalDueAt: true,
          firstSubmittedAt: true,
          revisionCount: true,
          assigneeId: true,
          clientId: true,
          assignee: { select: { id: true, name: true, jobTitle: true } },
          client: { select: { id: true, company: true } },
        },
      }),
      db.user.findMany({
        where: { banned: false },
        select: { id: true, name: true, jobTitle: true, role: true },
        orderBy: { name: "asc" },
      }),
      db.timeEntry.findMany({
        where: {
          startedAt: { gte: start, lt: end },
          duration: { not: null },
          ...(focusMember ? { userId: focusMember.id } : {}),
          ...(focusClient ? { clientId: focusClient.id } : {}),
        },
        select: { userId: true, duration: true },
      }),
      db.taskMiss.findMany({
        where: {
          lockedAt: { gte: start, lt: end },
          ...(focusMember ? { assigneeId: focusMember.id } : {}),
          ...(focusClient ? { task: { clientId: focusClient.id } } : {}),
        },
        select: { assigneeId: true },
      }),
      db.client.count({ where: { deletedAt: null, status: "ACTIVE" } }),
      isManagement
        ? db.invoice.findMany({
            where: {
              issueDate: { gte: start, lt: end },
              ...(focusClient ? { clientId: focusClient.id } : {}),
            },
            select: { status: true, total: true },
          })
        : Promise.resolve([]),
      isManagement
        ? db.proposal.findMany({
            where: {
              createdAt: { gte: start, lt: end },
              ...(focusClient ? { clientId: focusClient.id } : {}),
            },
            select: { status: true },
          })
        : Promise.resolve([]),
    ]);

  // Aggregate per-member performance
  const memberMap = new Map<string, MemberPerformanceRow>();
  for (const u of users) {
    memberMap.set(u.id, {
      userId: u.id,
      name: u.name,
      jobTitle: u.jobTitle ?? u.role.replaceAll("_", " "),
      totalAssigned: 0,
      approved: 0,
      inReview: 0,
      overdue: 0,
      onTimeCount: 0,
      dueCheckedCount: 0,
      onTimePct: 0,
      revisions: 0,
      misses: 0,
      hoursLogged: 0,
      score: 0,
    });
  }

  // Client summary map
  const clientMap = new Map<string, ClientSummaryRow>();

  let approved = 0;
  let inProgress = 0;
  let inReview = 0;
  let overdue = 0;
  let onTimeTotal = 0;
  let dueCheckedTotal = 0;
  let totalRevisions = 0;
  const overdueHighlights: MonthlyAnalytics["overdueHighlights"] = [];

  for (const t of tasks) {
    const isApproved = t.status === "APPROVED";
    const isOverdue = Boolean(
      t.dueAt && t.dueAt < now && !["APPROVED", "CANCELLED"].includes(t.status),
    );
    if (isApproved) approved++;
    if (t.status === "IN_PROGRESS" || t.status === "ASSIGNED") inProgress++;
    if (t.status === "IN_REVIEW") inReview++;
    if (isOverdue) {
      overdue++;
      overdueHighlights.push({
        id: t.id,
        title: t.title,
        assigneeName: t.assignee?.name ?? "Unassigned",
        clientName: t.client?.company ?? "Internal",
        dueDate: t.dueAt!.toISOString().slice(0, 10),
      });
    }
    totalRevisions += t.revisionCount;

    const checkedDue = Boolean(t.originalDueAt && t.firstSubmittedAt);
    const wasOnTime = Boolean(
      t.originalDueAt &&
        t.firstSubmittedAt &&
        t.firstSubmittedAt <= t.originalDueAt,
    );
    if (checkedDue) {
      dueCheckedTotal++;
      if (wasOnTime) onTimeTotal++;
    }

    if (t.assigneeId && memberMap.has(t.assigneeId)) {
      const m = memberMap.get(t.assigneeId)!;
      m.totalAssigned++;
      if (isApproved) m.approved++;
      if (t.status === "IN_REVIEW") m.inReview++;
      if (isOverdue) m.overdue++;
      if (checkedDue) {
        m.dueCheckedCount++;
        if (wasOnTime) m.onTimeCount++;
      }
      m.revisions += t.revisionCount;
    }

    if (t.clientId && t.client) {
      const c = clientMap.get(t.clientId) ?? {
        clientId: t.clientId,
        company: t.client.company,
        totalTasks: 0,
        approved: 0,
        overdue: 0,
        completionPct: 0,
      };
      c.totalTasks++;
      if (isApproved) c.approved++;
      if (isOverdue) c.overdue++;
      clientMap.set(t.clientId, c);
    }
  }

  let totalSeconds = 0;
  for (const te of timeEntries) {
    const secs = te.duration ?? 0;
    totalSeconds += secs;
    const m = memberMap.get(te.userId);
    if (m) m.hoursLogged += secs / 3600;
  }

  for (const ms of misses) {
    const m = memberMap.get(ms.assigneeId);
    if (m) m.misses++;
  }

  const leaderboard: MemberPerformanceRow[] = Array.from(memberMap.values())
    .filter((m) => m.totalAssigned > 0 || m.hoursLogged > 0)
    .map((m) => {
      const onTimePct =
        m.dueCheckedCount > 0
          ? Math.round((m.onTimeCount / m.dueCheckedCount) * 100)
          : m.approved > 0
            ? 100
            : 0;
      const hours = Math.round(m.hoursLogged * 10) / 10;
      // Weighted performance score: approvals (+12), completion (+10 max), on-time (+0.3/%), hours (+0.4/h), penalties for overdue/misses/revisions
      const completionRate =
        m.totalAssigned > 0 ? m.approved / m.totalAssigned : 0;
      const rawScore =
        m.approved * 12 +
        completionRate * 20 +
        onTimePct * 0.25 +
        Math.min(hours, 160) * 0.25 -
        m.overdue * 5 -
        m.misses * 8 -
        m.revisions * 1.5;
      return {
        ...m,
        onTimePct,
        hoursLogged: hours,
        score: Math.max(0, Math.round(rawScore * 10) / 10),
      };
    })
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.approved - a.approved ||
        b.onTimePct - a.onTimePct,
    );

  const clients = Array.from(clientMap.values())
    .map((c) => ({
      ...c,
      completionPct:
        c.totalTasks > 0 ? Math.round((c.approved / c.totalTasks) * 100) : 0,
    }))
    .sort((a, b) => b.totalTasks - a.totalTasks);

  let paidRevenue = 0;
  let openInvoicesTotal = 0;
  for (const inv of invoices) {
    const amt = Number(inv.total);
    if (inv.status === "PAID") paidRevenue += amt;
    else if (inv.status === "SENT" || inv.status === "OVERDUE" || inv.status === "PARTIAL") {
      openInvoicesTotal += amt;
    }
  }

  const totalTasks = tasks.length;
  const completionPct =
    totalTasks > 0 ? Math.round((approved / totalTasks) * 100) : 0;
  const onTimePct =
    dueCheckedTotal > 0 ? Math.round((onTimeTotal / dueCheckedTotal) * 100) : null;

  // Data-driven recommendations
  const recommendations: string[] = [];
  if (overdue > 0) {
    recommendations.push(
      `Clear **${overdue} overdue task${overdue === 1 ? "" : "s"}** immediately — prioritize reassigning or extending deadlines for ${overdueHighlights
        .slice(0, 3)
        .map((t) => `"${t.title}" (${t.assigneeName})`)
        .join(", ")}.`,
    );
  }
  if (inReview >= 3) {
    recommendations.push(
      `**${inReview} tasks are waiting in Review** — schedule a 20-minute review block with reviewers/team leads to unlock approvals and raise completion from ${completionPct}%.`,
    );
  }
  const highRev = leaderboard.filter((m) => m.revisions >= 3);
  if (highRev.length > 0) {
    recommendations.push(
      `Improve creative briefs for **${highRev.map((m) => m.name).join(", ")}** (high revision rounds this month) by attaching reference links and dimensions upfront.`,
    );
  }
  const laggingClients = clients.filter(
    (c) => c.totalTasks >= 2 && (c.overdue > 0 || c.completionPct < 50),
  );
  if (laggingClients.length > 0) {
    recommendations.push(
      `Focus delivery follow-up on **${laggingClients
        .slice(0, 3)
        .map((c) => `${c.company} (${c.completionPct}%)`)
        .join(", ")}** before month-end.`,
    );
  }
  if (openInvoicesTotal > 0 && isManagement) {
    recommendations.push(
      `Follow up on **${openInvoicesTotal.toLocaleString()}** in pending/unpaid invoices issued in ${monthLabel}.`,
    );
  }
  if (leaderboard[0]) {
    recommendations.push(
      `Recognize **${leaderboard[0].name}** as **Best Performer of ${monthLabel}** (${leaderboard[0].approved} approved, ${leaderboard[0].onTimePct}% on-time, score ${leaderboard[0].score}).`,
    );
  }
  if (recommendations.length === 0) {
    recommendations.push(
      `Work is on track! Keep logging time and assigning monthly deliverables early in the Social Calendar sheet.`,
    );
  }

  const labelParts = [focusClient?.company, focusMember?.name].filter(Boolean);
  const fullLabel =
    labelParts.length > 0 ? `${monthLabel} (${labelParts.join(" · ")})` : monthLabel;

  return {
    monthKey: mk,
    monthLabel: fullLabel,
    focusMemberName: focusMember?.name ?? null,
    focusClientName: focusClient?.company ?? null,
    focusClientId: focusClient?.id ?? null,
    generatedAtPkt: new Date().toLocaleString("en-PK", {
      timeZone: "Asia/Karachi",
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }),
    isManagement,
    totals: {
      totalTasks,
      approved,
      inProgress,
      inReview,
      overdue,
      completionPct,
      onTimePct,
      totalRevisions,
      totalMisses: misses.length,
      activeClients: clientsCount,
      totalHours: Math.round((totalSeconds / 3600) * 10) / 10,
      paidRevenue: Math.round(paidRevenue),
      openInvoicesTotal: Math.round(openInvoicesTotal),
      acceptedProposals: proposals.filter((p) => p.status === "ACCEPTED").length,
      totalProposals: proposals.length,
    },
    leaderboard,
    bestPerformer: leaderboard[0] ?? null,
    clients,
    recommendations,
    overdueHighlights: overdueHighlights.slice(0, 10),
  };
}

export function renderModernReportHtml(data: MonthlyAnalytics): string {
  const best = data.bestPerformer;
  const leaderboardRows = data.leaderboard
    .map(
      (m, idx) => `
      <tr>
        <td><strong>#${idx + 1}</strong></td>
        <td><strong>${escapeHtml(m.name)}</strong><div class="sub">${escapeHtml(m.jobTitle)}</div></td>
        <td>${m.totalAssigned}</td>
        <td class="ok">${m.approved}</td>
        <td class="${m.overdue > 0 ? "bad" : ""}">${m.overdue}</td>
        <td>${m.onTimePct}%</td>
        <td>${m.revisions}</td>
        <td>${m.hoursLogged}h</td>
        <td><span class="pill">${m.score}</span></td>
      </tr>`,
    )
    .join("");

  const clientRows = data.clients
    .map(
      (c) => `
      <tr>
        <td><strong>${escapeHtml(c.company)}</strong></td>
        <td>${c.totalTasks}</td>
        <td class="ok">${c.approved}</td>
        <td class="${c.overdue > 0 ? "bad" : ""}">${c.overdue}</td>
        <td>
          <div class="bar-wrap"><div class="bar" style="width:${c.completionPct}%"></div></div>
          <span class="sub">${c.completionPct}%</span>
        </td>
      </tr>`,
    )
    .join("");

  const recItems = data.recommendations
    .map((r) => `<li>${escapeHtml(r.replaceAll("**", ""))}</li>`)
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>FTZ Agency Monthly Report — ${escapeHtml(data.monthLabel)}</title>
<style>
  *{box-sizing:border-box}
  body{margin:0;padding:32px;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Inter,sans-serif;background:#f4f6fb;color:#0f172a;line-height:1.5}
  .page{max-width:980px;margin:0 auto;background:#fff;border-radius:18px;box-shadow:0 18px 48px rgba(15,23,42,.08);overflow:hidden}
  .hero{background:linear-gradient(135deg,#0f172a 0%,#1d4ed8 100%);color:#fff;padding:36px 40px;display:flex;justify-content:space-between;align-items:flex-end;gap:20px;flex-wrap:wrap}
  .hero h1{margin:0;font-size:28px;letter-spacing:-.02em}
  .hero .tag{font-size:12px;text-transform:uppercase;letter-spacing:.12em;opacity:.8;margin-bottom:6px;font-weight:700}
  .hero .meta{text-align:right;font-size:13px;opacity:.85}
  .print-btn{margin-top:12px;background:#fff;color:#1d4ed8;border:0;border-radius:10px;padding:8px 16px;font-weight:700;cursor:pointer;font-size:13px}
  .body{padding:32px 40px;display:grid;gap:28px}
  .kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:14px}
  .kpi{border:1px solid #e2e8f0;border-radius:14px;padding:16px;background:#f8fafc}
  .kpi .lbl{font-size:11px;font-weight:700;text-transform:uppercase;color:#64748b;letter-spacing:.05em}
  .kpi .val{font-size:28px;font-weight:800;margin-top:4px;color:#0f172a}
  .kpi.blue .val{color:#1d4ed8}.kpi.green .val{color:#059669}.kpi.red .val{color:#dc2626}
  .spotlight{background:linear-gradient(135deg,#fffbeb 0%,#fef3c7 100%);border:1px solid #fcd34d;border-radius:16px;padding:22px 24px;display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap}
  .spotlight h2{margin:0;font-size:20px;color:#92400e}
  .spotlight .score{background:#d97706;color:#fff;padding:10px 18px;border-radius:12px;font-weight:800;font-size:18px}
  h3{margin:0 0 12px;font-size:16px;font-weight:800;color:#0f172a}
  table{width:100%;border-collapse:collapse;font-size:13px;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden}
  th{background:#f1f5f9;text-align:left;padding:10px 12px;font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:#475569;border-bottom:1px solid #e2e8f0}
  td{padding:10px 12px;border-bottom:1px solid #f1f5f9}
  tr:last-child td{border-bottom:0}
  .sub{font-size:11px;color:#64748b}
  .ok{color:#059669;font-weight:700}.bad{color:#dc2626;font-weight:700}
  .pill{display:inline-block;background:#dbeafe;color:#1d4ed8;font-weight:800;padding:2px 10px;border-radius:999px;font-size:12px}
  .bar-wrap{width:110px;height:8px;background:#e2e8f0;border-radius:999px;overflow:hidden;display:inline-block;vertical-align:middle;margin-right:8px}
  .bar{height:100%;background:#2563eb;border-radius:999px}
  .recs{background:#eff6ff;border:1px solid #bfdbfe;border-radius:14px;padding:20px 24px}
  .recs ul{margin:8px 0 0;padding-left:20px;display:grid;gap:8px;font-size:14px;color:#1e3a8a}
  .footer{padding:18px 40px;background:#f8fafc;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;display:flex;justify-content:space-between}
  @media print{body{padding:0;background:#fff}.page{box-shadow:none;border-radius:0}.print-btn{display:none}}
</style>
</head>
<body>
  <div class="page">
    <header class="hero">
      <div>
        <div class="tag">FTZ Agency CRM · Executive Monthly Report</div>
        <h1>${escapeHtml(data.monthLabel)} Performance Report</h1>
      </div>
      <div class="meta">
        <div>Generated: ${escapeHtml(data.generatedAtPkt)} (PKT)</div>
        <div>Generated by FTZ CRM AI Assistant</div>
        <button class="print-btn" onclick="window.print()">Print / Save PDF</button>
      </div>
    </header>
    <div class="body">
      <section class="kpis">
        <div class="kpi blue"><div class="lbl">Total Tasks</div><div class="val">${data.totals.totalTasks}</div></div>
        <div class="kpi green"><div class="lbl">Approved</div><div class="val">${data.totals.approved}</div></div>
        <div class="kpi"><div class="lbl">Completion</div><div class="val">${data.totals.completionPct}%</div></div>
        <div class="kpi"><div class="lbl">On-Time Rate</div><div class="val">${data.totals.onTimePct !== null ? `${data.totals.onTimePct}%` : "—"}</div></div>
        <div class="kpi red"><div class="lbl">Overdue</div><div class="val">${data.totals.overdue}</div></div>
        <div class="kpi"><div class="lbl">Hours Logged</div><div class="val">${data.totals.totalHours}h</div></div>
        ${
          data.isManagement
            ? `<div class="kpi green"><div class="lbl">Paid Revenue</div><div class="val">${data.totals.paidRevenue.toLocaleString()}</div></div>
               <div class="kpi"><div class="lbl">Proposals Accepted</div><div class="val">${data.totals.acceptedProposals}/${data.totals.totalProposals}</div></div>`
            : ""
        }
      </section>

      ${
        best
          ? `<section class="spotlight">
              <div>
                <div style="font-size:11px;font-weight:800;text-transform:uppercase;color:#b45309;letter-spacing:.08em">Top Performer of ${escapeHtml(data.monthLabel)}</div>
                <h2>🏆 ${escapeHtml(best.name)} — ${escapeHtml(best.jobTitle)}</h2>
                <div style="font-size:13px;color:#78350f;margin-top:4px">${best.approved} approved tasks · ${best.onTimePct}% on-time · ${best.hoursLogged}h logged · ${best.overdue} overdue</div>
              </div>
              <div class="score">Score: ${best.score}</div>
            </section>`
          : ""
      }

      <section>
        <h3>Team Performance Leaderboard</h3>
        ${
          data.leaderboard.length > 0
            ? `<table>
                <thead><tr><th>Rank</th><th>Team Member</th><th>Assigned</th><th>Approved</th><th>Overdue</th><th>On-Time</th><th>Revisions</th><th>Hours</th><th>Score</th></tr></thead>
                <tbody>${leaderboardRows}</tbody>
              </table>`
            : `<p class="sub">No team task activity recorded for this month.</p>`
        }
      </section>

      <section>
        <h3>Client Delivery Summary</h3>
        ${
          data.clients.length > 0
            ? `<table>
                <thead><tr><th>Client</th><th>Tasks</th><th>Approved</th><th>Overdue</th><th>Completion</th></tr></thead>
                <tbody>${clientRows}</tbody>
              </table>`
            : `<p class="sub">No client deliverables recorded for this month.</p>`
        }
      </section>

      <section class="recs">
        <h3>AI Strategic Recommendations</h3>
        <ul>${recItems}</ul>
      </section>
    </div>
    <footer class="footer">
      <span>FTZ Agency CRM — Confidential Internal Report</span>
      <span>${escapeHtml(data.monthKey)}</span>
    </footer>
  </div>
</body>
</html>`;
}

export function renderModernProposalHtml(params: {
  proposalNumber: number;
  title: string;
  clientName: string;
  currency: string;
  total: number;
  terms: string | null;
  validUntil: string | null;
  createdByName: string;
  items: { description: string; quantity: number; unitPrice: number }[];
}): string {
  const rows = params.items
    .map((item) => {
      const lineTotal = item.quantity * item.unitPrice;
      return `
      <tr>
        <td><strong>${escapeHtml(item.description)}</strong></td>
        <td style="text-align:right">${item.quantity}</td>
        <td style="text-align:right">${escapeHtml(params.currency)} ${item.unitPrice.toLocaleString()}</td>
        <td style="text-align:right"><strong>${escapeHtml(params.currency)} ${lineTotal.toLocaleString()}</strong></td>
      </tr>`;
    })
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Proposal #${params.proposalNumber} — ${escapeHtml(params.clientName)}</title>
<style>
  *{box-sizing:border-box}
  body{margin:0;padding:32px;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Inter,sans-serif;background:#f4f6fb;color:#0f172a;line-height:1.55}
  .page{max-width:860px;margin:0 auto;background:#fff;border-radius:18px;box-shadow:0 18px 48px rgba(15,23,42,.08);overflow:hidden}
  .hero{background:linear-gradient(135deg,#0f172a 0%,#2563eb 100%);color:#fff;padding:40px}
  .badge{display:inline-block;background:rgba(255,255,255,.16);padding:4px 12px;border-radius:999px;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;margin-bottom:10px}
  .hero h1{margin:0;font-size:30px;letter-spacing:-.02em}
  .hero p{margin:8px 0 0;opacity:.88;font-size:14px}
  .print-btn{margin-top:16px;background:#fff;color:#1d4ed8;border:0;border-radius:10px;padding:8px 18px;font-weight:700;cursor:pointer;font-size:13px}
  .body{padding:36px 40px;display:grid;gap:26px}
  .meta-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:14px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:14px;padding:18px}
  .meta-grid .lbl{font-size:11px;text-transform:uppercase;color:#64748b;font-weight:700}
  .meta-grid .val{font-size:14px;font-weight:700;margin-top:2px}
  table{width:100%;border-collapse:collapse;font-size:14px;border:1px solid #e2e8f0}
  th{background:#f1f5f9;text-align:left;padding:12px;font-size:11px;text-transform:uppercase;color:#475569;border-bottom:1px solid #e2e8f0}
  td{padding:12px;border-bottom:1px solid #f1f5f9}
  .total-box{margin-left:auto;width:300px;max-width:100%;background:#eff6ff;border:1px solid #bfdbfe;border-radius:14px;padding:16px 20px;display:flex;justify-content:space-between;align-items:center}
  .total-box .lbl{font-size:12px;font-weight:700;color:#1e40af;text-transform:uppercase}
  .total-box .val{font-size:24px;font-weight:800;color:#1d4ed8}
  .terms{background:#f8fafc;border:1px solid #e2e8f0;border-radius:14px;padding:18px 22px;font-size:13px;color:#334155;white-space:pre-line}
  .sig{display:grid;grid-template-columns:1fr 1fr;gap:40px;margin-top:16px;padding-top:24px}
  .sig div{border-top:1px solid #cbd5e1;padding-top:8px;font-size:12px;color:#64748b}
  @media print{body{padding:0;background:#fff}.page{box-shadow:none;border-radius:0}.print-btn{display:none}}
</style>
</head>
<body>
  <div class="page">
    <header class="hero">
      <div class="badge">FTZ Agency · Proposal #${params.proposalNumber}</div>
      <h1>${escapeHtml(params.title)}</h1>
      <p>Prepared exclusively for <strong>${escapeHtml(params.clientName)}</strong></p>
      <button class="print-btn" onclick="window.print()">Print / Save PDF</button>
    </header>
    <div class="body">
      <section class="meta-grid">
        <div><div class="lbl">Client</div><div class="val">${escapeHtml(params.clientName)}</div></div>
        <div><div class="lbl">Prepared By</div><div class="val">${escapeHtml(params.createdByName)}</div></div>
        <div><div class="lbl">Currency</div><div class="val">${escapeHtml(params.currency)}</div></div>
        <div><div class="lbl">Valid Until</div><div class="val">${escapeHtml(params.validUntil ?? "30 Days from Issue")}</div></div>
      </section>

      <section>
        <table>
          <thead><tr><th>Deliverable / Scope</th><th style="text-align:right">Qty</th><th style="text-align:right">Unit Price</th><th style="text-align:right">Amount</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </section>

      <div class="total-box">
        <span class="lbl">Total Investment</span>
        <span class="val">${escapeHtml(params.currency)} ${params.total.toLocaleString()}</span>
      </div>

      ${
        params.terms
          ? `<section>
              <h3 style="margin:0 0 8px;font-size:14px">Terms &amp; Conditions</h3>
              <div class="terms">${escapeHtml(params.terms)}</div>
            </section>`
          : ""
      }

      <div class="sig">
        <div>Authorized Signature — FTZ Agency</div>
        <div>Client Acceptance — ${escapeHtml(params.clientName)}</div>
      </div>
    </div>
  </div>
</body>
</html>`;
}

export async function saveGeneratedDoc(params: {
  actorId: string;
  clientId?: string | null;
  name: string;
  html: string;
  folder?: string;
  visibility?: "TEAM" | "MANAGEMENT";
}): Promise<{ docId: string; url: string }> {
  const safeKey = `${randomUUID()}.html`;
  const uploadDir = path.join(process.cwd(), "public", "uploads", "reports");
  await mkdir(uploadDir, { recursive: true });
  const buffer = Buffer.from(params.html, "utf8");
  await writeFile(path.join(uploadDir, safeKey), buffer);

  const url = `/uploads/reports/${safeKey}`;

  const doc = await db.$transaction(async (tx) => {
    const created = await tx.document.create({
      data: {
        clientId: params.clientId ?? null,
        name: params.name,
        folder: params.folder ?? "Reports",
        externalUrl: url,
        visibility: params.visibility ?? "TEAM",
      },
      select: { id: true },
    });
    await tx.documentVersion.create({
      data: {
        documentId: created.id,
        versionNo: 1,
        storageKey: safeKey,
        mimeType: "text/html",
        sizeBytes: buffer.byteLength,
        uploadedById: params.actorId,
      },
    });
    return created;
  });

  return { docId: doc.id, url };
}
