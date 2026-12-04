# 05. Backend Schema

> **For the AI coding tool:** copy this schema as written. Do not rename tables, columns or enum values. Change the schema only through a new migration.

**Checked:** relations were checked by script, and an SQL translation of this schema plus the extra constraints and lock query ran on a local PostgreSQL 16. The Prisma tool itself was not run, and the target is PostgreSQL 18. Run `npx prisma validate` before the first migration. The `schema.prisma` file shared with these docs is the tested copy; prefer it over retyping.

## Map

| Area | Tables |
| --- | --- |
| Login | `user`, `session`, `account`, `verification`, `twoFactor`, `rateLimit` |
| People and clients | `team`, `client`, `contact` |
| Tasks | `task`, `task_event`, `task_miss`, `task_comment`, `checklist_item`, `extension_request`, `task_template`, `task_template_step`, `recurring_rule` |
| Work records | `note`, `meeting`, `meeting_attendee`, `document`, `document_version` |
| Sales | `service_item`, `proposal`, `proposal_item` |
| System | `notification`, `audit_log` |

Key ideas: `task.dueAt` is the current deadline and `originalDueAt` never changes. `task_miss` is the permanent record of who missed what. `version` stops two people overwriting each other.

## prisma/schema.prisma

```prisma
generator client {
  provider = "prisma-client"
  output   = "../src/generated/prisma"
}

datasource db {
  provider = "postgresql"
}

enum TaskStatus {
  DRAFT
  ASSIGNED
  IN_PROGRESS
  IN_REVIEW
  CHANGES_REQUESTED
  APPROVED
  LOCKED
  CANCELLED
}

enum TaskType {
  POST
  REEL
  EDIT
  SHOOT
  DEV
  OTHER
}

enum Priority {
  LOW
  NORMAL
  HIGH
  URGENT
}

enum ClientStatus {
  LEAD
  ACTIVE
  PAUSED
  CLOSED
}

enum ProposalStatus {
  DRAFT
  SENT
  ACCEPTED
  REJECTED
}

enum RequestStatus {
  PENDING
  APPROVED
  REJECTED
}

enum Visibility {
  PRIVATE
  TEAM
  MANAGEMENT
}

// ---------- Auth (Better Auth) ----------

model User {
  id               String    @id
  name             String
  email            String    @unique
  emailVerified    Boolean   @default(false)
  image            String?
  role             String    @default("member")
  banned           Boolean   @default(false)
  banReason        String?
  banExpires       DateTime? @db.Timestamptz(3)
  twoFactorEnabled Boolean   @default(false)
  jobTitle         String?
  teamId           String?
  createdAt        DateTime  @default(now()) @db.Timestamptz(3)
  updatedAt        DateTime  @updatedAt @db.Timestamptz(3)

  team             Team?              @relation("TeamMembers", fields: [teamId], references: [id])
  leadsTeams       Team[]             @relation("TeamLead")
  sessions         Session[]
  accounts         Account[]
  twoFactors       TwoFactor[]
  assignedTasks    Task[]             @relation("TaskAssignee")
  reviewTasks      Task[]             @relation("TaskReviewer")
  createdTasks     Task[]             @relation("TaskCreator")
  ownedClients     Client[]
  taskEvents       TaskEvent[]
  taskMisses       TaskMiss[]
  taskComments     TaskComment[]
  extensionAsked   ExtensionRequest[] @relation("ExtensionRequester")
  extensionDecided ExtensionRequest[] @relation("ExtensionDecider")
  recurringAssign  RecurringRule[]    @relation("RuleAssignee")
  recurringReview  RecurringRule[]    @relation("RuleReviewer")
  notes            Note[]
  meetingsCreated  Meeting[]
  meetingSeats     MeetingAttendee[]
  documentVersions DocumentVersion[]
  proposals        Proposal[]
  notifications    Notification[]
  auditLogs        AuditLog[]

  @@index([teamId])
  @@map("user")
}

model Session {
  id             String   @id
  userId         String
  token          String   @unique
  expiresAt      DateTime @db.Timestamptz(3)
  ipAddress      String?
  userAgent      String?
  impersonatedBy String?
  createdAt      DateTime @default(now()) @db.Timestamptz(3)
  updatedAt      DateTime @updatedAt @db.Timestamptz(3)
  user           User     @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@map("session")
}

model Account {
  id                    String    @id
  userId                String
  accountId             String
  providerId            String
  accessToken           String?
  refreshToken          String?
  accessTokenExpiresAt  DateTime? @db.Timestamptz(3)
  refreshTokenExpiresAt DateTime? @db.Timestamptz(3)
  scope                 String?
  idToken               String?
  password              String?
  createdAt             DateTime  @default(now()) @db.Timestamptz(3)
  updatedAt             DateTime  @updatedAt @db.Timestamptz(3)
  user                  User      @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@map("account")
}

model Verification {
  id         String   @id
  identifier String
  value      String
  expiresAt  DateTime @db.Timestamptz(3)
  createdAt  DateTime @default(now()) @db.Timestamptz(3)
  updatedAt  DateTime @updatedAt @db.Timestamptz(3)

  @@index([identifier])
  @@map("verification")
}

model TwoFactor {
  id                      String    @id
  userId                  String
  secret                  String
  backupCodes             String
  verified                Boolean   @default(true)
  failedVerificationCount Int       @default(0)
  lockedUntil             DateTime? @db.Timestamptz(3)
  user                    User      @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@index([secret])
  @@map("twoFactor")
}

model RateLimit {
  id          String @id
  key         String @unique
  count       Int
  lastRequest BigInt

  @@map("rateLimit")
}

// ---------- Teams and clients ----------

model Team {
  id      String  @id @default(uuid(7))
  name    String  @unique
  leadId  String?
  lead    User?   @relation("TeamLead", fields: [leadId], references: [id])
  members User[]  @relation("TeamMembers")

  @@map("team")
}

model Client {
  id             String       @id @default(uuid(7))
  company        String
  status         ClientStatus @default(LEAD)
  services       String[]
  ownerId        String
  retainerAmount Decimal?     @db.Decimal(12, 2)
  currency       String       @default("PKR")
  createdAt      DateTime     @default(now()) @db.Timestamptz(3)
  updatedAt      DateTime     @updatedAt @db.Timestamptz(3)
  deletedAt      DateTime?    @db.Timestamptz(3)

  owner          User            @relation(fields: [ownerId], references: [id])
  contacts       Contact[]
  tasks          Task[]
  recurringRules RecurringRule[]
  notes          Note[]
  meetings       Meeting[]
  documents      Document[]
  proposals      Proposal[]

  @@index([status])
  @@index([ownerId])
  @@map("client")
}

model Contact {
  id       String  @id @default(uuid(7))
  clientId String
  name     String
  email    String?
  phone    String?
  client   Client  @relation(fields: [clientId], references: [id], onDelete: Cascade)

  @@index([clientId])
  @@map("contact")
}

// ---------- Tasks ----------

model Task {
  id               String     @id @default(uuid(7))
  clientId         String?
  title            String
  description      String?
  type             TaskType   @default(OTHER)
  status           TaskStatus @default(DRAFT)
  priority         Priority   @default(NORMAL)
  createdById      String
  assigneeId       String?
  reviewerId       String?
  parentTaskId     String?
  recurringRuleId  String?
  meetingId        String?
  occurrenceKey    String?    @unique
  startAt          DateTime?  @db.Timestamptz(3)
  originalDueAt    DateTime?  @db.Timestamptz(3)
  dueAt            DateTime?  @db.Timestamptz(3)
  firstSubmittedAt DateTime?  @db.Timestamptz(3)
  submittedAt      DateTime?  @db.Timestamptz(3)
  approvedAt       DateTime?  @db.Timestamptz(3)
  lockedAt         DateTime?  @db.Timestamptz(3)
  revisionCount    Int        @default(0)
  version          Int        @default(0)
  createdAt        DateTime   @default(now()) @db.Timestamptz(3)
  updatedAt        DateTime   @updatedAt @db.Timestamptz(3)

  client            Client?            @relation(fields: [clientId], references: [id])
  createdBy         User               @relation("TaskCreator", fields: [createdById], references: [id])
  assignee          User?              @relation("TaskAssignee", fields: [assigneeId], references: [id])
  reviewer          User?              @relation("TaskReviewer", fields: [reviewerId], references: [id])
  parentTask        Task?              @relation("TaskCopy", fields: [parentTaskId], references: [id])
  copies            Task[]             @relation("TaskCopy")
  recurringRule     RecurringRule?     @relation(fields: [recurringRuleId], references: [id])
  meeting           Meeting?           @relation(fields: [meetingId], references: [id])
  events            TaskEvent[]
  misses            TaskMiss[]
  comments          TaskComment[]
  checklist         ChecklistItem[]
  extensionRequests ExtensionRequest[]
  notes             Note[]
  documents         Document[]

  @@index([assigneeId, status])
  @@index([reviewerId, status])
  @@index([status, dueAt])
  @@index([clientId])
  @@index([originalDueAt])
  @@index([meetingId])
  @@map("task")
}

model TaskEvent {
  id        String   @id @default(uuid(7))
  taskId    String
  actorId   String?
  action    String
  fromValue String?
  toValue   String?
  reason    String?
  createdAt DateTime @default(now()) @db.Timestamptz(3)
  task      Task     @relation(fields: [taskId], references: [id])
  actor     User?    @relation(fields: [actorId], references: [id], onDelete: Restrict)

  @@index([taskId, createdAt])
  @@map("task_event")
}

model TaskMiss {
  id         String   @id @default(uuid(7))
  taskId     String
  assigneeId String
  missedDue  DateTime @db.Timestamptz(3)
  lockedAt   DateTime @default(now()) @db.Timestamptz(3)
  task       Task     @relation(fields: [taskId], references: [id])
  assignee   User     @relation(fields: [assigneeId], references: [id])

  @@unique([taskId, missedDue])
  @@index([assigneeId, lockedAt])
  @@map("task_miss")
}

model TaskComment {
  id        String   @id @default(uuid(7))
  taskId    String
  authorId  String
  body      String
  createdAt DateTime @default(now()) @db.Timestamptz(3)
  task      Task     @relation(fields: [taskId], references: [id])
  author    User     @relation(fields: [authorId], references: [id])

  @@index([taskId, createdAt])
  @@map("task_comment")
}

model ChecklistItem {
  id       String  @id @default(uuid(7))
  taskId   String
  label    String
  done     Boolean @default(false)
  position Int     @default(0)
  task     Task    @relation(fields: [taskId], references: [id], onDelete: Cascade)

  @@index([taskId])
  @@map("checklist_item")
}

model ExtensionRequest {
  id             String        @id @default(uuid(7))
  taskId         String
  requestedById  String
  requestedDueAt DateTime      @db.Timestamptz(3)
  reason         String
  status         RequestStatus @default(PENDING)
  decidedById    String?
  decidedAt      DateTime?     @db.Timestamptz(3)
  createdAt      DateTime      @default(now()) @db.Timestamptz(3)
  task           Task          @relation(fields: [taskId], references: [id])
  requestedBy    User          @relation("ExtensionRequester", fields: [requestedById], references: [id])
  decidedBy      User?         @relation("ExtensionDecider", fields: [decidedById], references: [id])

  @@index([status])
  @@index([taskId])
  @@map("extension_request")
}

model TaskTemplate {
  id    String             @id @default(uuid(7))
  name  String             @unique
  steps TaskTemplateStep[]
  rules RecurringRule[]
  items ServiceItem[]

  @@map("task_template")
}

model TaskTemplateStep {
  id         String       @id @default(uuid(7))
  templateId String
  position   Int
  title      String
  type       TaskType     @default(OTHER)
  dueInDays  Int
  template   TaskTemplate @relation(fields: [templateId], references: [id], onDelete: Cascade)

  @@unique([templateId, position])
  @@map("task_template_step")
}

model RecurringRule {
  id         String       @id @default(uuid(7))
  templateId String
  clientId   String?
  assigneeId String
  reviewerId String
  cron       String
  active     Boolean      @default(true)
  nextRunAt  DateTime     @db.Timestamptz(3)
  template   TaskTemplate @relation(fields: [templateId], references: [id])
  client     Client?      @relation(fields: [clientId], references: [id])
  assignee   User         @relation("RuleAssignee", fields: [assigneeId], references: [id])
  reviewer   User         @relation("RuleReviewer", fields: [reviewerId], references: [id])
  tasks      Task[]

  @@index([active, nextRunAt])
  @@map("recurring_rule")
}

// ---------- Notes, meetings, documents ----------

model Note {
  id         String     @id @default(uuid(7))
  authorId   String
  clientId   String?
  taskId     String?
  meetingId  String?
  body       String
  visibility Visibility @default(TEAM)
  pinned     Boolean    @default(false)
  createdAt  DateTime   @default(now()) @db.Timestamptz(3)
  updatedAt  DateTime   @updatedAt @db.Timestamptz(3)
  author     User       @relation(fields: [authorId], references: [id])
  client     Client?    @relation(fields: [clientId], references: [id])
  task       Task?      @relation(fields: [taskId], references: [id])
  meeting    Meeting?   @relation(fields: [meetingId], references: [id])

  @@index([clientId])
  @@index([taskId])
  @@index([meetingId])
  @@map("note")
}

model Meeting {
  id          String            @id @default(uuid(7))
  clientId    String?
  createdById String
  title       String
  startsAt    DateTime          @db.Timestamptz(3)
  endsAt      DateTime?         @db.Timestamptz(3)
  link        String?
  agenda      String?
  minutes     String?
  client      Client?           @relation(fields: [clientId], references: [id])
  createdBy   User              @relation(fields: [createdById], references: [id])
  attendees   MeetingAttendee[]
  notes       Note[]
  actionTasks Task[]

  @@index([startsAt])
  @@index([clientId])
  @@map("meeting")
}

model MeetingAttendee {
  meetingId String
  userId    String
  meeting   Meeting @relation(fields: [meetingId], references: [id], onDelete: Cascade)
  user      User    @relation(fields: [userId], references: [id])

  @@id([meetingId, userId])
  @@index([userId])
  @@map("meeting_attendee")
}

model Document {
  id          String            @id @default(uuid(7))
  clientId    String?
  taskId      String?
  name        String
  folder      String            @default("General")
  externalUrl String?
  visibility  Visibility        @default(TEAM)
  createdAt   DateTime          @default(now()) @db.Timestamptz(3)
  deletedAt   DateTime?         @db.Timestamptz(3)
  client      Client?           @relation(fields: [clientId], references: [id])
  task        Task?             @relation(fields: [taskId], references: [id])
  versions    DocumentVersion[]

  @@index([clientId])
  @@index([taskId])
  @@map("document")
}

model DocumentVersion {
  id           String   @id @default(uuid(7))
  documentId   String
  versionNo    Int
  storageKey   String   @unique
  mimeType     String
  sizeBytes    Int
  uploadedById String
  createdAt    DateTime @default(now()) @db.Timestamptz(3)
  document     Document @relation(fields: [documentId], references: [id])
  uploadedBy   User     @relation(fields: [uploadedById], references: [id])

  @@unique([documentId, versionNo])
  @@map("document_version")
}

// ---------- Proposals ----------

model ServiceItem {
  id         String        @id @default(uuid(7))
  name       String        @unique
  unitPrice  Decimal       @db.Decimal(12, 2)
  templateId String?
  active     Boolean       @default(true)
  template   TaskTemplate? @relation(fields: [templateId], references: [id])
  lines      ProposalItem[]

  @@map("service_item")
}

model Proposal {
  id          String         @id @default(uuid(7))
  number      Int            @unique @default(autoincrement())
  clientId    String
  createdById String
  title       String
  status      ProposalStatus @default(DRAFT)
  currency    String         @default("PKR")
  total       Decimal        @default(0) @db.Decimal(12, 2)
  terms       String?
  validUntil  DateTime?      @db.Date
  pdfKey      String?
  sentAt      DateTime?      @db.Timestamptz(3)
  decidedAt   DateTime?      @db.Timestamptz(3)
  createdAt   DateTime       @default(now()) @db.Timestamptz(3)
  updatedAt   DateTime       @updatedAt @db.Timestamptz(3)
  client      Client         @relation(fields: [clientId], references: [id])
  createdBy   User           @relation(fields: [createdById], references: [id])
  items       ProposalItem[]

  @@index([clientId])
  @@index([status])
  @@map("proposal")
}

model ProposalItem {
  id            String       @id @default(uuid(7))
  proposalId    String
  serviceItemId String?
  description   String
  quantity      Decimal      @db.Decimal(10, 2)
  unitPrice     Decimal      @db.Decimal(12, 2)
  position      Int          @default(0)
  proposal      Proposal     @relation(fields: [proposalId], references: [id], onDelete: Cascade)
  serviceItem   ServiceItem? @relation(fields: [serviceItemId], references: [id])

  @@index([proposalId])
  @@map("proposal_item")
}

// ---------- Notifications and audit ----------

model Notification {
  id        String    @id @default(uuid(7))
  userId    String
  type      String
  title     String
  link      String
  dedupeKey String?   @unique
  readAt    DateTime? @db.Timestamptz(3)
  emailedAt DateTime? @db.Timestamptz(3)
  createdAt DateTime  @default(now()) @db.Timestamptz(3)
  user      User      @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId, readAt, createdAt])
  @@map("notification")
}

model AuditLog {
  id        String   @id @default(uuid(7))
  actorId   String?
  action    String
  entity    String
  entityId  String?
  ipAddress String?
  metadata  Json?
  createdAt DateTime @default(now()) @db.Timestamptz(3)
  actor     User?    @relation(fields: [actorId], references: [id], onDelete: Restrict)

  @@index([entity, entityId])
  @@index([createdAt])
  @@map("audit_log")
}
```

