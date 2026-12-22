import { revalidatePath } from "next/cache";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { db } from "@/server/db";
import { createNote, listNotes } from "@/server/notes";
import type { Role } from "@/server/permissions";
import { requireUser } from "@/server/require-user";

async function addNoteAction(formData: FormData) {
  "use server";
  const { user } = await requireUser();
  const body = String(formData.get("body") ?? "").trim();
  const visibility =
    formData.get("visibility") === "PRIVATE" ? "PRIVATE" : "TEAM";
  const clientId = String(formData.get("clientId") ?? "") || undefined;
  if (!body || !clientId) return;

  await createNote(
    { id: user.id, role: user.role as Role },
    { clientId, body, visibility },
  );
  revalidatePath("/notes");
}

async function sendMessageAction(formData: FormData) {
  "use server";
  const { user } = await requireUser();
  const recipientId = String(formData.get("recipientId") ?? "").trim();
  const message = String(formData.get("message") ?? "").trim();
  if (!recipientId || !message) return;

  await db.notification.create({
    data: {
      userId: recipientId,
      type: "DIRECT_MESSAGE",
      title: `Message from ${user.name}: ${message}`,
      link: "/notes",
    },
  });

  revalidatePath("/notes");
}

export default async function NotesPage() {
  const { user } = await requireUser();
  const role = user.role as Role;
  const actor = { id: user.id, role };

  const [notes, clients, users, inboxMessages] = await Promise.all([
    listNotes(actor),
    db.client.findMany({
      where: { deletedAt: null },
      select: { id: true, company: true },
      orderBy: { company: "asc" },
    }),
    db.user.findMany({
      where: { banned: false, id: { not: user.id } },
      select: { id: true, name: true, jobTitle: true, role: true },
      orderBy: { name: "asc" },
    }),
    db.notification.findMany({
      where: { userId: user.id, type: "DIRECT_MESSAGE" },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
  ]);

  return (
    <AppShell role={role} userName={user.name}>
      <div className="space-y-6">
        <h1 className="text-[20px] font-semibold">Notes & Team Messages</h1>

        {/* Send Direct Message / Note to a Team Member */}
        <form
          action={sendMessageAction}
          className="grid gap-3 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-4 md:grid-cols-4"
        >
          <select
            name="recipientId"
            required
            className="h-9 rounded-[6px] border border-[var(--input)] bg-[var(--surface)] px-3 text-sm"
          >
            <option value="">Send message to user...</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} ({u.jobTitle ?? u.role})
              </option>
            ))}
          </select>
          <input
            name="message"
            required
            placeholder="Write a direct message or note..."
            className="h-9 rounded-[6px] border border-[var(--input)] px-3 text-sm md:col-span-2"
          />
          <Button type="submit" size="sm">
            Send message
          </Button>
        </form>

        {/* Client Notes */}
        <form
          id="add-note"
          action={addNoteAction}
          className="grid gap-3 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-4 md:grid-cols-4"
        >
          <select
            name="clientId"
            required
            className="h-9 rounded-[6px] border border-[var(--input)] bg-[var(--surface)] px-3 text-sm"
          >
            <option value="">Select client for note...</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.company}
              </option>
            ))}
          </select>
          <select
            name="visibility"
            defaultValue="TEAM"
            className="h-9 rounded-[6px] border border-[var(--input)] bg-[var(--surface)] px-3 text-sm"
          >
            <option value="TEAM">Team</option>
            <option value="PRIVATE">Private (only me)</option>
          </select>
          <input
            name="body"
            required
            placeholder="Write a client note..."
            className="h-9 rounded-[6px] border border-[var(--input)] px-3 text-sm"
          />
          <Button type="submit" size="sm" variant="outline">
            Add client note
          </Button>
        </form>

        {/* Direct Messages Inbox */}
        <section className="rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-4">
          <h2 className="text-[16px] font-medium">Direct messages inbox</h2>
          {inboxMessages.length === 0 ? (
            <p className="mt-2 text-sm text-[var(--muted-foreground)]">
              No direct messages yet.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-[var(--border)] text-sm">
              {inboxMessages.map((m) => (
                <li
                  key={m.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                >
                  <span>{m.title}</span>
                  <span className="text-xs tabular-nums text-[var(--muted-foreground)]">
                    {m.createdAt.toISOString().slice(0, 16).replace("T", " ")}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Client Notes List */}
        {notes.length === 0 ? (
          <p className="rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-6 text-sm text-[var(--muted-foreground)]">
            No client notes yet.
          </p>
        ) : (
          <div className="divide-y divide-[var(--border)] rounded-[8px] border border-[var(--border)] bg-[var(--surface)]">
            {notes.map((n) => (
              <div
                key={n.id}
                className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm"
              >
                <p>{n.body}</p>
                <span className="rounded-[6px] bg-[var(--surface-muted)] px-2 py-0.5 text-xs">
                  {n.visibility}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
