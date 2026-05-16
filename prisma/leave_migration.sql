-- ─── Leave Type Enum ──────────────────────────────────────────────────────────
CREATE TYPE "LeaveType" AS ENUM ('sick', 'lop');
CREATE TYPE "LeaveStatus" AS ENUM ('pending', 'approved', 'rejected', 'cancelled');

-- ─── Leave Requests ───────────────────────────────────────────────────────────
CREATE TABLE "Leave" (
  "id"           TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "userId"       TEXT NOT NULL,
  "leaveType"    "LeaveType" NOT NULL,
  "startDate"    DATE NOT NULL,
  "endDate"      DATE NOT NULL,
  "totalDays"    INTEGER NOT NULL DEFAULT 1,
  "reason"       TEXT,
  "status"       "LeaveStatus" NOT NULL DEFAULT 'pending',
  "reviewedById" TEXT,
  "reviewNote"   TEXT,
  "reviewedAt"   TIMESTAMP,
  "createdAt"    TIMESTAMP NOT NULL DEFAULT NOW(),
  "updatedAt"    TIMESTAMP NOT NULL DEFAULT NOW(),

  CONSTRAINT "Leave_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Leave_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE,
  CONSTRAINT "Leave_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL
);

CREATE INDEX "Leave_userId_idx" ON "Leave"("userId");
CREATE INDEX "Leave_status_idx" ON "Leave"("status");
CREATE INDEX "Leave_startDate_idx" ON "Leave"("startDate");

-- ─── Public Holidays ─────────────────────────────────────────────────────────
CREATE TABLE "PublicHoliday" (
  "id"          TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "name"        TEXT NOT NULL,
  "date"        DATE NOT NULL UNIQUE,
  "description" TEXT,
  "createdById" TEXT,
  "createdAt"   TIMESTAMP NOT NULL DEFAULT NOW(),

  CONSTRAINT "PublicHoliday_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "PublicHoliday_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL
);

CREATE INDEX "PublicHoliday_date_idx" ON "PublicHoliday"("date");

-- ─── Seed some public holidays (2026) ────────────────────────────────────────
INSERT INTO "PublicHoliday" ("name", "date", "description") VALUES
  ('Republic Day',       '2026-01-26', 'National holiday'),
  ('Holi',               '2026-03-21', 'Festival of Colors'),
  ('Good Friday',        '2026-04-03', 'Christian holiday'),
  ('Eid ul-Fitr',        '2026-03-31', 'Islamic holiday'),
  ('Independence Day',   '2026-08-15', 'National holiday'),
  ('Gandhi Jayanti',     '2026-10-02', 'National holiday'),
  ('Dussehra',           '2026-10-21', 'Hindu festival'),
  ('Diwali',             '2026-11-08', 'Festival of Lights'),
  ('Christmas',          '2026-12-25', 'Christian holiday')
ON CONFLICT DO NOTHING;
