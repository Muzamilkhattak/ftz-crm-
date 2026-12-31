import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  BorderStyle,
  Document as DocxDocument,
  HeadingLevel,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import ExcelJS from "exceljs";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { db } from "@/server/db";
import type { MonthlyAnalytics } from "./reports";

export interface ProposalDocInput {
  proposalNumber: number;
  title: string;
  clientName: string;
  currency: string;
  total: number;
  terms: string | null;
  validUntil: string | null;
  createdByName: string;
  items: { description: string; quantity: number; unitPrice: number }[];
}

export interface ExportBundleResult {
  htmlUrl: string;
  pdfUrl: string;
  docxUrl: string;
  xlsxUrl: string;
}

const MIME_MAP = {
  html: "text/html",
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
} as const;

function stripMarkdownBold(text: string): string {
  return text.replaceAll("**", "").trim();
}

/**
 * pdf-lib StandardFonts (Helvetica) only support WinAnsi (Latin-1).
 * Replace smart punctuation and strip emojis/non-WinAnsi symbols safely.
 */
function toPdfSafeText(input: string | number | null | undefined): string {
  return String(input ?? "")
    .replaceAll("\u2014", "-")
    .replaceAll("\u2013", "-")
    .replaceAll("\u2018", "'")
    .replaceAll("\u2019", "'")
    .replaceAll("\u201c", '"')
    .replaceAll("\u201d", '"')
    .replaceAll("\u2022", "-")
    .replaceAll("\u00b7", "|")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, "")
    .trim();
}

