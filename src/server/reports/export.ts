import type { MetricsSummary } from "./metrics";
export { exportReportCsv, type ReportCsvRow } from "../../lib/csv";

export function renderClientMonthlyReportHtml(input: {
  clientName: string;
  periodLabel: string;
  metrics: MetricsSummary;
}): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>${input.clientName} - ${input.periodLabel}</title>
    <style>
      body { font-family: "IBM Plex Sans", sans-serif; color: #1A1D1B; margin: 32px; }
      h1 { font-size: 20px; margin-bottom: 4px; }
      .meta { color: #575C58; font-size: 12px; margin-bottom: 24px; }
      table { width: 100%; border-collapse: collapse; font-size: 14px; }
      th, td { border-bottom: 1px solid #DDDDD6; padding: 8px 12px; text-align: left; }
      th { background: #EFEFEA; }
    </style>
  </head>
  <body>
    <h1>${input.clientName} — Monthly Report</h1>
    <div class="meta">${input.periodLabel} (Asia/Karachi)</div>
    <table>
      <thead>
        <tr><th>Metric</th><th>Value</th></tr>
      </thead>
      <tbody>
        <tr><td>On-time %</td><td>${input.metrics.onTimePercent ?? "—"}%</td></tr>
        <tr><td>Tasks due</td><td>${input.metrics.dueCount}</td></tr>
        <tr><td>On-time tasks</td><td>${input.metrics.onTimeCount}</td></tr>
        <tr><td>Missed</td><td>${input.metrics.missedCount}</td></tr>
        <tr><td>Revision rounds</td><td>${input.metrics.revisionRounds}</td></tr>
      </tbody>
    </table>
  </body>
</html>`;
}

export async function exportClientMonthlyPdf(html: string): Promise<Buffer> {
  const { chromium } = await import("playwright");
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "networkidle" });
    const pdf = await page.pdf({ format: "A4", printBackground: true });
    return Buffer.from(pdf);
  } finally {
    await browser.close();
  }
}
