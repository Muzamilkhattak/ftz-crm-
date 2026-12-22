import { revalidatePath } from "next/cache";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { db } from "@/server/db";
import { canEditClients, type Role } from "@/server/permissions";
import {
  createRecurringRule,
  createTaskTemplate,
} from "@/server/templates";
import { requireUser } from "@/server/require-user";

async function addTemplateAction(formData: FormData) {
  "use server";
  const { user } = await requireUser();
  const name = String(formData.get("name") ?? "").trim();
  const stepTitle = String(formData.get("stepTitle") ?? "").trim();
  const dueInDays = Number(formData.get("dueInDays") ?? "2");
  if (!name || !stepTitle) return;

  await createTaskTemplate(
    { id: user.id, role: user.role as Role },
    {
      name,
      steps: [{ position: 0, title: stepTitle, type: "OTHER", dueInDays }],
    },
  );
  revalidatePath("/setup/templates");
}

async function addRecurringRuleAction(formData: FormData) {
  "use server";
  const { user } = await requireUser();
  const templateId = String(formData.get("templateId") ?? "");
  const clientId = String(formData.get("clientId") ?? "") || null;
  const assigneeId = String(formData.get("assigneeId") ?? "");
  const reviewerId = String(formData.get("reviewerId") ?? "");
  const cron = String(formData.get("cron") ?? "weekly");
  const nextRunAt = String(formData.get("nextRunAt") ?? "");
  if (!templateId || !assigneeId || !reviewerId || !nextRunAt) return;

  await createRecurringRule(
    { id: user.id, role: user.role as Role },
    {
      templateId,
      clientId,
      assigneeId,
      reviewerId,
      cron,
      nextRunAt: new Date(nextRunAt),
    },
  );
  revalidatePath("/setup/templates");
}

export default async function SetupTemplatesPage() {
  const { user } = await requireUser();
  const role = user.role as Role;

  if (!canEditClients({ id: user.id, role })) {
    notFound();
  }

  const [templates, rules, clients, users] = await Promise.all([
    db.taskTemplate.findMany({
      include: { steps: { orderBy: { position: "asc" } } },
      orderBy: { name: "asc" },
    }),
    db.recurringRule.findMany({
      include: {
        template: { select: { name: true } },
        client: { select: { company: true } },
        assignee: { select: { name: true } },
      },
      orderBy: { nextRunAt: "asc" },
    }),
    db.client.findMany({
      where: { deletedAt: null },
      select: { id: true, company: true },
      orderBy: { company: "asc" },
    }),
    db.user.findMany({
      where: { banned: false },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <AppShell role={role} userName={user.name}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-[20px] font-semibold">
            Task templates & recurring rules
          </h1>
          <Link
            href="/setup/services"
            className="inline-flex h-9 items-center rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-3 text-sm font-medium hover:bg-[var(--surface-muted)]"
          >
            Back to services
          </Link>
        </div>

        <form
          action={addTemplateAction}
          className="grid gap-3 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-4 md:grid-cols-4"
        >
          <input
            name="name"
            required
            placeholder="Template name (e.g. Monthly Reel)"
            className="h-9 rounded-[6px] border border-[var(--input)] px-3 text-sm"
          />
          <input
            name="stepTitle"
            required
            placeholder="First step title"
            className="h-9 rounded-[6px] border border-[var(--input)] px-3 text-sm"
          />
          <input
            name="dueInDays"
            type="number"
            min={0}
            defaultValue={2}
            className="h-9 rounded-[6px] border border-[var(--input)] px-3 text-sm"
          />
          <Button type="submit" size="sm">
            Create template
          </Button>
        </form>

        <form
          action={addRecurringRuleAction}
          className="grid gap-3 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-4 md:grid-cols-6"
        >
          <select
            name="templateId"
            required
            className="h-9 rounded-[6px] border border-[var(--input)] bg-[var(--surface)] px-3 text-sm"
          >
            <option value="">Template...</option>
            {templates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          <select
            name="clientId"
            defaultValue=""
            className="h-9 rounded-[6px] border border-[var(--input)] bg-[var(--surface)] px-3 text-sm"
          >
            <option value="">No client</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.company}
              </option>
            ))}
          </select>
          <select
            name="assigneeId"
            required
            className="h-9 rounded-[6px] border border-[var(--input)] bg-[var(--surface)] px-3 text-sm"
          >
            <option value="">Assignee...</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
          <select
            name="reviewerId"
            required
            className="h-9 rounded-[6px] border border-[var(--input)] bg-[var(--surface)] px-3 text-sm"
          >
            <option value="">Reviewer...</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
          <select
            name="cron"
            defaultValue="weekly"
            className="h-9 rounded-[6px] border border-[var(--input)] bg-[var(--surface)] px-3 text-sm"
          >
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
          </select>
          <div className="flex gap-2">
            <input
              name="nextRunAt"
              type="datetime-local"
              required
              className="h-9 flex-1 rounded-[6px] border border-[var(--input)] px-2 text-xs"
            />
            <Button type="submit" size="sm">
              Add rule
            </Button>
          </div>
        </form>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-4">
            <h2 className="text-[16px] font-semibold">Templates</h2>
            <ul className="mt-2 divide-y divide-[var(--border)] text-sm">
              {templates.map((t) => (
                <li key={t.id} className="py-2">
                  <div className="font-medium">{t.name}</div>
                  <div className="text-xs text-[var(--muted-foreground)]">
                    {t.steps.map((s) => s.title).join(" → ")}
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-4">
            <h2 className="text-[16px] font-semibold">Recurring rules</h2>
            <ul className="mt-2 divide-y divide-[var(--border)] text-sm">
              {rules.map((r) => (
                <li key={r.id} className="flex justify-between py-2">
                  <span>
                    {r.template.name} ({r.cron}) · {r.assignee.name}
                  </span>
                  <span className="text-xs tabular-nums">
                    {r.nextRunAt.toISOString().slice(0, 10)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
