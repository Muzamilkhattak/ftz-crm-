import Link from "next/link";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { AppShell } from "@/components/app-shell";
import { LiveDurationText } from "@/components/attendance/live-duration-text";
import { OfficeWifiSetup } from "@/components/attendance/office-wifi-setup";
import { ShiftAttendanceCard } from "@/components/attendance/shift-attendance-card";
import {
  evaluateOfficeWifiAccess,
  getIpFromHeaders,
} from "@/lib/office-wifi";
import {
  checkInUser,
  checkOutUser,
  formatKarachiTime,
  getKarachiAttendanceDateKey,
} from "@/server/attendance";
import {
  checkOfficeWifiAccess,
  clearOfficeWifiSlot,
  getOfficeNetworkConfig,
  saveOfficeWifiSlot,
  setOfficeWifiLockEnabled,
} from "@/server/attendance/office-wifi";
import { db } from "@/server/db";
import type { Role } from "@/server/permissions";
import { requireUser } from "@/server/require-user";

export const dynamic = "force-dynamic";

type ActionResult = { ok: true; message?: string } | { ok: false; error: string };

async function checkInAction(): Promise<ActionResult> {
  "use server";
  const { user } = await requireUser();
  const clientIp = getIpFromHeaders(await headers());
  const access = await checkOfficeWifiAccess(clientIp);
  if (!access.allowed) {
    return { ok: false, error: access.reason ?? "Office Wi-Fi required." };
  }
  await checkInUser(user.id);
  revalidatePath("/attendance");
  return { ok: true };
}

async function checkOutAction(): Promise<ActionResult> {
  "use server";
  const { user } = await requireUser();
  const clientIp = getIpFromHeaders(await headers());
  const access = await checkOfficeWifiAccess(clientIp);
  if (!access.allowed) {
    return { ok: false, error: access.reason ?? "Office Wi-Fi required." };
  }
  await checkOutUser(user.id);
  revalidatePath("/attendance");
  return { ok: true };
}

async function saveCurrentWifiSlotAction(
  slot: 1 | 2,
  label?: string,
): Promise<ActionResult> {
  "use server";
  const { user } = await requireUser();
  if ((user.role as Role) !== "ceo") {
    return { ok: false, error: "Only the CEO can update Office Wi-Fi settings." };
  }
  const clientIp = getIpFromHeaders(await headers());
  const res = await saveOfficeWifiSlot({
    slot,
    ip: clientIp,
    label,
    actorId: user.id,
  });
  if (!res.ok) return res;
  revalidatePath("/attendance");
  return {
    ok: true,
    message: `Current IP (${clientIp}) saved as Wi-Fi ${slot}.`,
  };
}

async function saveManualWifiSlotAction(
  slot: 1 | 2,
  ip: string,
  label?: string,
): Promise<ActionResult> {
  "use server";
  const { user } = await requireUser();
  if ((user.role as Role) !== "ceo") {
    return { ok: false, error: "Only the CEO can update Office Wi-Fi settings." };
  }
  const res = await saveOfficeWifiSlot({
    slot,
    ip,
    label,
    actorId: user.id,
  });
  if (!res.ok) return res;
  revalidatePath("/attendance");
  return { ok: true, message: `Office Wi-Fi ${slot} updated.` };
}

async function clearWifiSlotAction(slot: 1 | 2): Promise<ActionResult> {
  "use server";
  const { user } = await requireUser();
  if ((user.role as Role) !== "ceo") {
    return { ok: false, error: "Only the CEO can update Office Wi-Fi settings." };
  }
  await clearOfficeWifiSlot({ slot, actorId: user.id });
  revalidatePath("/attendance");
  return { ok: true, message: `Office Wi-Fi ${slot} cleared.` };
}

async function toggleWifiLockAction(enabled: boolean): Promise<ActionResult> {
  "use server";
  const { user } = await requireUser();
  if ((user.role as Role) !== "ceo") {
    return { ok: false, error: "Only the CEO can update Office Wi-Fi settings." };
  }
  const res = await setOfficeWifiLockEnabled({ enabled, actorId: user.id });
  if (!res.ok) return res;
  revalidatePath("/attendance");
  return {
    ok: true,
    message: enabled
      ? "Office Wi-Fi Lock ON ho gaya."
      : "Office Wi-Fi Lock OFF ho gaya.",
  };
}

