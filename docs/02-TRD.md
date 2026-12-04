# 02. TRD: Technical Requirements

> **For the AI coding tool:** use exactly these tools. Do not swap a library, add a service or upgrade a major version without asking. Versions were checked on 3 December 2026.

## Stack

| Layer | Choice | Notes |
| --- | --- | --- |
| Runtime | Node.js 24 LTS | [Release schedule](https://nodejs.org/about/releases/). ESM project. |
| Framework | Next.js 16, App Router | Latest patched 16.x. Route guard file is `proxy.ts`, not `middleware.ts`. |
| Language | TypeScript 5.9, strict | No `any` in server code. |
| UI | Tailwind CSS, shadcn/ui, lucide-react | Follow the UI UX Brief doc. |
| Charts, drag and drop | Recharts, dnd-kit | |
| Validation | Zod | Every input, on the server. |
| Database | PostgreSQL 18 | |
| ORM | **Prisma 7, pinned** | See the warning below. |
| Login | Better Auth, latest stable 1.x | Plugins: `admin`, `twoFactor`, `nextCookies`. Not a beta build. |
| Background jobs | [pg-boss](https://github.com/timgit/pg-boss) | Runs on PostgreSQL in its own pgboss schema; keep that out of Prisma. No Redis. |
| Files | Cloudflare R2, private bucket | S3 API, signed URLs. |
| Email | Resend | |
| PDF | Playwright (Chromium) | Runs in the worker only. |
| Tests | Vitest, Playwright Test | |
| Deploy | Docker on Coolify | |

## Prisma warning

A plain `npm install prisma` now [installs Prisma 8](https://www.prisma.io/changelog/2026-10-02). This project uses 7:

```bash
npm install prisma@7 --save-dev
npm install @prisma/client@7 @prisma/adapter-pg@7 dotenv tsx
```

Rules that [differ from older tutorials](https://www.prisma.io/docs/guides/upgrade-prisma-orm/v7):

- `package.json` has `"type": "module"`.
- The generator is `prisma-client` and needs an `output` path.
- `PrismaClient` needs a driver adapter.
- The database URL lives in `prisma.config.ts`, and `.env` is not loaded automatically.
- `migrate dev` does not run generate or seed. Run them yourself.

```ts
// prisma.config.ts
import "dotenv/config";
import { defineConfig, env } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations", seed: "tsx prisma/seed.ts" },
  datasource: { url: env("DATABASE_URL") },
});
```

```ts
// src/server/db.ts
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
export const db = new PrismaClient({ adapter });
```

## Architecture

One repository, one database, two processes from the same code:

- **web:** Next.js (pages, Server Actions, route handlers).
- **worker:** pg-boss (lock, reminders, recurring tasks, reports, email, PDF).

```text
prisma/            schema.prisma, migrations/, seed.ts
src/app/           routes only (see App Flow doc)
src/components/    ui/ (shadcn) and feature components
src/server/        db.ts, auth.ts, permissions.ts
src/server/<module>/  tasks, clients, users, notes, meetings,
                      documents, proposals, reports, notifications
src/worker/        index.ts and one file per job
src/lib/           zod schemas, dates, money, constants
proxy.ts           inside src/
```

**Layer rules**

1. Pages, actions and route handlers call functions in `src/server/<module>`. They never query Prisma directly.
2. Every server function takes the signed-in `actor` and checks role and ownership through `permissions.ts`.
3. Every Server Action is a public endpoint: check the session and validate input with Zod inside it.
4. `proxy.ts` only redirects visitors without a session cookie. It is not the security check.
5. List queries filter by what the actor may see. Never fetch everything and hide it in the UI.
6. Use `select` so that `retainerAmount` is never sent to Team Leads or Members.
7. A status change, its history row and its notifications are written in one transaction.
8. Store UTC. Convert to Asia/Karachi only for display, date pickers and report periods.
9. Money is `Decimal`. Never use floating point.

## Background jobs

| Job | Schedule | Rule |
| --- | --- | --- |
| `lock-overdue` | Every minute | SQL in Backend Schema doc. Safe to run twice. |
| `reminders` | Every 5 minutes | 24 h and 2 h; unique `dedupeKey` stops repeats. |
| `recurring` | Every 15 minutes | Unique `occurrenceKey` stops duplicate tasks. |
| `weekly-reports` | Monday 9:00 PKT | |
| `monthly-report` | 1st, 9:00 PKT | |
| `send-email` | Queued | Retry with backoff. |
| `proposal-pdf` | Queued | Save to R2 and set `pdfKey`. |
| `cleanup` | Nightly | Expired sessions and verification rows, abandoned uploads. |

## Files

1. Browser asks the server for an upload URL. Server checks permission, type and size (50 MB max).
2. Browser uploads to R2 with a signed URL valid for 5 minutes.
3. Server confirms the object exists and its real size, then creates the version row.
4. Downloads go through an app route that checks permission and redirects to a short-lived signed URL.

Object keys are random IDs, never user file names. The bucket is never public.

## Environment variables

```text
DATABASE_URL
BETTER_AUTH_SECRET          32+ random characters
BETTER_AUTH_URL             https://crm.yourdomain.com
R2_ACCOUNT_ID  R2_ACCESS_KEY_ID  R2_SECRET_ACCESS_KEY  R2_BUCKET
RESEND_API_KEY  EMAIL_FROM
SEED_CEO_NAME  SEED_CEO_EMAIL  SEED_CEO_PASSWORD
```

Commit `.env.example` only. Validate all variables with Zod at startup.

## Security requirements

- Passwords hashed by Better Auth, minimum 12 characters; rate limiting stored in the database.
- Cookies HttpOnly, Secure, SameSite. Sessions expire after 7 days of inactivity.
- Security headers: Content-Security-Policy, HSTS, `X-Content-Type-Options`, `Referrer-Policy`, `frame-ancestors 'none'`.
- No raw HTML from users. Parameterised queries only.
- Route handlers that change data check the request origin.
- Never log passwords, tokens, cookies or file URLs.
- Database port closed to the internet. SSH by key only. Automatic OS security updates.
- The Coolify dashboard is itself a target: strong password, two-factor, restricted access.
- Dependencies reviewed monthly; critical patches at once.

## Hosting and operations

- **Server:** [OVHcloud VPS-1](https://www.ovhcloud.com/en/vps/), Mumbai, 2 vCores, 4 GB RAM, 40 GB disk, from $4.54/month when checked. Confirm the price for your billing term.
- **Platform:** Coolify (self-hosted) runs web, worker and PostgreSQL, and handles HTTPS.
- **Memory:** building Next.js and running Chromium on 4 GB is tight. Add a swap file, or build the image in GitHub Actions.
- **Environments:** local (Docker Compose PostgreSQL) and production. Add staging before real client data if budget allows.
- **Migrations:** `prisma migrate deploy` before the new version starts. Never `db push` or `migrate reset` on production.
- **Backups:** [Coolify scheduled dumps](https://coolify.io/docs/databases/backups) daily to a separate [R2 bucket](https://coolify.io/docs/knowledge-base/s3/r2), encrypted, 30 days kept, restore tested monthly. Dumps give no point-in-time recovery: up to one day of data can be lost.
- **Monitoring:** uptime check, error tracking, alert if `lock-overdue` has not run for 5 minutes, alert at 80% disk.

## Do not use

Prisma 8, `middleware.ts`, NextAuth, Firebase, Supabase Auth, Redis, MongoDB, public storage buckets, permission checks only in the UI, cron timers inside the web process.
