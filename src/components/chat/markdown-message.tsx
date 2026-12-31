"use client";

import React from "react";
import Link from "next/link";
import {
  FaArrowUpRightFromSquare,
  FaDownload,
  FaFileExcel,
  FaFileLines,
  FaFilePdf,
  FaFileWord,
} from "react-icons/fa6";

function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const tokens = text.split(
    /(\*\*[^*]+\*\*|`[^`]+`|\*[^*\n]+\*|\[[^\]]+\]\([^)]+\)|\/api\/assistant\/download\/[A-Za-z0-9._?=-]+|\/(?:tasks|proposals|clients|documents|social-calendar|smm|reports|messages|invoices|meetings|notes|projects)\/[A-Za-z0-9._-]+|\/(?:tasks|proposals|clients|documents|social-calendar|smm|reports|messages|invoices|meetings|notes|projects))/g,
  );

  return tokens.map((tok, i) => {
    const key = `${keyPrefix}-${i}`;
    if (!tok) return null;

    // Bold **text**
    if (tok.startsWith("**") && tok.endsWith("**") && tok.length > 4) {
      return (
        <strong key={key} className="font-bold text-slate-900">
          {tok.slice(2, -2)}
        </strong>
      );
    }

    // Inline code `code`
    if (tok.startsWith("`") && tok.endsWith("`") && tok.length > 2) {
      return (
        <code
          key={key}
          className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[0.9em] text-blue-700"
        >
          {tok.slice(1, -1)}
        </code>
      );
    }

    // Italic *text*
    if (tok.startsWith("*") && tok.endsWith("*") && tok.length > 2) {
      return (
        <em key={key} className="italic">
          {tok.slice(1, -1)}
        </em>
      );
    }

    // Markdown link [label](url)
    const mdLink = tok.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (mdLink) {
      const [, label, href] = mdLink;
      const isAssistantDownload = href.startsWith("/api/assistant/download/");
      const isDoc = href.startsWith("/uploads/");
      if (isAssistantDownload) {
        const lower = href.toLowerCase();
        const isPdf = lower.includes(".pdf");
        const isDocx = lower.includes(".docx");
        const isXlsx = lower.includes(".xlsx");
        const isInline = lower.includes("inline=1");
        const pillClass = isPdf
          ? "border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
          : isDocx
            ? "border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100"
            : isXlsx
              ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
              : "border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100";
        const Icon = isPdf
          ? FaFilePdf
          : isDocx
            ? FaFileWord
            : isXlsx
              ? FaFileExcel
              : FaFileLines;
        return (
          <a
            key={key}
            href={href}
            target={isInline ? "_blank" : undefined}
            rel={isInline ? "noreferrer" : undefined}
            download={isInline ? undefined : true}
            className={`mr-1 my-0.5 inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${pillClass}`}
          >
            <Icon className="h-3 w-3 shrink-0" />
            <span>{label}</span>
            {isInline ? (
              <FaArrowUpRightFromSquare className="h-2.5 w-2.5 opacity-75" />
            ) : (
              <FaDownload className="h-2.5 w-2.5 opacity-75" />
            )}
          </a>
        );
      }
      if (href.startsWith("/")) {
        if (isDoc) {
          return (
            <a
              key={key}
              href={href}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-blue-700 hover:bg-blue-100"
            >
              <FaFileLines className="h-2.5 w-2.5" />
              {label}
              <FaArrowUpRightFromSquare className="h-2 w-2" />
            </a>
          );
        }
        return (
          <Link
            key={key}
            href={href}
            className="inline-flex items-center gap-1 font-semibold text-blue-600 underline decoration-blue-300 underline-offset-2 hover:text-blue-800"
          >
            {label}
          </Link>
        );
      }
      return (
        <a
          key={key}
          href={href}
          target="_blank"
          rel="noreferrer"
          className="font-semibold text-blue-600 underline hover:text-blue-800"
        >
          {label}
        </a>
      );
    }

    // Bare internal route or generated doc link
    if (tok.startsWith("/uploads/reports/")) {
      return (
        <a
          key={key}
          href={tok}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-blue-700 hover:bg-blue-100"
        >
          <FaFileLines className="h-2.5 w-2.5" />
          Open Modern Doc
          <FaArrowUpRightFromSquare className="h-2 w-2" />
        </a>
      );
    }
    if (
      /^\/(tasks|proposals|clients|documents|social-calendar|smm|reports|messages|invoices|meetings|notes|projects)(\/[A-Za-z0-9._-]+)?$/.test(
        tok,
      )
    ) {
      return (
        <Link
          key={key}
          href={tok}
          className="font-semibold text-blue-600 underline decoration-blue-300 underline-offset-2 hover:text-blue-800"
        >
          {tok}
        </Link>
      );
    }

    return <React.Fragment key={key}>{tok}</React.Fragment>;
  });
}

function isTableSeparator(line: string): boolean {
  return /^\|?[\s:-]+\|[\s|:-]+\|?$/.test(line.trim());
}

function splitTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
}

export function MarkdownMessage({ text }: { text: string }) {
  if (!text) return <span>...</span>;

  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|━{3,}|\*{3,})$/.test(trimmed)) {
      blocks.push(<hr key={`hr-${i}`} className="my-2 border-slate-200" />);
      i++;
      continue;
    }

    // Headings
    const headingMatch = trimmed.match(/^(#{1,3})\s+(.*)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const content = headingMatch[2];
      const cls =
        level === 1
          ? "text-sm font-extrabold text-slate-900 pt-1"
          : level === 2
            ? "text-[13px] font-bold text-blue-800 pt-1"
            : "text-xs font-bold text-slate-800 uppercase tracking-wide pt-0.5";
      blocks.push(
        <div key={`h-${i}`} className={cls}>
          {renderInline(content, `h-${i}`)}
        </div>,
      );
      i++;
      continue;
    }

    // Markdown table
    if (
      trimmed.includes("|") &&
      i + 1 < lines.length &&
      isTableSeparator(lines[i + 1])
    ) {
      const headers = splitTableRow(trimmed);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes("|")) {
        rows.push(splitTableRow(lines[i]));
        i++;
      }
      blocks.push(
        <div
          key={`tbl-${i}`}
          className="my-1.5 overflow-x-auto rounded-lg border border-slate-200 bg-white"
        >
          <table className="w-full min-w-[260px] border-collapse text-left text-[11px]">
            <thead className="bg-slate-100 font-bold text-slate-700">
              <tr>
                {headers.map((h, hi) => (
                  <th
                    key={hi}
                    className="border-b border-slate-200 px-2.5 py-1.5 whitespace-nowrap"
                  >
                    {renderInline(h, `th-${i}-${hi}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r, ri) => (
                <tr key={ri} className="hover:bg-blue-50/40">
                  {headers.map((_, ci) => (
                    <td key={ci} className="px-2.5 py-1.5 text-slate-700">
                      {renderInline(r[ci] ?? "", `td-${i}-${ri}-${ci}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }

    // Unordered list
    if (/^([•\-*]|\u2022)\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^([•\-*]|\u2022)\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^([•\-*]|\u2022)\s+/, ""));
        i++;
      }
      blocks.push(
        <ul key={`ul-${i}`} className="space-y-1 pl-4 list-disc marker:text-blue-500">
          {items.map((item, idx) => (
            <li key={idx} className="leading-snug">
              {renderInline(item, `li-${i}-${idx}`)}
            </li>
          ))}
        </ul>,
      );
      continue;
    }

    // Ordered list
    if (/^\d+[.)]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+[.)]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+[.)]\s+/, ""));
        i++;
      }
      blocks.push(
        <ol key={`ol-${i}`} className="space-y-1 pl-4 list-decimal marker:font-semibold marker:text-blue-600">
          {items.map((item, idx) => (
            <li key={idx} className="leading-snug">
              {renderInline(item, `oli-${i}-${idx}`)}
            </li>
          ))}
        </ol>,
      );
      continue;
    }

    // Default paragraph
    blocks.push(
      <p key={`p-${i}`} className="leading-relaxed">
        {renderInline(trimmed, `p-${i}`)}
      </p>,
    );
    i++;
  }

  return <div className="space-y-1.5 break-words">{blocks}</div>;
}