function wrapText(text: string, maxChars: number): string[] {
  const clean = toPdfSafeText(text);
  if (clean.length <= maxChars) return [clean];
  const words = clean.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const w of words) {
    if (!current) {
      current = w;
    } else if (current.length + 1 + w.length <= maxChars) {
      current = `${current} ${w}`;
    } else {
      lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines;
}

// ─────────────────────────────────────────────
// 1. MONTHLY REPORT — PDF (pdf-lib)
// ─────────────────────────────────────────────
export async function buildReportPdfBuffer(
  data: MonthlyAnalytics,
): Promise<Buffer> {
  const pdf = await PDFDocument.create();
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  const pageW = 595.28; // A4
  const pageH = 841.89;
  const margin = 40;
  let page = pdf.addPage([pageW, pageH]);
  let y = pageH - margin;

  const ensureSpace = (needed: number) => {
    if (y - needed < margin + 24) {
      page = pdf.addPage([pageW, pageH]);
      y = pageH - margin;
    }
  };

  // Hero header
  page.drawRectangle({
    x: 0,
    y: pageH - 110,
    width: pageW,
    height: 110,
    color: rgb(0.08, 0.22, 0.56),
  });
  page.drawText("FTZ AGENCY CRM - EXECUTIVE MONTHLY REPORT", {
    x: margin,
    y: pageH - 42,
    size: 9,
    font: bold,
    color: rgb(0.75, 0.85, 1),
  });
  page.drawText(toPdfSafeText(`${data.monthLabel} Performance Report`), {
    x: margin,
    y: pageH - 72,
    size: 21,
    font: bold,
    color: rgb(1, 1, 1),
  });
  page.drawText(
    toPdfSafeText(`Generated: ${data.generatedAtPkt} (PKT) | FTZ CRM AI Assistant`),
    {
      x: margin,
      y: pageH - 94,
      size: 9,
      font: regular,
      color: rgb(0.85, 0.9, 1),
    },
  );
  y = pageH - 134;

  // KPI Grid (3 columns x 2 rows)
  const kpis = [
    { label: "TOTAL TASKS", val: String(data.totals.totalTasks) },
    { label: "APPROVED", val: `${data.totals.approved} (${data.totals.completionPct}%)` },
    {
      label: "ON-TIME RATE",
      val: data.totals.onTimePct !== null ? `${data.totals.onTimePct}%` : "N/A",
    },
    { label: "OVERDUE", val: String(data.totals.overdue) },
    { label: "HOURS LOGGED", val: `${data.totals.totalHours}h` },
    {
      label: data.isManagement ? "PAID REVENUE" : "ACTIVE CLIENTS",
      val: data.isManagement
        ? data.totals.paidRevenue.toLocaleString()
        : String(data.totals.activeClients),
    },
  ];
  const cardW = (pageW - margin * 2 - 20) / 3;
  const cardH = 48;
  kpis.forEach((k, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const x = margin + col * (cardW + 10);
    const cy = y - row * (cardH + 10) - cardH;
    page.drawRectangle({
      x,
      y: cy,
      width: cardW,
      height: cardH,
      color: rgb(0.96, 0.97, 0.99),
      borderColor: rgb(0.85, 0.88, 0.93),
      borderWidth: 1,
    });
    page.drawText(k.label, {
      x: x + 10,
      y: cy + 31,
      size: 7.5,
      font: bold,
      color: rgb(0.39, 0.45, 0.55),
    });
    page.drawText(toPdfSafeText(k.val), {
      x: x + 10,
      y: cy + 12,
      size: 14,
      font: bold,
      color: rgb(0.06, 0.1, 0.2),
    });
  });
  y -= cardH * 2 + 30;

  // Best Performer Spotlight
  if (data.bestPerformer) {
    const best = data.bestPerformer;
    ensureSpace(68);
    page.drawRectangle({
      x: margin,
      y: y - 54,
      width: pageW - margin * 2,
      height: 54,
      color: rgb(1, 0.97, 0.88),
      borderColor: rgb(0.95, 0.77, 0.28),
      borderWidth: 1,
    });
    page.drawText(toPdfSafeText(`TOP PERFORMER OF ${data.monthLabel.toUpperCase()}`), {
      x: margin + 12,
      y: y - 18,
      size: 8,
      font: bold,
      color: rgb(0.7, 0.35, 0.04),
    });
    page.drawText(toPdfSafeText(`${best.name} - ${best.jobTitle}`), {
      x: margin + 12,
      y: y - 33,
      size: 12,
      font: bold,
      color: rgb(0.5, 0.23, 0.03),
    });
    page.drawText(
      toPdfSafeText(
        `${best.approved} approved | ${best.onTimePct}% on-time | ${best.hoursLogged}h | ${best.overdue} overdue | Score: ${best.score}`,
      ),
      {
        x: margin + 12,
        y: y - 47,
        size: 8.5,
        font: regular,
        color: rgb(0.47, 0.21, 0.06),
      },
    );
    y -= 74;
  }

  // Team Leaderboard Table
  ensureSpace(60);
  page.drawText("Team Performance Leaderboard", {
    x: margin,
    y,
    size: 12,
    font: bold,
    color: rgb(0.06, 0.1, 0.2),
  });
  y -= 18;

  const drawRow = (
    cols: { text: string; x: number; w: number }[],
    isHeader = false,
  ) => {
    ensureSpace(20);
    if (isHeader) {
      page.drawRectangle({
        x: margin,
        y: y - 14,
        width: pageW - margin * 2,
        height: 18,
        color: rgb(0.92, 0.94, 0.97),
      });
    }
    for (const col of cols) {
      page.drawText(toPdfSafeText(col.text).slice(0, 28), {
        x: col.x,
        y: y - 9,
        size: isHeader ? 8 : 8.5,
        font: isHeader ? bold : regular,
        color: isHeader ? rgb(0.28, 0.33, 0.41) : rgb(0.1, 0.14, 0.22),
      });
    }
    y -= isHeader ? 20 : 16;
    page.drawLine({
      start: { x: margin, y: y + 4 },
      end: { x: pageW - margin, y: y + 4 },
      thickness: 0.4,
      color: rgb(0.88, 0.9, 0.93),
    });
  };

  if (data.leaderboard.length > 0) {
    drawRow(
      [
        { text: "#", x: margin + 4, w: 24 },
        { text: "MEMBER", x: margin + 28, w: 140 },
        { text: "ROLE", x: margin + 170, w: 100 },
        { text: "TASKS", x: margin + 275, w: 40 },
        { text: "APPR.", x: margin + 320, w: 40 },
        { text: "ON-TIME", x: margin + 365, w: 50 },
        { text: "OVD", x: margin + 418, w: 32 },
        { text: "HRS", x: margin + 450, w: 36 },
        { text: "SCORE", x: margin + 485, w: 40 },
      ],
      true,
    );
    data.leaderboard.slice(0, 20).forEach((m, i) => {
      drawRow([
        { text: String(i + 1), x: margin + 4, w: 24 },
        { text: m.name, x: margin + 28, w: 140 },
        { text: m.jobTitle, x: margin + 170, w: 100 },
        { text: String(m.totalAssigned), x: margin + 275, w: 40 },
        { text: String(m.approved), x: margin + 320, w: 40 },
        { text: `${m.onTimePct}%`, x: margin + 365, w: 50 },
        { text: String(m.overdue), x: margin + 418, w: 32 },
        { text: `${m.hoursLogged}h`, x: margin + 450, w: 36 },
        { text: String(m.score), x: margin + 485, w: 40 },
      ]);
    });
  } else {
    page.drawText("No member activity recorded for this month.", {
      x: margin,
      y: y - 10,
      size: 9,
      font: regular,
      color: rgb(0.4, 0.45, 0.55),
    });
    y -= 22;
  }

  y -= 18;
  ensureSpace(60);
  page.drawText("Client Delivery Summary", {
    x: margin,
    y,
    size: 12,
    font: bold,
    color: rgb(0.06, 0.1, 0.2),
  });
  y -= 18;

  if (data.clients.length > 0) {
    drawRow(
      [
        { text: "CLIENT", x: margin + 4, w: 230 },
        { text: "TASKS", x: margin + 250, w: 60 },
        { text: "APPROVED", x: margin + 320, w: 60 },
        { text: "OVERDUE", x: margin + 390, w: 60 },
        { text: "COMPLETION", x: margin + 460, w: 60 },
      ],
      true,
    );
    data.clients.slice(0, 20).forEach((c) => {
      drawRow([
        { text: c.company, x: margin + 4, w: 230 },
        { text: String(c.totalTasks), x: margin + 250, w: 60 },
        { text: String(c.approved), x: margin + 320, w: 60 },
        { text: String(c.overdue), x: margin + 390, w: 60 },
        { text: `${c.completionPct}%`, x: margin + 460, w: 60 },
      ]);
    });
  } else {
    page.drawText("No client tasks recorded for this month.", {
      x: margin,
      y: y - 10,
      size: 9,
      font: regular,
      color: rgb(0.4, 0.45, 0.55),
    });
    y -= 22;
  }

  y -= 18;
  ensureSpace(60);
  page.drawText("Strategic Recommendations", {
    x: margin,
    y,
    size: 12,
    font: bold,
    color: rgb(0.06, 0.1, 0.2),
  });
  y -= 16;

  for (const rec of data.recommendations) {
    const wrapped = wrapText(`- ${stripMarkdownBold(rec)}`, 95);
    for (const line of wrapped) {
      ensureSpace(14);
      page.drawText(line, {
        x: margin + 4,
        y,
        size: 9,
        font: regular,
        color: rgb(0.15, 0.23, 0.35),
      });
      y -= 13;
    }
    y -= 3;
  }

  // Footer on every page
  const pages = pdf.getPages();
  pages.forEach((p, idx) => {
    p.drawText(
      `FTZ Agency CRM - Confidential Report (${data.monthKey})  |  Page ${idx + 1} of ${pages.length}`,
      {
        x: margin,
        y: 18,
        size: 8,
        font: regular,
        color: rgb(0.5, 0.55, 0.62),
      },
    );
  });

  return Buffer.from(await pdf.save());
}

// ─────────────────────────────────────────────
// 2. MONTHLY REPORT — WORD DOC (.docx)
// ─────────────────────────────────────────────
function makeDocxCell(
  text: string,
  opts?: { bold?: boolean; fill?: string; color?: string },
): TableCell {
  return new TableCell({
    shading: opts?.fill
      ? { type: ShadingType.CLEAR, color: "auto", fill: opts.fill }
      : undefined,
    borders: {
      top: { style: BorderStyle.SINGLE, size: 1, color: "E2E8F0" },
      bottom: { style: BorderStyle.SINGLE, size: 1, color: "E2E8F0" },
      left: { style: BorderStyle.SINGLE, size: 1, color: "E2E8F0" },
      right: { style: BorderStyle.SINGLE, size: 1, color: "E2E8F0" },
    },
    children: [
      new Paragraph({
        children: [
          new TextRun({
            text,
            bold: Boolean(opts?.bold),
            color: opts?.color ?? "0F172A",
            size: 19,
          }),
        ],
      }),
    ],
  });
}

export async function buildReportDocxBuffer(
  data: MonthlyAnalytics,
): Promise<Buffer> {
  const children: (Paragraph | Table)[] = [
    new Paragraph({
      text: `FTZ Agency CRM — ${data.monthLabel} Performance Report`,
      heading: HeadingLevel.TITLE,
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: `Generated: ${data.generatedAtPkt} (PKT) · FTZ CRM AI Assistant`,
          italics: true,
          color: "64748B",
          size: 19,
        }),
      ],
      spacing: { after: 240 },
    }),
    new Paragraph({
      text: "Executive KPI Summary",
      heading: HeadingLevel.HEADING_1,
      spacing: { after: 120 },
    }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [
            makeDocxCell("Metric", { bold: true, fill: "1D4ED8", color: "FFFFFF" }),
            makeDocxCell("Value", { bold: true, fill: "1D4ED8", color: "FFFFFF" }),
          ],
        }),
        new TableRow({
          children: [makeDocxCell("Total Tasks"), makeDocxCell(String(data.totals.totalTasks), { bold: true })],
        }),
        new TableRow({
          children: [makeDocxCell("Approved / Completed"), makeDocxCell(`${data.totals.approved} (${data.totals.completionPct}%)`, { bold: true })],
        }),
        new TableRow({
          children: [makeDocxCell("On-Time Rate"), makeDocxCell(data.totals.onTimePct !== null ? `${data.totals.onTimePct}%` : "N/A", { bold: true })],
        }),
        new TableRow({
          children: [makeDocxCell("Overdue Tasks"), makeDocxCell(String(data.totals.overdue), { bold: true })],
        }),
        new TableRow({
          children: [makeDocxCell("Hours Logged"), makeDocxCell(`${data.totals.totalHours}h`, { bold: true })],
        }),
        ...(data.isManagement
          ? [
              new TableRow({
                children: [makeDocxCell("Paid Revenue"), makeDocxCell(data.totals.paidRevenue.toLocaleString(), { bold: true })],
              }),
              new TableRow({
                children: [makeDocxCell("Open Invoices"), makeDocxCell(data.totals.openInvoicesTotal.toLocaleString(), { bold: true })],
              }),
              new TableRow({
                children: [makeDocxCell("Proposals Accepted"), makeDocxCell(`${data.totals.acceptedProposals}/${data.totals.totalProposals}`, { bold: true })],
              }),
            ]
          : []),
      ],
    }),
  ];

  if (data.bestPerformer) {
    const b = data.bestPerformer;
    children.push(
      new Paragraph({
        text: `Best Performer of ${data.monthLabel}`,
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 280, after: 100 },
      }),
      new Paragraph({
        shading: { type: ShadingType.CLEAR, color: "auto", fill: "FEF3C7" },
        children: [
          new TextRun({
            text: `🏆 ${b.name} (${b.jobTitle}) — Score ${b.score}\n`,
            bold: true,
            color: "92400E",
            size: 22,
          }),
          new TextRun({
            text: `${b.approved} approved tasks · ${b.onTimePct}% on-time · ${b.hoursLogged}h logged · ${b.overdue} overdue`,
            color: "78350F",
            size: 19,
          }),
        ],
        spacing: { after: 200 },
      }),
    );
  }

  children.push(
    new Paragraph({
      text: "Team Performance Leaderboard",
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 200, after: 100 },
    }),
  );

  if (data.leaderboard.length > 0) {
    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            children: ["Rank", "Member", "Role", "Assigned", "Approved", "On-Time", "Overdue", "Hours", "Score"].map((h) =>
              makeDocxCell(h, { bold: true, fill: "F1F5F9" }),
            ),
          }),
          ...data.leaderboard.map(
            (m, i) =>
              new TableRow({
                children: [
                  makeDocxCell(`#${i + 1}`, { bold: true }),
                  makeDocxCell(m.name, { bold: true }),
                  makeDocxCell(m.jobTitle),
                  makeDocxCell(String(m.totalAssigned)),
                  makeDocxCell(String(m.approved)),
                  makeDocxCell(`${m.onTimePct}%`),
                  makeDocxCell(String(m.overdue)),
                  makeDocxCell(`${m.hoursLogged}h`),
                  makeDocxCell(String(m.score), { bold: true }),
                ],
              }),
          ),
        ],
      }),
    );
  }

  children.push(
    new Paragraph({
      text: "Client Delivery Summary",
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 240, after: 100 },
    }),
  );
  if (data.clients.length > 0) {
    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            children: ["Client", "Tasks", "Approved", "Overdue", "Completion"].map((h) =>
              makeDocxCell(h, { bold: true, fill: "F1F5F9" }),
            ),
          }),
          ...data.clients.map(
            (c) =>
              new TableRow({
                children: [
                  makeDocxCell(c.company, { bold: true }),
                  makeDocxCell(String(c.totalTasks)),
                  makeDocxCell(String(c.approved)),
                  makeDocxCell(String(c.overdue)),
                  makeDocxCell(`${c.completionPct}%`, { bold: true }),
                ],
              }),
          ),
        ],
      }),
    );
  }

  children.push(
    new Paragraph({
      text: "AI Strategic Recommendations",
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 240, after: 100 },
    }),
    ...data.recommendations.map(
      (r) =>
        new Paragraph({
          text: stripMarkdownBold(r),
          bullet: { level: 0 },
          spacing: { after: 60 },
        }),
    ),
  );

  const doc = new DocxDocument({
    sections: [{ children }],
  });
  return Buffer.from(await Packer.toBuffer(doc));
}

