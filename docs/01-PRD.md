# 01. PRD: Product Requirements

> **For the AI coding tool:** this is the source of truth for *what* to build. If any other doc conflicts with this one on behaviour, this one wins. On table and column names, the Backend Schema doc wins. Do not add features that are not listed. If something is unclear, ask; do not guess.

## Product

An internal CRM for a 360° digital marketing agency (maximum about 10 people). It replaces chat-and-memory task tracking with one place for tasks, deadlines, approvals, clients, notes, meetings, files, proposals and performance reports.

**Goals**

1. Every task has one owner, one reviewer and one deadline.
2. A missed deadline is recorded automatically and cannot be hidden.
3. Management sees weekly and monthly performance without asking anyone.
4. Each person sees only what their role allows.

**Constraints:** web app, works on desktop and phone, English UI, times shown in Pakistan time (Asia/Karachi), low running cost, one developer.

## Roles

| Role | Code | Who |
| --- | --- | --- |
| CEO (Super Admin) | `ceo` | Owner. Full control. |
| Manager | `manager` | Runs operations and clients. |
| Team Lead | `team_lead` | Leads one team. |
| Team Member | `member` | Does the work. |

Job title (Social Media Manager, Editor, Videographer, Developer) is a separate text field and grants no permission. Each user belongs to at most one team.

**"Own team"** means tasks whose assignee is in a team this Team Lead leads.

## Permissions

| Action | CEO | Manager | Team Lead | Member |
| --- | --- | --- | --- | --- |
| Create, disable users; change roles | Yes | No | No | No |
| Add, edit clients | Yes | Yes | No | No |
| View clients | All | All | Clients with own-team tasks | Clients with own tasks |
| See client fees | Yes | Yes | No | No |
| Create, assign tasks | Yes | Yes | Own team | Request only |
| Submit own task | Yes | Yes | Yes | Yes |
| Approve, request changes | Yes | Yes | Own team | No |
| Extend, reassign, cancel, unlock | Yes | Yes | Request only | Request only |
| Reports | All | All | Own team | Own |
| Proposals | Create, send | Create, send | Draft | No access |
| Audit log | Yes | No | No | No |

Nobody can approve their own work. The reviewer must be a different person from the assignee.

## Features

### AUTH: accounts and login

- **AUTH-1** No public sign-up. The CEO creates each user: name, email, job title, role, team.
- **AUTH-2** The user gets a one-time invite link by email (valid 24 hours) and sets their own password (minimum 12 characters). The CEO never sees it.
- **AUTH-3** Two-factor login (authenticator app plus backup codes) is mandatory for CEO and Manager, optional for others. A CEO or Manager without it can only reach the setup screen.
- **AUTH-4** Forgot password by email link. Users can see their sessions and log out everywhere.
- **AUTH-5** Users are disabled, never deleted. Disabling ends all sessions at once and lists their open tasks for reassignment.

### TASK: tasks, approval, lock

- **TASK-1** Fields: title, description, client (optional for internal work), type (post, reel, edit, shoot, dev, other), priority (low, normal, high, urgent), assignee, reviewer, start date, due date and time, checklist, attachments or Google Drive links, comments, history.
- **TASK-2** Statuses: `DRAFT`, `ASSIGNED`, `IN_PROGRESS`, `IN_REVIEW`, `CHANGES_REQUESTED`, `APPROVED`, `LOCKED`, `CANCELLED`.
- **TASK-3** A member's task request is saved as a `DRAFT` without assignee. A Manager or Team Lead completes and assigns it.
- **TASK-4** Lifecycle: assignee starts (`IN_PROGRESS`), submits (`IN_REVIEW`), reviewer approves (`APPROVED`) or requests changes (`CHANGES_REQUESTED`). Requesting changes requires a comment and a new revision deadline.
- **TASK-5** **Lock rule:** if a task in `ASSIGNED`, `IN_PROGRESS` or `CHANGES_REQUESTED` passes its deadline, it becomes `LOCKED` within 1 minute. The server also refuses a late submit immediately, even before the lock job runs.
- **TASK-6** A task submitted on time never locks, even if the review is late.
- **TASK-7** While locked, the assignee can view, comment and request an extension. Nothing else. An extension can also be requested before the deadline.
- **TASK-8** CEO or Manager can extend (new deadline), reassign or cancel. A reason is mandatory.
- **TASK-9** A miss is permanent. It stays on the record of the person who held the task when it locked, even after extension or reassignment.
- **TASK-10** The first deadline is kept forever as the original deadline. Extensions change only the current deadline.
- **TASK-11** `APPROVED` and `CANCELLED` tasks are read-only. "Create again" makes a new linked task.
- **TASK-12** Reminders 24 hours and 2 hours before the deadline. On lock, alert the assignee, reviewer, Team Lead and Managers.
- **TASK-13** Task templates with ordered steps (example, Reel: script, shoot, edit, review, publish). Each step becomes its own task.
- **TASK-14** Recurring rules (daily, weekly, monthly) create tasks from a template, never twice for the same date.
- **TASK-15** Views: list, Kanban, calendar. Filters: client, person, status, type, date range.

