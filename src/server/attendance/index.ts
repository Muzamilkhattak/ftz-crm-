import { db } from "../db";
import type { AttendanceStatus } from "../../generated/prisma/client";

const PKT_OFFSET_MS = 5 * 60 * 60 * 1000;

export const SHIFT_START_HOUR_PKT = 10; // 10:00 AM PKT
export const SHIFT_END_HOUR_PKT = 18; // 6:00 PM PKT (default 8-hour shift)
export const SHIFT_LATE_MINUTE_PKT = 30; // Late after 10:30 AM PKT
export const SHIFT_TARGET_MS =
  (SHIFT_END_HOUR_PKT - SHIFT_START_HOUR_PKT) * 60 * 60 * 1000;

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
  return minutesSinceMidnight > SHIFT_START_HOUR_PKT * 60 + SHIFT_LATE_MINUTE_PKT
    ? "LATE"
    : "PRESENT";
}

export function formatDurationTimer(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return [h, m, s].map((v) => String(v).padStart(2, "0")).join(":");
}

export function formatDurationShort(ms: number): string {
  const totalMin = Math.max(0, Math.floor(ms / 60_000));
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h === 0) return `${m}m`;
  return `${h}h ${m}m`;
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