## Extra constraints (custom SQL migration)

Prisma cannot express these. Create an empty migration with `npx prisma migrate dev --create-only`, paste this in, then apply it. In every later migration, read the generated SQL and make sure it does not drop these indexes.

```sql
ALTER TABLE "task" ADD CONSTRAINT task_no_self_review
  CHECK ("assigneeId" IS NULL OR "reviewerId" IS NULL OR "assigneeId" <> "reviewerId");

ALTER TABLE "task" ADD CONSTRAINT task_active_needs_owner CHECK (
  "status" IN ('DRAFT','CANCELLED') OR
  ("assigneeId" IS NOT NULL AND "reviewerId" IS NOT NULL
   AND "dueAt" IS NOT NULL AND "originalDueAt" IS NOT NULL));

ALTER TABLE "note" ADD CONSTRAINT note_one_parent
  CHECK (num_nonnulls("clientId","taskId","meetingId") = 1);

ALTER TABLE "document" ADD CONSTRAINT document_has_parent
  CHECK (num_nonnulls("clientId","taskId") >= 1);

ALTER TABLE "proposal_item" ADD CONSTRAINT proposal_item_positive
  CHECK ("quantity" > 0 AND "unitPrice" >= 0);

ALTER TABLE "user" ADD CONSTRAINT user_role_valid
  CHECK ("role" IN ('ceo','manager','team_lead','member'));

CREATE UNIQUE INDEX one_pending_extension
  ON "extension_request" ("taskId") WHERE "status" = 'PENDING';

CREATE INDEX task_lock_scan ON "task" ("dueAt")
  WHERE "status" IN ('ASSIGNED','IN_PROGRESS','CHANGES_REQUESTED');

CREATE FUNCTION block_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION '% is append-only', TG_TABLE_NAME;
END $$;

CREATE TRIGGER audit_log_append_only BEFORE UPDATE OR DELETE ON "audit_log"
  FOR EACH ROW EXECUTE FUNCTION block_change();
CREATE TRIGGER task_event_append_only BEFORE UPDATE OR DELETE ON "task_event"
  FOR EACH ROW EXECUTE FUNCTION block_change();
```