### CLIENT: clients

- **CLIENT-1** Company, contacts, services (SMM, SEO, ads, web, video), status (Lead, Active, Paused, Closed), account owner, monthly retainer, currency.
- **CLIENT-2** Client page shows tasks, notes, meetings, files (including brand assets), proposals and an activity timeline.

### NOTE, MEET, DOC

- **NOTE-1** A note belongs to one client, task or meeting. Private (author only, not even the CEO) or team (anyone who can see the parent). Search and pin.
- **MEET-1** Title, date and time, client, attendees, meeting link, agenda, minutes.
- **MEET-2** Turn an action item into a task in one click; the task keeps a link to the meeting.
- **DOC-1** Folders per client, upload, versions, preview and download. Access: everyone who can see the client, or management only (CEO and Manager).
- **DOC-2** Upload limit 50 MB per file (images, PDF, Office files, ZIP). Raw video stays on Google Drive as a link.

### PROP: proposals

- **PROP-1** Service catalogue with default prices.
- **PROP-2** Proposal for a client or lead: line items, quantity, price, automatic total, currency (PKR default, or USD), terms, valid-until date.
- **PROP-3** Branded PDF. Sent by email from the app.
- **PROP-4** Status: Draft, Sent, Accepted, Rejected. A sent proposal cannot be edited; duplicate it instead.
- **PROP-5** CEO or Manager marks Accepted. The client becomes Active and `DRAFT` tasks are created from the templates linked to those services.

### REPORT: insights

| Report | When | Who receives |
| --- | --- | --- |
| My week | Monday 9:00 | Every user |
| Team weekly | Monday 9:00 | Team Lead, Managers |
| Agency monthly | 1st of month, 9:00 | CEO, Managers |
| Client monthly (PDF) | On demand | Manager, CEO |

| Metric | Definition |
| --- | --- |
| On-time % | Tasks first submitted by the original deadline ÷ tasks whose original deadline fell in the period and has passed. Drafts, and cancelled tasks that were never missed, are excluded. |
| Missed | Tasks locked at least once in the period. |
| Revision rounds | Number of times changes were requested. |
| Turnaround | Time from assignment to approval. |
| Review delay | Time from submit to the reviewer's decision. |
| Workload | Open tasks per person right now. |

Charts in app, email summary, PDF and CSV export.

### DASH, NOTIF, AUDIT

| Role | Dashboard shows |
| --- | --- |
| CEO | Agency on-time %, active clients, locked tasks, proposal pipeline, workload |
| Manager | Pending approvals, locked tasks, due today, client status, meetings |
| Team Lead | Team tasks, review queue, workload |
| Member | Today, this week, changes requested, locked, meetings |

- **NOTIF-1** In-app and email: new task, reminder, lock, submission, approval, changes requested, extension decision, comment, mention.
- **AUDIT-1** Append-only log of logins, user and role changes, task status changes, deletions, fee changes and proposal sends. CEO only.

## Quality requirements

- Role **and** ownership checked on the server for every read and write.
- Main pages usable in under 2 seconds on a normal connection.
- Daily off-server backup; restore tested monthly.
- Keyboard usable, readable contrast, works at 360 px width.

## Scope

**Version 1:** everything above.

**Phase 2 (do not build now):** client portal, invoicing and payments, WhatsApp, Google Calendar sync, attendance and leave, native mobile app, AI summaries.

**Never in this project:** social auto-posting, ad spend control, payroll or accounting, video or design editor, public SaaS, storing client social media passwords.

## Done means

1. A member cannot open another person's task by URL or API.
2. A submit after the deadline is rejected by the server.
3. A task submitted on time is never locked while waiting for review.
4. Miss history survives reassignment.
5. A disabled user cannot log in and their sessions end.
6. Nobody can approve their own task.

## Decisions to confirm

These defaults are assumed. Change them before building if they are wrong.

| Question | Default used |
| --- | --- |
| Grace period after deadline | None |
| Can a Team Lead move a deadline or unlock? | No, request only |
| Who creates meetings | CEO, Manager, Team Lead |
| Who uploads to client folders | CEO, Manager, Team Lead (members attach to their own tasks) |
| Proposal currency | PKR, USD optional |
| Weekly report time | Monday 9:00 PKT |
| Deadline moved before it passed (for example, client delay) | On-time % still uses the original deadline |
