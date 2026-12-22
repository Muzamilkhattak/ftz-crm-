import { randomUUID } from "node:crypto";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getEnv } from "@/lib/env";
import { db } from "../server/db";

export function renderProposalPdfHtml(proposal: {
  number: number;
  title: string;
  clientCompany: string;
  currency: string;
  total: string;
  terms: string | null;
  validUntil: Date | null;
  items: { description: string; quantity: string; unitPrice: string }[];
}): string {
  const rows = proposal.items
    .map(
      (item) => `
        <tr>
          <td>${item.description}</td>
          <td>${item.quantity}</td>
          <td>${proposal.currency} ${item.unitPrice}</td>
        </tr>`,
    )
    .join("");

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Proposal #${proposal.number}</title>
    <style>
      body { font-family: "IBM Plex Sans", sans-serif; color: #1A1D1B; margin: 32px; background: #FFFFFF; }
      h1 { font-size: 20px; margin: 0 0 4px; }
      .meta { font-size: 12px; color: #575C58; margin-bottom: 24px; }
      table { width: 100%; border-collapse: collapse; font-size: 14px; margin-bottom: 16px; }
      th, td { border-bottom: 1px solid #DDDDD6; padding: 8px 10px; text-align: left; }
      th { background: #EFEFEA; }
      .total { font-size: 16px; font-weight: 600; text-align: right; }
    </style>
  </head>
  <body>
    <div>Agency CRM</div>
    <h1>${proposal.title}</h1>
    <div class="meta">Proposal #${proposal.number} · ${proposal.clientCompany}${
      proposal.validUntil
        ? ` · Valid until ${proposal.validUntil.toISOString().slice(0, 10)}`
        : ""
    }</div>
    <table>
      <thead>
        <tr><th>Description</th><th>Qty</th><th>Unit price</th></tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
    <div class="total">Total: ${proposal.currency} ${proposal.total}</div>
    ${proposal.terms ? `<p>${proposal.terms}</p>` : ""}
  </body>
</html>`;
}

export async function runProposalPdfJob(proposalId: string): Promise<string> {
  const proposal = await db.proposal.findUniqueOrThrow({
    where: { id: proposalId },
    include: {
      client: { select: { company: true } },
      items: { orderBy: { position: "asc" } },
    },
  });

  const html = renderProposalPdfHtml({
    number: proposal.number,
    title: proposal.title,
    clientCompany: proposal.client.company,
    currency: proposal.currency,
    total: proposal.total.toString(),
    terms: proposal.terms,
    validUntil: proposal.validUntil,
    items: proposal.items.map((i) => ({
      description: i.description,
      quantity: i.quantity.toString(),
      unitPrice: i.unitPrice.toString(),
    })),
  });

  const { chromium } = await import("playwright");
  const browser = await chromium.launch();
  let pdfBuffer: Buffer;
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "networkidle" });
    pdfBuffer = Buffer.from(await page.pdf({ format: "A4", printBackground: true }));
  } finally {
    await browser.close();
  }

  const env = getEnv();
  const pdfKey = `proposals/${randomUUID()}.pdf`;
  const client = new S3Client({
    region: "auto",
    endpoint: `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: env.R2_ACCESS_KEY_ID,
      secretAccessKey: env.R2_SECRET_ACCESS_KEY,
    },
  });

  await client.send(
    new PutObjectCommand({
      Bucket: env.R2_BUCKET,
      Key: pdfKey,
      Body: pdfBuffer,
      ContentType: "application/pdf",
    }),
  );

  await db.proposal.update({
    where: { id: proposalId },
    data: { pdfKey },
  });

  return pdfKey;
}