// ─────────────────────────────────────────────
// 3. MONTHLY REPORT — EXCEL (.xlsx)
// ─────────────────────────────────────────────
function styleHeaderRow(row: ExcelJS.Row) {
  row.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
  row.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF1D4ED8" },
  };
  row.alignment = { vertical: "middle", horizontal: "left" };
  row.height = 24;
}

export async function buildReportExcelBuffer(
  data: MonthlyAnalytics,
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "FTZ Agency CRM";
  wb.created = new Date();

  // Sheet 1: Summary
  const summary = wb.addWorksheet("Summary");
  summary.columns = [
    { header: "Metric", key: "metric", width: 32 },
    { header: "Value", key: "value", width: 26 },
  ];
  styleHeaderRow(summary.getRow(1));
  summary.addRow({ metric: "Report Month", value: data.monthLabel });
  summary.addRow({ metric: "Generated (PKT)", value: data.generatedAtPkt });
  summary.addRow({ metric: "Total Tasks", value: data.totals.totalTasks });
  summary.addRow({ metric: "Approved / Completed", value: data.totals.approved });
  summary.addRow({ metric: "Completion %", value: `${data.totals.completionPct}%` });
  summary.addRow({
    metric: "On-Time Rate %",
    value: data.totals.onTimePct !== null ? `${data.totals.onTimePct}%` : "N/A",
  });
  summary.addRow({ metric: "Waiting in Review", value: data.totals.inReview });
  summary.addRow({ metric: "Overdue Tasks", value: data.totals.overdue });
  summary.addRow({ metric: "Hours Logged", value: data.totals.totalHours });
  if (data.isManagement) {
    summary.addRow({ metric: "Paid Revenue", value: data.totals.paidRevenue });
    summary.addRow({ metric: "Open Invoices", value: data.totals.openInvoicesTotal });
    summary.addRow({
      metric: "Proposals Accepted",
      value: `${data.totals.acceptedProposals}/${data.totals.totalProposals}`,
    });
  }
  if (data.bestPerformer) {
    summary.addRow({ metric: "", value: "" });
    summary.addRow({
      metric: "Best Performer of the Month",
      value: `${data.bestPerformer.name} (Score: ${data.bestPerformer.score})`,
    });
  }
  summary.addRow({ metric: "", value: "" });
  const recHeader = summary.addRow({ metric: "AI Recommendations", value: "" });
  recHeader.font = { bold: true, size: 11 };
  data.recommendations.forEach((r, i) => {
    summary.addRow({ metric: `#${i + 1}`, value: stripMarkdownBold(r) });
  });

  // Sheet 2: Team Leaderboard
  const team = wb.addWorksheet("Team Leaderboard");
  team.columns = [
    { header: "Rank", key: "rank", width: 8 },
    { header: "Name", key: "name", width: 24 },
    { header: "Job Title", key: "role", width: 22 },
    { header: "Assigned", key: "assigned", width: 12 },
    { header: "Approved", key: "approved", width: 12 },
    { header: "Overdue", key: "overdue", width: 12 },
    { header: "On-Time %", key: "onTime", width: 12 },
    { header: "Revisions", key: "revisions", width: 12 },
    { header: "Hours", key: "hours", width: 12 },
    { header: "Score", key: "score", width: 12 },
  ];
  styleHeaderRow(team.getRow(1));
  data.leaderboard.forEach((m, i) => {
    team.addRow({
      rank: i + 1,
      name: m.name,
      role: m.jobTitle,
      assigned: m.totalAssigned,
      approved: m.approved,
      overdue: m.overdue,
      onTime: m.onTimePct,
      revisions: m.revisions,
      hours: m.hoursLogged,
      score: m.score,
    });
  });

  // Sheet 3: Clients
  const clientsSheet = wb.addWorksheet("Clients");
  clientsSheet.columns = [
    { header: "Client", key: "company", width: 30 },
    { header: "Total Tasks", key: "total", width: 14 },
    { header: "Approved", key: "approved", width: 14 },
    { header: "Overdue", key: "overdue", width: 14 },
    { header: "Completion %", key: "pct", width: 16 },
  ];
  styleHeaderRow(clientsSheet.getRow(1));
  data.clients.forEach((c) => {
    clientsSheet.addRow({
      company: c.company,
      total: c.totalTasks,
      approved: c.approved,
      overdue: c.overdue,
      pct: c.completionPct,
    });
  });

  // Sheet 4: Overdue Tasks
  const overdueSheet = wb.addWorksheet("Overdue Tasks");
  overdueSheet.columns = [
    { header: "Task Title", key: "title", width: 36 },
    { header: "Assignee", key: "assignee", width: 22 },
    { header: "Client", key: "client", width: 24 },
    { header: "Due Date", key: "due", width: 16 },
  ];
  styleHeaderRow(overdueSheet.getRow(1));
  data.overdueHighlights.forEach((t) => {
    overdueSheet.addRow({
      title: t.title,
      assignee: t.assigneeName,
      client: t.clientName,
      due: t.dueDate,
    });
  });

  const arrayBuffer = await wb.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

// ─────────────────────────────────────────────
// 4. PROPOSALS — PDF, WORD (.docx), EXCEL (.xlsx)
// ─────────────────────────────────────────────
export async function buildProposalPdfBuffer(
  params: ProposalDocInput,
): Promise<Buffer> {
  const pdf = await PDFDocument.create();
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const pageW = 595.28;
  const pageH = 841.89;
  const margin = 44;
  let page = pdf.addPage([pageW, pageH]);
  let y = pageH - margin;

  page.drawRectangle({
    x: 0,
    y: pageH - 115,
    width: pageW,
    height: 115,
    color: rgb(0.08, 0.22, 0.56),
  });
  page.drawText(`FTZ AGENCY  |  PROPOSAL #${params.proposalNumber}`, {
    x: margin,
    y: pageH - 42,
    size: 9,
    font: bold,
    color: rgb(0.75, 0.85, 1),
  });
  page.drawText(toPdfSafeText(params.title).slice(0, 46), {
    x: margin,
    y: pageH - 72,
    size: 20,
    font: bold,
    color: rgb(1, 1, 1),
  });
  page.drawText(toPdfSafeText(`Prepared for ${params.clientName}`), {
    x: margin,
    y: pageH - 96,
    size: 11,
    font: regular,
    color: rgb(0.88, 0.92, 1),
  });
  y = pageH - 145;

  page.drawText(
    toPdfSafeText(
      `Prepared By: ${params.createdByName}   |   Currency: ${params.currency}   |   Valid Until: ${params.validUntil ?? "14 Days"}`,
    ),
    { x: margin, y, size: 9.5, font: regular, color: rgb(0.3, 0.36, 0.45) },
  );
  y -= 28;

  // Table header
  page.drawRectangle({
    x: margin,
    y: y - 16,
    width: pageW - margin * 2,
    height: 22,
    color: rgb(0.92, 0.94, 0.97),
  });
  page.drawText("DELIVERABLE / SCOPE", { x: margin + 8, y: y - 10, size: 8.5, font: bold, color: rgb(0.25, 0.3, 0.4) });
  page.drawText("QTY", { x: pageW - margin - 205, y: y - 10, size: 8.5, font: bold, color: rgb(0.25, 0.3, 0.4) });
  page.drawText("UNIT PRICE", { x: pageW - margin - 158, y: y - 10, size: 8.5, font: bold, color: rgb(0.25, 0.3, 0.4) });
  page.drawText("AMOUNT", { x: pageW - margin - 80, y: y - 10, size: 8.5, font: bold, color: rgb(0.25, 0.3, 0.4) });
  y -= 28;

  for (const item of params.items) {
    if (y < margin + 80) {
      page = pdf.addPage([pageW, pageH]);
      y = pageH - margin;
    }
    const lineTotal = item.quantity * item.unitPrice;
    page.drawText(toPdfSafeText(item.description).slice(0, 48), {
      x: margin + 8,
      y,
      size: 9.5,
      font: regular,
      color: rgb(0.1, 0.14, 0.22),
    });
    page.drawText(String(item.quantity), {
      x: pageW - margin - 205,
      y,
      size: 9.5,
      font: regular,
      color: rgb(0.1, 0.14, 0.22),
    });
    page.drawText(toPdfSafeText(`${params.currency} ${item.unitPrice.toLocaleString()}`), {
      x: pageW - margin - 158,
      y,
      size: 9.5,
      font: regular,
      color: rgb(0.1, 0.14, 0.22),
    });
    page.drawText(toPdfSafeText(`${params.currency} ${lineTotal.toLocaleString()}`), {
      x: pageW - margin - 80,
      y,
      size: 9.5,
      font: bold,
      color: rgb(0.1, 0.14, 0.22),
    });
    y -= 20;
  }

  y -= 12;
  page.drawRectangle({
    x: pageW - margin - 220,
    y: y - 28,
    width: 220,
    height: 36,
    color: rgb(0.93, 0.96, 1),
    borderColor: rgb(0.75, 0.85, 0.99),
    borderWidth: 1,
  });
  page.drawText("TOTAL", {
    x: pageW - margin - 208,
    y: y - 15,
    size: 9,
    font: bold,
    color: rgb(0.12, 0.25, 0.68),
  });
  page.drawText(toPdfSafeText(`${params.currency} ${params.total.toLocaleString()}`), {
    x: pageW - margin - 135,
    y: y - 16,
    size: 13,
    font: bold,
    color: rgb(0.11, 0.31, 0.85),
  });
  y -= 56;

  if (params.terms) {
    page.drawText("Terms & Conditions", {
      x: margin,
      y,
      size: 11,
      font: bold,
      color: rgb(0.1, 0.14, 0.22),
    });
    y -= 16;
    for (const rawLine of params.terms.split("\n")) {
      for (const line of wrapText(rawLine, 88)) {
        if (y < margin + 50) {
          page = pdf.addPage([pageW, pageH]);
          y = pageH - margin;
        }
        page.drawText(line, {
          x: margin,
          y,
          size: 9,
          font: regular,
          color: rgb(0.25, 0.3, 0.4),
        });
        y -= 13;
      }
    }
  }

  return Buffer.from(await pdf.save());
}

export async function buildProposalDocxBuffer(
  params: ProposalDocInput,
): Promise<Buffer> {
  const doc = new DocxDocument({
    sections: [
      {
        children: [
          new Paragraph({
            text: `Proposal #${params.proposalNumber} — ${params.title}`,
            heading: HeadingLevel.TITLE,
          }),
          new Paragraph({
            children: [
              new TextRun({
                text: `Prepared for ${params.clientName} | By ${params.createdByName} | Valid Until: ${params.validUntil ?? "14 Days"}`,
                italics: true,
                color: "64748B",
                size: 20,
              }),
            ],
            spacing: { after: 240 },
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: ["Deliverable / Scope", "Qty", "Unit Price", "Amount"].map((h) =>
                  makeDocxCell(h, { bold: true, fill: "1D4ED8", color: "FFFFFF" }),
                ),
              }),
              ...params.items.map(
                (it) =>
                  new TableRow({
                    children: [
                      makeDocxCell(it.description, { bold: true }),
                      makeDocxCell(String(it.quantity)),
                      makeDocxCell(`${params.currency} ${it.unitPrice.toLocaleString()}`),
                      makeDocxCell(
                        `${params.currency} ${(it.quantity * it.unitPrice).toLocaleString()}`,
                        { bold: true },
                      ),
                    ],
                  }),
              ),
              new TableRow({
                children: [
                  makeDocxCell("TOTAL INVESTMENT", { bold: true, fill: "EFF6FF" }),
                  makeDocxCell("", { fill: "EFF6FF" }),
                  makeDocxCell("", { fill: "EFF6FF" }),
                  makeDocxCell(`${params.currency} ${params.total.toLocaleString()}`, {
                    bold: true,
                    fill: "EFF6FF",
                    color: "1D4ED8",
                  }),
                ],
              }),
            ],
          }),
          ...(params.terms
            ? [
                new Paragraph({
                  text: "Terms & Conditions",
                  heading: HeadingLevel.HEADING_1,
                  spacing: { before: 280, after: 100 },
                }),
                ...params.terms.split("\n").map(
                  (line) =>
                    new Paragraph({
                      text: line.trim(),
                      spacing: { after: 60 },
                    }),
                ),
              ]
            : []),
        ],
      },
    ],
  });
  return Buffer.from(await Packer.toBuffer(doc));
}

