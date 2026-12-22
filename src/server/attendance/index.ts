import { db } from "../db";
import type { AttendanceStatus } from "../../generated/prisma/client";

const PKT_OFFSET_MS = 5 * 60 * 60 * 1000;

function toKarachiShiftedDate(date: Date): Date {
  return new Date(date.getTime() + PKT_OFFSET_MS);
}

export function getKarachiAttendanceDateKey(now: Date = new Date()): string {
  return toKarachiShiftedDate(now).toISOString().slice(0, 10);
}

// Shift starts at 10:00 PKT; check-in after 10:30 PKT is labeled LATE.
export function classifyCheckInStatus(
  now: Date = new Date(),
): AttendanceStatus {
  const pkt = toKarachiShiftedDate(now);
  const minutesSinceMidnight = pkt.getUTCHours() * 60 + pkt.getUTCMinutes();
  return minutesSinceMidnight > 10 * 60 + 30 ? "LATE" : "PRESENT";
}

export function formatKarachiTime(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Karachi",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

export async function checkInUser(userId: string, now: Date = new Date()) {
  const dateKey = getKarachiAttendanceDateKey(now);
  const existing = await db.attendance.findUnique({
    where: { userId_dateKey: { userId, dateKey } },
  });
  if (existing) {
    return existing;
  }

  return db.attendance.create({
    data: {
      userId,
      dateKey,
      status: classifyCheckInStatus(now),
      checkInAt: now,
    },
  });
}

export async function checkOutUser(userId: string, now: Date = new Date()) {
  const dateKey = getKarachiAttendanceDateKey(now);
  return db.attendance.updateMany({
    where: { userId, dateKey, checkOutAt: null },
    data: { checkOutAt: now },
  });
}