## Lock job (every minute)

One statement, so lock, miss and history succeed or fail together. Send notifications for the returned rows.

```sql
WITH locked AS (
  UPDATE "task"
  SET "status" = 'LOCKED', "lockedAt" = now(),
      "version" = "version" + 1, "updatedAt" = now()
  WHERE "status" IN ('ASSIGNED','IN_PROGRESS','CHANGES_REQUESTED')
    AND "dueAt" < now()
  RETURNING "id", "assigneeId", "reviewerId", "dueAt"
), miss AS (
  INSERT INTO "task_miss" ("id","taskId","assigneeId","missedDue")
  SELECT gen_random_uuid()::text, "id", "assigneeId", "dueAt" FROM locked
  ON CONFLICT ("taskId","missedDue") DO NOTHING
), ev AS (
  INSERT INTO "task_event" ("id","taskId","action","toValue")
  SELECT gen_random_uuid()::text, "id", 'LOCKED', 'LOCKED' FROM locked
)
SELECT "id", "assigneeId", "reviewerId" FROM locked;
```

## Status changes

Every change is a server function with a guarded update. Never accept a `status` value from the client.

```ts
const now = new Date();
const result = await tx.task.updateMany({
  where: {
    id, version, assigneeId: actor.id,
    status: { in: ["ASSIGNED", "IN_PROGRESS", "CHANGES_REQUESTED"] },
    dueAt: { gte: now },          // late submits are refused here
  },
  data: { status: "IN_REVIEW", submittedAt: now, version: { increment: 1 } },
});
if (result.count !== 1) throw new TaskChangedError();
await tx.task.updateMany({
  where: { id, firstSubmittedAt: null },
  data: { firstSubmittedAt: now },
});
// same transaction: task_event + notification
```