export async function buildProposalExcelBuffer(
  params: ProposalDocInput,
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const sheet = wb.addWorksheet("Proposal");
  sheet.columns = [
    { header: "Deliverable / Scope", key: "desc", width: 42 },
    { header: "Qty", key: "qty", width: 10 },
    { header: `Unit Price (${params.currency})`, key: "price", width: 18 },
    { header: `Amount (${params.currency})`, key: "amount", width: 20 },
  ];
  styleHeaderRow(sheet.getRow(1));

  params.items.forEach((it, idx) => {
    const r = idx + 2;
    sheet.addRow({
      desc: it.description,
      qty: it.quantity,
      price: it.unitPrice,
      amount: { formula: `B${r}*C${r}`, result: it.quantity * it.unitPrice },
    });
  });

  const lastRow = params.items.length + 1;
  const totalRow = sheet.addRow({
    desc: `TOTAL (${params.currency})`,
    qty: "",
    price: "",
    amount: { formula: `SUM(D2:D${lastRow})`, result: params.total },
  });
  totalRow.font = { bold: true, size: 12 };
  totalRow.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFEFF6FF" },
  };

  sheet.addRow({});
  sheet.addRow({ desc: `Proposal #${params.proposalNumber} — ${params.title}` });
  sheet.addRow({ desc: `Client: ${params.clientName}` });
  sheet.addRow({ desc: `Prepared By: ${params.createdByName}` });
  sheet.addRow({ desc: `Valid Until: ${params.validUntil ?? "14 Days"}` });

  const arrayBuffer = await wb.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

