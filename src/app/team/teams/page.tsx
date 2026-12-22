import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { db } from "@/server/db";
import { assertAllowed, canManageUsers, type Role } from "@/server/permissions";
import { requireUser } from "@/server/require-user";

async function createDepartmentAction(formData: FormData) {
  "use server";
  const { user } = await requireUser();
  assertAllowed(canManageUsers({ id: user.id, role: user.role as Role }));
  const name = String(formData.get("name") ?? "").trim();
  const leadId = String(formData.get("leadId") ?? "") || null;
  if (!name) return;
  await db.team.upsert({
    where: { name },
    update: { leadId },
    create: { name, leadId },
  });
  revalidatePath("/team/teams");
}

export default async function TeamDepartmentsPage() {
  const { user } = await requireUser();
  const role = user.role as Role;
  if (!canManageUsers({ id: user.id, role })) {
    notFound();
  }

  const [teams, users] = await Promise.all([
    db.team.findMany({
      include: {
        lead: { select: { name: true } },
        _count: { select: { members: true } },
      },
      orderBy: { name: "asc" },
    }),
    db.user.findMany({
      where: { banned: false },
      select: { id: true, name: true, role: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <AppShell role={role} userName={user.name}>
      <div className="space-y-6">
        <h1 className="text-[20px] font-semibold">Departments</h1>

        <form
          action={createDepartmentAction}
          className="grid gap-3 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-4 md:grid-cols-3"
        >
          <input
            name="name"
            required
            placeholder="Department name"
            className="h-9 rounded-[6px] border border-[var(--input)] px-3 text-sm"
          />
          <select
            name="leadId"
            defaultValue=""
            className="h-9 rounded-[6px] border border-[var(--input)] bg-[var(--surface)] px-3 text-sm"
          >
            <option value="">No Team Lead assigned</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} ({u.role})
              </option>
            ))}
          </select>
          <Button type="submit" size="sm">
            Save department
          </Button>
        </form>

        <div className="overflow-x-auto rounded-[8px] border border-[var(--border)] bg-[var(--surface)]">
          <table className="w-full text-left text-sm">
            <thead className="bg-[var(--surface-muted)] text-xs font-medium text-[var(--muted-foreground)]">
              <tr className="h-10 border-b border-[var(--border)]">
                <th className="px-3">Department</th>
                <th className="px-3">Team Lead</th>
                <th className="px-3">Members</th>
              </tr>
            </thead>
            <tbody>
              {teams.map((t) => (
                <tr
                  key={t.id}
                  className="h-11 border-b border-[var(--border)] last:border-b-0"
                >
                  <td className="px-3 font-medium">{t.name}</td>
                  <td className="px-3">{t.lead?.name ?? "Unassigned"}</td>
                  <td className="px-3 tabular-nums">{t._count.members}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
