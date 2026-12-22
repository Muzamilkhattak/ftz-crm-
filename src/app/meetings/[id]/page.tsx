import { revalidatePath } from "next/cache";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { db } from "@/server/db";
import { createTaskFromMeetingActionItem } from "@/server/meetings";
import type { Role } from "@/server/permissions";
import { requireUser } from "@/server/require-user";

async function saveMinutesAction(formData: FormData) {
  "use server";
  await requireUser();
  const meetingId = String(formData.get("meetingId") ?? "");
  const minutes = String(formData.get("minutes") ?? "");
  await db.meeting.update({
    where: { id: meetingId },
    data: { minutes },
  });
  revalidatePath(`/meetings/${meetingId}`);
}

async function actionItemToTaskAction(formData: FormData) {
  "use server";
  const { user } = await requireUser();
  const meetingId = String(formData.get("meetingId") ?? "");
  const clientId = String(formData.get("clientId") ?? "") || null;
  const title = String(formData.get("title") ?? "").trim();
  if (!title) return;

  await createTaskFromMeetingActionItem(
    { id: user.id, role: user.role as Role },
    { meetingId, title, clientId },
  );
  revalidatePath(`/meetings/${meetingId}`);
}

export default async function MeetingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { user } = await requireUser();
  const role = user.role as Role;
  const { id } = await params;

  const meeting = await db.meeting.findUnique({
    where: { id },
    include: {
      client: { select: { id: true, company: true } },
      attendees: { include: { user: { select: { name: true } } } },
      actionTasks: {
        select: { id: true, title: true, status: true },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!meeting) {
    notFound();
  }

  const isAttendeeOrCreator =
    role === "ceo" ||
    role === "manager" ||
    meeting.createdById === user.id ||
    meeting.attendees.some((a) => a.userId === user.id);

  if (!isAttendeeOrCreator) {
    notFound();
  }

  return (
    <AppShell role={role} userName={user.name}>
      <div className="space-y-6">
        <div className="rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-5 space-y-2">
          <h1 className="text-[20px] font-semibold">{meeting.title}</h1>
          <div className="text-xs text-[var(--muted-foreground)]">
            {meeting.client?.company ?? "Internal"} ·{" "}
            {meeting.startsAt.toISOString().slice(0, 16).replace("T", " ")}
          </div>
          {meeting.link && (
            <a
              href={meeting.link}
              target="_blank"
              rel="noreferrer"
              className="inline-block text-xs font-medium text-[var(--primary)] hover:underline"
            >
              Join meeting link
            </a>
          )}
        </div>

        {/* Minutes */}
        <form
          action={saveMinutesAction}
          className="space-y-3 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-5"
        >
          <h2 className="text-[16px] font-semibold">Minutes</h2>
          <input type="hidden" name="meetingId" value={meeting.id} />
          <textarea
            name="minutes"
            defaultValue={meeting.minutes ?? ""}
            rows={4}
            placeholder="Record meeting minutes..."
            className="w-full rounded-[6px] border border-[var(--input)] p-3 text-sm"
          />
          <Button type="submit" size="sm" variant="outline">
            Save minutes
          </Button>
        </form>

        {/* 1-click Action item -> Task */}
        <form
          action={actionItemToTaskAction}
          className="space-y-3 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-5"
        >
          <h2 className="text-[16px] font-semibold">Action item to task</h2>
          <input type="hidden" name="meetingId" value={meeting.id} />
          <input type="hidden" name="clientId" value={meeting.clientId ?? ""} />
          <div className="flex flex-wrap gap-2">
            <input
              name="title"
              required
              placeholder="Action item title..."
              className="h-9 flex-1 rounded-[6px] border border-[var(--input)] px-3 text-sm"
            />
            <Button type="submit" size="sm">
              Create task
            </Button>
          </div>
        </form>

        <div className="rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-5">
          <h2 className="text-[16px] font-semibold">Linked tasks</h2>
          {meeting.actionTasks.length === 0 ? (
            <p className="mt-2 text-sm text-[var(--muted-foreground)]">
              No action tasks created from this meeting yet.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-[var(--border)] text-sm">
              {meeting.actionTasks.map((t) => (
                <li key={t.id} className="flex justify-between py-2">
                  <Link href={`/tasks/${t.id}`} className="font-medium hover:underline">
                    {t.title}
                  </Link>
                  <span className="text-xs">{t.status}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </AppShell>
  );
}