// ─────────────────────────────────────────────
// 5. SAVE BINARY TO DISK + DOCUMENT TABLE
// ─────────────────────────────────────────────
export async function saveExportFile(params: {
  actorId: string;
  clientId?: string | null;
  baseName: string; // e.g. "Monthly Report - December 2026"
  ext: "html" | "pdf" | "docx" | "xlsx";
  buffer: Buffer;
  folder: string;
  visibility: "TEAM" | "MANAGEMENT";
}): Promise<{ docId: string; filename: string; downloadUrl: string }> {
  const filename = `${randomUUID()}.${params.ext}`;
  const uploadDir = path.join(process.cwd(), "public", "uploads", "reports");
  await mkdir(uploadDir, { recursive: true });
  await writeFile(path.join(uploadDir, filename), params.buffer);

  const storageUrl = `/uploads/reports/${filename}`;
  const downloadUrl =
    params.ext === "html"
      ? `/api/assistant/download/${filename}?inline=1`
      : `/api/assistant/download/${filename}`;
  const friendlyName = `${params.baseName}.${params.ext}`;

  // Always write sidecar metadata so downloads enforce visibility & clean filename
  // even for agency-wide / per-member reports without a clientId or taskId.
  await writeFile(
    path.join(uploadDir, `${filename}.meta.json`),
    JSON.stringify({ name: friendlyName, visibility: params.visibility }),
    "utf8",
  );

  let docId = filename;
  // Honor PostgreSQL CHECK constraint `document_has_parent` (clientId OR taskId must be non-null)
  if (params.clientId) {
    const doc = await db.$transaction(async (tx) => {
      const created = await tx.document.create({
        data: {
          clientId: params.clientId,
          name: friendlyName,
          folder: params.folder,
          externalUrl: storageUrl,
          visibility: params.visibility,
        },
        select: { id: true },
      });
      await tx.documentVersion.create({
        data: {
          documentId: created.id,
          versionNo: 1,
          storageKey: filename,
          mimeType: MIME_MAP[params.ext],
          sizeBytes: params.buffer.byteLength,
          uploadedById: params.actorId,
        },
      });
      return created;
    });
    docId = doc.id;
  }

  return { docId, filename, downloadUrl };
}