| Action | Also writes |
| --- | --- |
| Assign (first time) | `originalDueAt = dueAt` |
| Request changes | `revisionCount + 1`, new future `dueAt`, comment |
| Approve | `approvedAt` |
| Extend or reassign | New future `dueAt` where required, status `ASSIGNED`, `lockedAt = null`, reason in `task_event` |
| Reassign without new deadline | Allowed only if the task is not locked and `dueAt` is in the future |
| Edit deadline (task not locked) | New future `dueAt`, status unchanged, reason in `task_event` |
| Cancel | Reason in `task_event` |

## Login

```ts
// src/server/auth.ts
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { admin, twoFactor } from "better-auth/plugins";
import { createAccessControl } from "better-auth/plugins/access";
import { adminAc, defaultStatements } from "better-auth/plugins/admin/access";
import { db } from "./db";
import { queueEmail } from "./notifications/email";

const ac = createAccessControl(defaultStatements);
const none = { user: [], session: [] };
const roles = {
  ceo: ac.newRole({ ...adminAc.statements }),
  manager: ac.newRole(none),
  team_lead: ac.newRole(none),
  member: ac.newRole(none),
};

export const auth = betterAuth({
  database: prismaAdapter(db, { provider: "postgresql" }),
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
    minPasswordLength: 12,
    resetPasswordTokenExpiresIn: 60 * 60 * 24,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      await queueEmail("set-password", user.email, { url });
    },
  },
  user: {
    additionalFields: {
      jobTitle: { type: "string", required: false, input: false },
      teamId: { type: "string", required: false, input: false },
    },
  },
  session: { expiresIn: 60 * 60 * 24 * 7, updateAge: 60 * 60 * 24 },
  rateLimit: { enabled: true, storage: "database" },
  plugins: [
    admin({ ac, roles, defaultRole: "member", adminRoles: ["ceo"] }),
    twoFactor({ issuer: "Agency CRM" }),
    nextCookies(), // keep last
  ],
});
```

