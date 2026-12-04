# 06. Implementation Plan

> **For the AI coding tool:** do one step at a time, in order. A step is finished only when its check passes. Do not start the next phase with a failing test.

About 10 weeks plus 2 weeks buffer for one full-time developer. This is an estimate.

## Working rules

1. Before each step, read the PRD and the doc that step touches.
2. Say which files will change, then change them.
3. After each step run type check, lint, tests and build. Then commit.
4. One migration per schema change. Never edit an applied migration. Never reset a database that holds real data.
5. Never weaken a permission check or delete a test to make something pass.
6. If a library behaves differently from these docs, check its official docs and report it.

**Prompt to reuse:** "Read docs/01-PRD.md and docs/06-Implementation-Plan.md. Do step X.Y only. Follow the TRD and Backend Schema exactly. Show me how you verified it. Stop after this step."

**Build order note:** from phase 1, every change writes its `audit_log`, `task_event` and `notification` rows in the same transaction. The screens that show them come later.

## Phase 1: foundation (weeks 1 to 2)

- [ ] **1.1** Next.js 16 project, TypeScript strict, Tailwind, shadcn/ui, lint, Vitest, Playwright Test. Check: build passes.
- [ ] **1.2** Local PostgreSQL 18 with Docker Compose; validated env file. Check: app refuses to start with a missing variable.
- [ ] **1.3** Prisma 7, full schema, `npx prisma validate`, first migration, then the extra constraints migration, then `npx prisma generate`. Check: all tables exist; a self-review insert fails.
- [ ] **1.4** Better Auth, seed CEO, login, set and reset password. Send email directly through Resend until the queue exists (3.1). Check: public sign-up is refused.
- [ ] **1.5** 2FA and `requireUser()`. Check: a CEO without 2FA can reach only `/setup-2fa`.
- [ ] **1.6** `permissions.ts` with tests for every row of the PRD permission table.
- [ ] **1.7** App shell, design tokens, role-based navigation.
- [ ] **1.8** Users and teams: invite, edit, disable. Check: a disabled user's open session stops working.
- [ ] **1.9** Deploy to the server with Coolify, HTTPS, and database backups to R2. Check: one backup restored successfully.

## Phase 2: clients and tasks (weeks 3 to 5)

- [ ] **2.1** Clients and contacts, with fee hiding. Check: a member's responses never contain the retainer.
- [ ] **2.2** `visibleTasks` and `visibleClients` filters with tests.
- [ ] **2.3** Task create, assign, list, detail, comments, checklist, history.
- [ ] **2.4** Start, submit, approve, request changes. Check: self-approval and late submit are refused by the server.
- [ ] **2.5** Worker process and `lock-overdue`. Check: an overdue task locks within 1 minute, once.
- [ ] **2.6** Extension requests, extend, reassign, cancel, create again. Check: the miss survives reassignment.
- [ ] **2.7** File uploads to R2. Check: another member cannot download by guessing the link route.
- [ ] **2.8** Board and calendar views, filters.
- [ ] **2.9** Templates and recurring tasks. Check: running the job twice creates no duplicate.

## Phase 3: notifications, dashboards, reports (weeks 6 to 7)

- [ ] **3.1** In-app notifications and email queue.
- [ ] **3.2** 24 h and 2 h reminders without repeats.
- [ ] **3.3** Four role dashboards.
- [ ] **3.4** Metrics with tests on fixed sample data, including month edges in Pakistan time.
- [ ] **3.5** Weekly and monthly reports, charts, PDF and CSV export.

## Phase 4: records and proposals (weeks 8 to 9)

- [ ] **4.1** Notes with private and team visibility, search, pin.
- [ ] **4.2** Meetings and action item to task.
- [ ] **4.3** Client documents with versions and access levels.
- [ ] **4.4** Service catalogue and proposal builder. Check: total is calculated on the server.
- [ ] **4.5** Proposal PDF, send, accept, reject; acceptance creates draft tasks once.
- [ ] **4.6** Audit log screen.

## Phase 5: harden and launch (week 10)

- [ ] **5.1** Try every route and action as each role, including direct API calls with another user's IDs.
- [ ] **5.2** Security headers, rate limits, upload limits, dependency audit, secrets scan.
- [ ] **5.3** Phone layout, keyboard use, empty and error states.
- [ ] **5.4** Restore a production backup into a clean database.
- [ ] **5.5** Monitoring and the missed-lock-job alert.
- [ ] **5.6** One-week trial with 2 or 3 people, fix, train everyone, go live.

## Launch gate

These automated tests must pass:

1. A member cannot open another person's task by URL or API.
2. The server rejects a submit after the deadline.
3. A task submitted on time is not locked while in review.
4. Miss history survives reassignment.
5. A disabled user cannot log in and existing sessions end.
6. Nobody can approve their own task.

## Needed from the owner

| Item | Needed by |
| --- | --- |
| Domain name and server account | Step 1.9 |
| Cloudflare R2 keys | Step 1.9 |
| Resend account and verified sending domain | Step 1.4 |
| Team list with roles and job titles | Step 1.8 |
| Agency name, logo | Step 1.7 |
| Services with prices, proposal terms | Step 4.4 |
| Answers to the PRD's "Decisions to confirm" | Before step 2.3 |
