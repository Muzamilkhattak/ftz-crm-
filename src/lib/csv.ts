export type ReportCsvRow = {
  person: string;
  due: number;
  onTime: number;
  onTimePercent: string;
  missed: number;
  revisionRounds: number;
};

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

export function exportReportCsv(rows: ReportCsvRow[]): string {
  const header = [
    "Person",
    "Due",
    "On time",
    "On-time %",
    "Missed",
    "Revision rounds",
  ].join(",");

  const lines = rows.map((row) =>
    [
      row.person,
      row.due,
      row.onTime,
      row.onTimePercent,
      row.missed,
      row.revisionRounds,
    ]
      .map(escapeCsvCell)
      .join(","),
  );

  return [header, ...lines].join("\n");
}