Mount it in `src/app/api/auth/[...all]/route.ts` with `toNextJsHandler(auth)`. The client needs `adminClient` (same `ac`, `roles`) and `twoFactorClient`.

After installing, run `npx auth@latest generate` into a temporary file and compare it with the login tables above. Library versions can add columns. Do not let it overwrite the schema.

**Flows**

- **Invite:** CEO calls `auth.api.createUser` with a long random password, saves job title and team on the user row, then `auth.api.requestPasswordReset` with `redirectTo: "/set-password"`.
- **First CEO:** created by `prisma/seed.ts` from the `SEED_CEO_*` variables, with role `ceo`. Change the password after first login.
- **Every request:** `requireUser()` loads the session, rejects banned users, and sends a `ceo` or `manager` without 2FA to `/setup-2fa`.
- **Disable:** `banUser` (ends all sessions), pause that user's recurring rules, then list open tasks where they are assignee or reviewer.
- Never call `removeUser`. Leave impersonation unused. Do not enable session cookie caching, or disabling a user will be delayed.

## Who can read what

| Record | CEO, Manager | Team Lead | Member |
| --- | --- | --- | --- |
| Task | All | Assignee in own team, or they review or created it | Assigned to or created by them |
| Client | All | Linked to a visible task | Linked to a visible task |
| Note (team) | If parent visible | If parent visible | If parent visible |
| Note (private) | Author only | Author only | Author only |
| Meeting | All | Attendee or creator | Attendee |
| Document (team) | All | If parent visible | If parent visible |
| Document (management) | All | No | No |
| Proposal | All | Own drafts and their later states, read only after sending | No |
| Notification | Own | Own | Own |
| Audit log | CEO only | No | No |

Build these as reusable Prisma `where` filters (`visibleTasks(actor)`, `visibleClients(actor)`) and use them in every query, including search, reports, exports and file downloads.

## On-time report query

A miss belongs to the person who missed, even after reassignment.

```sql
SELECT COALESCE(m."assigneeId", t."assigneeId") AS person,
       count(*) AS due,
       count(*) FILTER (WHERE t."firstSubmittedAt" <= t."originalDueAt") AS on_time
FROM "task" t
LEFT JOIN "task_miss" m
  ON m."taskId" = t."id" AND m."missedDue" = t."originalDueAt"
WHERE t."originalDueAt" >= $1
  AND t."originalDueAt" < LEAST($2::timestamptz, now())
  AND t."status" <> 'DRAFT'
  AND (t."status" <> 'CANCELLED' OR m."id" IS NOT NULL)
GROUP BY 1;
```
