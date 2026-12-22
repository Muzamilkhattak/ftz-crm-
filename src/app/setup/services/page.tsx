import { revalidatePath } from "next/cache";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { db } from "@/server/db";
import { canEditClients, type Role } from "@/server/permissions";
import { createServiceItem } from "@/server/proposals";
import { requireUser } from "@/server/require-user";

async function addServiceAction(formData: FormData) {
  "use server";
  const { user } = await requireUser();
  const name = String(formData.get("name") ?? "").trim();
  const unitPrice = String(formData.get("unitPrice") ?? "").trim();
  const templateId = String(formData.get("templateId") ?? "").trim() || null;
  if (!name || !unitPrice) return;

  await createServiceItem(
    { id: user.id, role: user.role as Role },
    { name, unitPrice, templateId },
  );
  revalidatePath("/setup/services");
}

export default async function SetupServicesPage() {
  const { user } = await requireUser();
  const role = user.role as Role;

  if (!canEditClients({ id: user.id, role })) {
    notFound();
  }

  const [services, templates] = await Promise.all([
    db.serviceItem.findMany({
      include: { template: { select: { name: true } } },
      orderBy: { name: "asc" },
    }),
    db.taskTemplate.findMany({ orderBy: { name: "asc" } }),
  ]);

  return (
    <AppShell role={role} userName={user.name}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-[20px] font-semibold">Service catalogue</h1>
          <Link
            href="/setup/templates"
            className="inline-flex h-9 items-center rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-3 text-sm font-medium hover:bg-[var(--surface-muted)]"
          >
            Task templates & recurring rules
          </Link>
        </div>

        <form
          action={addServiceAction}
          className="grid gap-3 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-4 md:grid-cols-4"
        >
          <input
            name="name"
            required
            placeholder="Service name (e.g. Monthly SMM)"
            className="h-9 rounded-[6px] border border-[var(--input)] px-3 text-sm"
          />
          <input
            name="unitPrice"
            required
            placeholder="Unit price (e.g. 50000.00)"
            className="h-9 rounded-[6px] border border-[var(--input)] px-3 text-sm tabular-nums"
          />
          <select
            name="templateId"
            defaultValue=""
            className="h-9 rounded-[6px] border border-[var(--input)] bg-[var(--surface)] px-3 text-sm"
          >
            <option value="">No linked task template</option>
            {templates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          <Button type="submit" size="sm">
            Add service
          </Button>
        </form>

        <div className="overflow-x-auto rounded-[8px] border border-[var(--border)] bg-[var(--surface)]">
          <table className="w-full text-left text-sm">
            <thead className="bg-[var(--surface-muted)] text-xs font-medium text-[var(--muted-foreground)]">
              <tr className="h-10 border-b border-[var(--border)]">
                <th className="px-3">Service</th>
                <th className="px-3">Unit price</th>
                <th className="px-3">Linked template</th>
              </tr>
            </thead>
            <tbody>
              {services.map((s) => (
                <tr
                  key={s.id}
                  className="h-11 border-b border-[var(--border)] last:border-b-0"
                >
                  <td className="px-3 font-medium">{s.name}</td>
                  <td className="px-3 tabular-nums">
                    {s.unitPrice.toString()}
                  </td>
                  <td className="px-3 text-xs text-[var(--muted-foreground)]">
                    {s.template?.name ?? "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