export async function saveReportBundle(params: {
  actorId: string;
  data: MonthlyAnalytics;
  html: string;
}): Promise<ExportBundleResult> {
  const baseName = `FTZ Monthly Report - ${params.data.monthLabel}`;
  const visibility = params.data.isManagement ? "MANAGEMENT" : "TEAM";
  const clientId = params.data.focusClientId ?? null;
  const [pdfBuf, docxBuf, xlsxBuf] = await Promise.all([
    buildReportPdfBuffer(params.data),
    buildReportDocxBuffer(params.data),
    buildReportExcelBuffer(params.data),
  ]);

  const [htmlDoc, pdfDoc, docxDoc, xlsxDoc] = await Promise.all([
    saveExportFile({
      actorId: params.actorId,
      clientId,
      baseName,
      ext: "html",
      buffer: Buffer.from(params.html, "utf8"),
      folder: "Reports",
      visibility,
    }),
    saveExportFile({
      actorId: params.actorId,
      clientId,
      baseName,
      ext: "pdf",
      buffer: pdfBuf,
      folder: "Reports",
      visibility,
    }),
    saveExportFile({
      actorId: params.actorId,
      clientId,
      baseName,
      ext: "docx",
      buffer: docxBuf,
      folder: "Reports",
      visibility,
    }),
    saveExportFile({
      actorId: params.actorId,
      clientId,
      baseName,
      ext: "xlsx",
      buffer: xlsxBuf,
      folder: "Reports",
      visibility,
    }),
  ]);

  return {
    htmlUrl: htmlDoc.downloadUrl,
    pdfUrl: pdfDoc.downloadUrl,
    docxUrl: docxDoc.downloadUrl,
    xlsxUrl: xlsxDoc.downloadUrl,
  };
}

