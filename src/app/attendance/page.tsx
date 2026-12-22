import { access, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { revalidatePath } from "next/cache";
import { AppShell } from "@/components/app-shell";
import { CameraAttendance } from "@/components/attendance/camera-attendance";
import {
  findDuplicateFaceOwner,
  matchesEnrolledFace,
} from "@/lib/face-signature";
import {
  checkInUser,
  checkOutUser,
  formatKarachiTime,
  getKarachiAttendanceDateKey,
} from "@/server/attendance";
import { db } from "@/server/db";
import type { Role } from "@/server/permissions";
import { requireUser } from "@/server/require-user";

const FACE_PROFILE_DIR = path.join(
  process.cwd(),
  "public",
  "uploads",
  "face-profiles",
);

const ATTENDANCE_PHOTO_DIR = path.join(
  process.cwd(),
  "public",
  "uploads",
  "attendance",
);

async function enrollFaceAction(formData: FormData) {
  "use server";
  const { user } = await requireUser();
  const frontDataUrl = String(formData.get("frontPhotoDataUrl") ?? "");
  const signaturesRaw = String(formData.get("signaturesJson") ?? "[]");
  const signatures = JSON.parse(signaturesRaw) as number[][];

  if (!Array.isArray(signatures) || signatures.length < 3) {
    throw new Error("All 3 face angles are required for enrollment");
  }

  await mkdir(FACE_PROFILE_DIR, { recursive: true });

  const existingFiles = await readdir(FACE_PROFILE_DIR).catch(() => []);
  const otherProfiles: { userId: string; signatures: number[][] }[] = [];
  for (const file of existingFiles) {
    if (!file.endsWith(".json") || file === `${user.id}.json`) continue;
    const raw = await readFile(path.join(FACE_PROFILE_DIR, file), "utf8").catch(
      () => null,
    );
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw) as {
        userId: string;
        signatures: number[][];
      };
      otherProfiles.push(parsed);
    } catch {
      // ignore malformed profile
    }
  }

  const duplicateOwner = findDuplicateFaceOwner(
    signatures,
    user.id,
    otherProfiles,
  );
  if (duplicateOwner) {
    throw new Error(
      "This face is already registered to another team member.",
    );
  }

  await writeFile(
    path.join(FACE_PROFILE_DIR, `${user.id}.json`),
    JSON.stringify({ userId: user.id, signatures }),
    "utf8",
  );

  if (frontDataUrl.startsWith("data:image/jpeg;base64,")) {
    const base64 = frontDataUrl.replace("data:image/jpeg;base64,", "");
    await writeFile(
      path.join(FACE_PROFILE_DIR, `${user.id}.jpg`),
      Buffer.from(base64, "base64"),
    );
  }

  revalidatePath("/attendance");
}

async function checkInWithFaceAction(formData: FormData) {
  "use server";
  const { user } = await requireUser();
  const dateKey = getKarachiAttendanceDateKey();
  const dataUrl = String(formData.get("photoDataUrl") ?? "");
  const sigRaw = String(formData.get("signatureJson") ?? "[]");
  const liveSignature = JSON.parse(sigRaw) as number[];

  const profileRaw = await readFile(
    path.join(FACE_PROFILE_DIR, `${user.id}.json`),
    "utf8",
  ).catch(() => null);

  if (!profileRaw) {
    throw new Error("Please complete first-time face setup first");
  }

  const profile = JSON.parse(profileRaw) as { signatures: number[][] };
  if (!matchesEnrolledFace(liveSignature, profile.signatures)) {
    throw new Error("Face verification did not match enrolled profile");
  }

  await checkInUser(user.id);

  if (dataUrl.startsWith("data:image/jpeg;base64,")) {
    const base64 = dataUrl.replace("data:image/jpeg;base64,", "");
    const buffer = Buffer.from(base64, "base64");
    await mkdir(ATTENDANCE_PHOTO_DIR, { recursive: true });
    await writeFile(
      path.join(ATTENDANCE_PHOTO_DIR, `${user.id}_${dateKey}.jpg`),
      buffer,
    );
  }

  revalidatePath("/attendance");
}

async function checkOutAction() {
  "use server";
  const { user } = await requireUser();
  await checkOutUser(user.id);
  revalidatePath("/attendance");
}

