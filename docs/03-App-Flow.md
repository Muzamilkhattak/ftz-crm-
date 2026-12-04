# 03. App Flow

> **For the AI coding tool:** build only these routes. Each button goes where this page says. Codes: **C** CEO, **M** Manager, **TL** Team Lead, **Mem** Member.

## Entry flow

```text
Invite email -> /set-password -> /login -> (CEO, Manager: /setup-2fa) -> /dashboard

/login
  wrong password        -> stay, "Email or password is incorrect"
  disabled user         -> stay, "This account is disabled"
  2FA enabled           -> /two-factor -> /dashboard
  C or M without 2FA    -> /setup-2fa (nothing else opens)
  "Forgot password"     -> /forgot-password -> email -> /set-password

Any app route without a session -> /login?next=<path>   (internal paths only)
```

## Routes

| Route | Page | Access |
| --- | --- | --- |
| `/login`, `/two-factor`, `/forgot-password`, `/set-password` | Auth screens | Public |
| `/setup-2fa` | QR code, verify, backup codes | Signed in |
| `/dashboard` | Role dashboard | All |
| `/tasks` | List, board, calendar (`?view=`) | All, scoped |
| `/tasks/new` | Create task (member: request task) | All |
| `/tasks/[id]` | Task detail | Scoped |
| `/approvals` | Review queue, extension requests, task requests | C, M, TL |
| `/clients`, `/clients/[id]` | List; client detail with tabs | All, scoped |
| `/clients/new` | Add client | C, M |
| `/meetings`, `/meetings/[id]` | List and detail | Attendees; C, M all |
| `/meetings/new` | Schedule meeting | C, M, TL |
| `/notes` | Search all visible notes | All |
| `/documents` | Client folders | All, scoped |
| `/proposals`, `/proposals/[id]`, `/proposals/new` | Proposals | C, M; TL own drafts |
| `/reports` | Weekly, monthly, client | All, scoped |
| `/notifications` | All notifications | All |
| `/settings/profile`, `/settings/security` | Name, password, 2FA, sessions | All |
| `/team/users`, `/team/teams` | Users and teams | C |
| `/setup/services`, `/setup/templates` | Service prices, task templates, recurring rules | C, M |
| `/audit-log` | Audit log | C |

A record the user may not see returns the **not found** page, so its existence is not revealed.

## Navigation

Desktop: left sidebar. Phone: bottom bar (Dashboard, Tasks, Approvals or Reports, More). Top bar: search (tasks and clients), **New** button, notification bell, user menu.

| Role | Sidebar |
| --- | --- |
| C | Dashboard, Tasks, Approvals, Clients, Meetings, Notes, Documents, Proposals, Reports, Team, Setup, Audit log |
| M | Same as C without Team and Audit log |
| TL | Dashboard, Tasks, Approvals, Clients, Meetings, Notes, Documents, Proposals, Reports |
| Mem | Dashboard, Tasks, Clients, Meetings, Notes, Documents, Reports |

## Task detail: buttons by status

Layout: title, status and countdown on top; description, checklist, files and comments on the left; people, dates, client and history on the right.

| Status | Button | Who | Result |
| --- | --- | --- | --- |
| `DRAFT` | Assign | C, M, TL own team | Pick assignee, reviewer, deadline: `ASSIGNED` |
| `ASSIGNED` | Start | Assignee | `IN_PROGRESS` |
| `ASSIGNED`, `IN_PROGRESS`, `CHANGES_REQUESTED` | Submit for review | Assignee | `IN_REVIEW` (note and files optional) |
| same | Request extension | Assignee, TL | Creates a pending request |
| `IN_REVIEW` | Approve | Reviewer; C, M; TL own team | `APPROVED` |
| `IN_REVIEW` | Request changes | Same | Comment and new deadline required: `CHANGES_REQUESTED` |
| `LOCKED` | Request extension | Assignee, TL | Reason and wanted date |
| `LOCKED` | Extend / Reassign | C, M | Reason and new deadline required: `ASSIGNED` |
| Any open status | Edit deadline / Reassign | C, M | Reason required, written to history |
| Any open status | Cancel | C, M | Reason required: `CANCELLED` |
| `APPROVED`, `CANCELLED` | Create again | C, M, TL own team | New linked `DRAFT` |

"Open" means not `APPROVED` and not `CANCELLED`. The assignee can never approve. The reviewer must be a C, M, or the Team Lead of the assignee's team, and not the assignee.

Dragging a card on the board performs the same actions with the same checks. A move that needs input opens the dialog first. Nobody can drag a card into or out of `LOCKED`.

## Other buttons

| Page | Button | Goes to / does |
| --- | --- | --- |
| Dashboard | Any number or card | The matching filtered list, e.g. `/tasks?status=LOCKED` |
| Dashboard | Task row | `/tasks/[id]` |
| Tasks | New task | `/tasks/new`, save returns to `/tasks/[id]` |
| Approvals | Open | `/tasks/[id]`; after a decision, next item in queue |
| Approvals | Approve or reject extension | Approve needs new deadline; reject needs reason |
| Clients | Add client | `/clients/new` then `/clients/[id]` |
| Client detail | Tabs | Overview, Tasks, Notes, Meetings, Files, Proposals, Activity |
| Client detail | New task / meeting / proposal | Form with client already filled |
| Meeting detail | Create task (on action item) | Task dialog with title and client filled; stays on meeting |
| Documents | Upload / New version | Upload dialog |
| Proposal | Save draft | Stays; total recalculated on server |
| Proposal | Preview PDF | Opens PDF in new tab |
| Proposal | Send | Confirm recipient, send email, `SENT`, locked from editing |
| Proposal | Mark accepted / rejected | C, M. Accepted: client Active, draft tasks created, show their list |
| Proposal | Duplicate | New draft |
| Reports | Export | PDF or CSV download |
| Bell | Notification | Marks read, opens its link |
| Team | Add user | Dialog, sends invite |
| Team | Disable user | Confirm, end sessions, show their open tasks to reassign |

## Key journeys

```text
Normal:   Lead assigns -> member starts -> submits -> lead approves
Revision: submits -> changes requested (+ new deadline) -> submits again
Missed:   deadline passes -> LOCKED + miss recorded -> member requests extension
          -> manager extends or reassigns -> ASSIGNED (miss stays)
Sales:    add client as Lead -> proposal -> send -> accepted -> Active -> assign draft tasks
```

## Page states

Every list and form has: **loading** (skeleton), **empty** (one sentence and the next action), **error** (what failed and a retry button), **no permission** (not found page). Buttons disable while saving. If a task changed while open (for example it just locked), show "This task changed" and reload it.
