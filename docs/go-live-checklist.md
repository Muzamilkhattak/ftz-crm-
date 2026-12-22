# Trial & Go-Live Checklist (Step 5.6)

## Owner Items (`docs/06-Implementation-Plan.md`)

| Item | Needed by | Status |
| --- | --- | --- |
| Domain name and server account | Step 1.9 | Pending owner input |
| Cloudflare R2 keys | Step 1.9 | Pending owner input |
| Resend account and verified sending domain | Step 1.4 | Pending owner input |
| Team list with roles and job titles | Step 1.8 | Pending owner input |
| Agency name, logo | Step 1.7 | Pending owner input (using `Agency CRM` wordmark) |
| Services with prices, proposal terms | Step 4.4 | Pending owner input |
| Answers to PRD "Decisions to confirm" | Before 2.3 | Defaults applied |

## 1-Week Trial Checklist (2–3 Users)

1. Seed CEO account, sign in, and complete `/setup-2fa`.
2. Invite 1 Manager and 1–2 Members via `/team/users`; confirm invite emails arrive and passwords (12+ chars) are set via `/set-password`.
3. Create 1 test client, 2 tasks (one due soon, one overdue), and verify `lock-overdue` locks the overdue task within 1 minute.
4. Submit a task before deadline, approve as reviewer, and confirm `task_miss` is never created for on-time work.
5. Upload a file (<50 MB) and verify another Member without task access receives `404` on `/api/documents/[id]/download`.
6. Create and accept a proposal; confirm client becomes `ACTIVE` and `DRAFT` tasks are created once.

## One-Page Training Guide (`docs/03-App-Flow.md`)

- **Signing in:** Go to `/login`. CEO and Managers must complete `/setup-2fa` on first login and enter a 6-digit code at `/two-factor` on future logins.
- **Tasks (`/tasks`):** Switch between List, Board, and Calendar views. Click **Start** when beginning a task (`ASSIGNED -> IN_PROGRESS`), then **Submit for review** before the deadline.
- **Deadlines & Extensions:** If a deadline passes before submission, the task becomes **Locked** and records a miss. Use **Request extension** to ask a Manager/CEO for a new deadline.
- **Approvals (`/approvals`):** Reviewers, Team Leads (own team), Managers, and CEO can **Approve** or **Request changes** (with a comment and new deadline). Nobody can approve their own task.
- **Clients, Notes, Meetings, Documents:** Access only the clients and files linked to your work. Private notes are visible only to their author.
- **Reports (`/reports`):** Weekly summaries arrive Monday at 9:00 AM PKT; monthly summaries arrive on the 1st at 9:00 AM PKT.