export default async function AttendancePage() {
  const { user } = await requireUser();
  const role = user.role as Role;
  const dateKey = getKarachiAttendanceDateKey();
  const canViewAll = role === "ceo" || role === "manager";
  const isCeo = role === "ceo";

  const [headerStore, wifiConfig, todayOwn, records] = await Promise.all([
    headers(),
    getOfficeNetworkConfig(),
    db.attendance.findUnique({
      where: { userId_dateKey: { userId: user.id, dateKey } },
    }),
    db.attendance.findMany({
      where: canViewAll ? {} : { userId: user.id },
      include: {
        user: {
          select: { name: true, jobTitle: true, role: true },
        },
      },
      orderBy: [{ dateKey: "desc" }, { checkInAt: "desc" }],
      take: 60,
    }),
  ]);

  const currentIp = getIpFromHeaders(headerStore);
  const wifiAccess = evaluateOfficeWifiAccess(wifiConfig, currentIp);

  const activeTodayCount = canViewAll
    ? records.filter((r) => r.dateKey === dateKey && !r.checkOutAt).length
    : 0;

  return (
    <AppShell role={role} userName={user.name}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Daily Attendance &amp; Shift Timer
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">
              Office shift starts <strong>10:00 AM PKT</strong> (Late after 10:30 AM) · Ends <strong>6:00 PM PKT</strong>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {wifiConfig.enabled && (
              <span
                className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold ${
                  wifiAccess.allowed
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-amber-200 bg-amber-50 text-amber-800"
                }`}
              >
                {wifiAccess.allowed ? "Office Wi-Fi Verified" : "Office Wi-Fi Required"}
              </span>
            )}
            {canViewAll && (
              <span className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-xs font-bold text-emerald-700">
                <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
                {activeTodayCount} Active Today
              </span>
            )}
            <Link
              href="/leaves"
              className="inline-flex h-9 items-center rounded-xl border border-blue-200 bg-blue-50 px-3.5 text-xs font-bold text-blue-700 hover:bg-blue-100"
            >
              Apply / Manage Leaves →
            </Link>
          </div>
        </div>

        {/* CEO-Only Office Wi-Fi Setup Box */}
        {isCeo && (
          <OfficeWifiSetup
            config={wifiConfig}
            currentIp={currentIp}
            onSaveCurrentSlot={saveCurrentWifiSlotAction}
            onSaveManualSlot={saveManualWifiSlotAction}
            onClearSlot={clearWifiSlotAction}
            onToggleLock={toggleWifiLockAction}
          />
        )}

        {/* Simple 1-Click Check-In / Check-Out with Live Running Shift Timer */}
        <ShiftAttendanceCard
          dateKey={dateKey}
          status={todayOwn?.status ?? null}
          checkInAtIso={todayOwn ? todayOwn.checkInAt.toISOString() : null}
          checkOutAtIso={
            todayOwn?.checkOutAt ? todayOwn.checkOutAt.toISOString() : null
          }
          checkInTimeLabel={
            todayOwn ? formatKarachiTime(todayOwn.checkInAt) : null
          }
          checkOutTimeLabel={
            todayOwn?.checkOutAt ? formatKarachiTime(todayOwn.checkOutAt) : null
          }
          wifiBlockedReason={wifiAccess.allowed ? null : wifiAccess.reason}
          onCheckIn={checkInAction}
          onCheckOut={checkOutAction}
        />

        {/* Attendance Log with Live Shift Duration */}
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3">
            <h2 className="text-sm font-bold text-slate-900">
              {canViewAll ? "Team Attendance Log" : "My Attendance Log"}
            </h2>
            <span className="text-xs text-slate-500">
              Showing latest {records.length} record{records.length === 1 ? "" : "s"}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-100 text-xs font-bold uppercase text-slate-600">
                <tr className="h-10">
                  <th className="px-4">Employee</th>
                  <th className="px-3">Date</th>
                  <th className="px-3">Status</th>
                  <th className="px-3">Check-in (PKT)</th>
                  <th className="px-3">Check-out (PKT)</th>
                  <th className="px-3">Duration / Timer</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {records.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-8 text-center text-sm text-slate-500"
                    >
                      No attendance records yet. Click Check In above to start today&apos;s timer.
                    </td>
                  </tr>
                ) : (
                  records.map((r) => (
                    <tr key={r.id} className="h-12 hover:bg-slate-50">
                      <td className="px-4 font-semibold text-slate-900">
                        {r.user.name}{" "}
                        <span className="text-xs font-normal text-slate-500">
                          ({r.user.jobTitle ?? r.user.role})
                        </span>
                      </td>
                      <td className="px-3 tabular-nums text-xs text-slate-700">
                        {r.dateKey}
                      </td>
                      <td className="px-3">
                        <span
                          className="rounded-full px-2.5 py-0.5 text-xs font-bold"
                          style={
                            r.status === "LATE"
                              ? { backgroundColor: "#FCE8DB", color: "#8F3A0A" }
                              : { backgroundColor: "#E5F2E0", color: "#27601A" }
                          }
                        >
                          {r.status === "LATE" ? "Late" : "Present"}
                        </span>
                      </td>
                      <td className="px-3 tabular-nums text-xs text-slate-700">
                        {formatKarachiTime(r.checkInAt)}
                      </td>
                      <td className="px-3 tabular-nums text-xs text-slate-700">
                        {r.checkOutAt ? formatKarachiTime(r.checkOutAt) : "Active"}
                      </td>
                      <td className="px-3">
                        <LiveDurationText
                          checkInAtIso={r.checkInAt.toISOString()}
                          checkOutAtIso={
                            r.checkOutAt ? r.checkOutAt.toISOString() : null
                          }
                        />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
