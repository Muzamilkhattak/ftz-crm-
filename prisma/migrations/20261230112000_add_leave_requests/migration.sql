DO $$ BEGIN
  CREATE TYPE "LeaveType" AS ENUM (
    'SICK',
    'CASUAL',
    'ANNUAL',
    'HALF_DAY',
    'UNPAID',
    'EMERGENCY',
    'OTHER'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "leave_request" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "type" "LeaveType" NOT NULL DEFAULT 'CASUAL',
  "startDate" DATE NOT NULL,
  "endDate" DATE NOT NULL,
  "daysCount" DECIMAL(4,1) NOT NULL,
  "reason" TEXT NOT NULL,
  "status" "RequestStatus" NOT NULL DEFAULT 'PENDING',
  "decidedById" TEXT,
  "decidedAt" TIMESTAMPTZ(3),
  "rejectionReason" TEXT,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "leave_request_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "leave_request_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "leave_request_decidedById_fkey" FOREIGN KEY ("decidedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "leave_request_valid_dates" CHECK ("endDate" >= "startDate"),
  CONSTRAINT "leave_request_positive_days" CHECK ("daysCount" > 0)
);

CREATE INDEX IF NOT EXISTS "leave_request_userId_status_idx" ON "leave_request"("userId", "status");
CREATE INDEX IF NOT EXISTS "leave_request_status_startDate_idx" ON "leave_request"("status", "startDate");
CREATE INDEX IF NOT EXISTS "leave_request_startDate_endDate_idx" ON "leave_request"("startDate", "endDate");