export async function saveProposalBundle(params: {
  actorId: string;
  clientId: string;
  proposal: ProposalDocInput;
  html: string;
}): Promise<ExportBundleResult> {
  const baseName = `FTZ Proposal #${params.proposal.proposalNumber} - ${params.proposal.clientName}`;
  const [pdfBuf, docxBuf, xlsxBuf] = await Promise.all([
    buildProposalPdfBuffer(params.proposal),
    buildProposalDocxBuffer(params.proposal),
    buildProposalExcelBuffer(params.proposal),
  ]);

  const [htmlDoc, pdfDoc, docxDoc, xlsxDoc] = await Promise.all([
    saveExportFile({
      actorId: params.actorId,
      clientId: params.clientId,
      baseName,
      ext: "html",
      buffer: Buffer.from(params.html, "utf8"),
      folder: "Proposals",
      visibility: "TEAM",
    }),
    saveExportFile({
      actorId: params.actorId,
      clientId: params.clientId,
      baseName,
      ext: "pdf",
      buffer: pdfBuf,
      folder: "Proposals",
      visibility: "TEAM",
    }),
    saveExportFile({
      actorId: params.actorId,
      clientId: params.clientId,
      baseName,
      ext: "docx",
      buffer: docxBuf,
      folder: "Proposals",
      visibility: "TEAM",
    }),
    saveExportFile({
      actorId: params.actorId,
      clientId: params.clientId,
      baseName,
      ext: "xlsx",
      buffer: xlsxBuf,
      folder: "Proposals",
      visibility: "TEAM",
    }),
  ]);

  return {
    htmlUrl: htmlDoc.downloadUrl,
    pdfUrl: pdfDoc.downloadUrl,
    docxUrl: docxDoc.downloadUrl,
    xlsxUrl: xlsxDoc.downloadUrl,
  };
}