export default async function AttendancePage() {
  const { user } = await requireUser();
  const role = user.role as Role;
  const dateKey = getKarachiAttendanceDateKey();
  const canViewAll = role === "ceo" || role === "manager";

  const enrolledRaw = await readFile(
    path.join(FACE_PROFILE_DIR, `${user.id}.json`),
    "utf8",
  ).catch(() => null);

  let isEnrolledAi = false;
  if (enrolledRaw) {
    try {
      const parsed = JSON.parse(enrolledRaw) as { signatures?: number[][] };
      isEnrolledAi = (parsed.signatures?.[0]?.length ?? 0) === 128;
    } catch {
      isEnrolledAi = false;
    }
  }

  const [todayOwn, records] = await Promise.all([
    db.attendance.findUnique({
      where: { userId_dateKey: { userId: user.id, dateKey } },
    }),
    db.attendance.findMany({
      where: canViewAll ? { dateKey } : { userId: user.id },
      include: {
        user: {
          select: { name: true, jobTitle: true, role: true },
        },
      },
      orderBy: { checkInAt: "desc" },
      take: 30,
    }),
  ]);

  const photoChecks = await Promise.all(
    records.map(async (r) => {
      const fileName = `${r.userId}_${r.dateKey}.jpg`;
      const exists = await access(path.join(ATTENDANCE_PHOTO_DIR, fileName))
        .then(() => true)
        .catch(() => false);
      return [`${r.userId}:${r.dateKey}`, exists ? `/uploads/attendance/${fileName}` : ""] as const;
    }),
  );
  const photoByKey = new Map(photoChecks);

  return (
    <AppShell role={role} userName={user.name}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="text-[20px] font-semibold">
            Daily camera face attendance
          </h1>
          <span className="text-xs text-[var(--muted-foreground)]">
            Shift starts 10:00 AM PKT · Late after 10:30 AM PKT
          </span>
        </div>

        {/* Own Face Enrollment / 1-Scan Check-In Card */}
        <section className="flex flex-wrap items-start justify-between gap-4 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="space-y-1">
            <div className="text-sm font-medium">Today ({dateKey})</div>
            {todayOwn ? (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span
                  className="rounded-[6px] px-2 py-0.5 font-semibold"
                  style={
                    todayOwn.status === "LATE"
                      ? { backgroundColor: "#FCE8DB", color: "#8F3A0A" }
                      : { backgroundColor: "#E5F2E0", color: "#27601A" }
                  }
                >
                  {todayOwn.status === "LATE" ? "Late" : "Present"}
                </span>
                <span className="tabular-nums text-[var(--muted-foreground)]">
                  Checked in: {formatKarachiTime(todayOwn.checkInAt)}
                </span>
                {todayOwn.checkOutAt && (
                  <span className="tabular-nums text-[var(--muted-foreground)]">
                    · Checked out: {formatKarachiTime(todayOwn.checkOutAt)}
                  </span>
                )}
              </div>
            ) : (
              <p className="text-xs text-[var(--muted-foreground)]">
                {isEnrolledAi
                  ? "AI Face enrolled. Use 1-Scan AI Face Check-In below."
                  : "First time: scan Front, Left, and Right angles with AI Face Detection."}
              </p>
            )}
          </div>

          <CameraAttendance
            enrolled={isEnrolledAi}
            checkedIn={Boolean(todayOwn)}
            checkedOut={Boolean(todayOwn?.checkOutAt)}
            onEnroll={enrollFaceAction}
            onCheckIn={checkInWithFaceAction}
            onCheckOut={checkOutAction}
          />
        </section>

        {/* Attendance Log */}
        <section className="overflow-x-auto rounded-[8px] border border-[var(--border)] bg-[var(--surface)]">
          <table className="w-full text-left text-sm">
            <thead className="bg-[var(--surface-muted)] text-xs font-medium text-[var(--muted-foreground)]">
              <tr className="h-10 border-b border-[var(--border)]">
                <th className="px-3">Photo</th>
                <th className="px-3">Employee</th>
                <th className="px-3">Date</th>
                <th className="px-3">Status</th>
                <th className="px-3">Check-in (PKT)</th>
                <th className="px-3">Check-out (PKT)</th>
              </tr>
            </thead>
            <tbody>
              {records.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-3 py-6 text-center text-sm text-[var(--muted-foreground)]"
                  >
                    No attendance records yet.
                  </td>
                </tr>
              ) : (
                records.map((r) => {
                  const photoUrl = photoByKey.get(`${r.userId}:${r.dateKey}`);
                  return (
                    <tr
                      key={r.id}
                      className="h-12 border-b border-[var(--border)] last:border-b-0"
                    >
                      <td className="px-3">
                        {photoUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={photoUrl}
                            alt={`${r.user.name} check-in`}
                            className="h-9 w-9 rounded-[6px] border border-[var(--border)] object-cover"
                          />
                        ) : (
                          <span className="text-xs text-[var(--muted-foreground)]">
                            —
                          </span>
                        )}
                      </td>
                      <td className="px-3 font-medium">
                        {r.user.name}{" "}
                        <span className="text-xs text-[var(--muted-foreground)]">
                          ({r.user.jobTitle ?? r.user.role})
                        </span>
                      </td>
                      <td className="px-3 tabular-nums">{r.dateKey}</td>
                      <td className="px-3">
                        <span
                          className="rounded-[6px] px-2 py-0.5 text-xs font-medium"
                          style={
                            r.status === "LATE"
                              ? { backgroundColor: "#FCE8DB", color: "#8F3A0A" }
                              : { backgroundColor: "#E5F2E0", color: "#27601A" }
                          }
                        >
                          {r.status === "LATE" ? "Late" : "Present"}
                        </span>
                      </td>
                      <td className="px-3 tabular-nums">
                        {formatKarachiTime(r.checkInAt)}
                      </td>
                      <td className="px-3 tabular-nums">
                        {r.checkOutAt ? formatKarachiTime(r.checkOutAt) : "—"}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </section>
      </div>
    </AppShell>
  );
}
