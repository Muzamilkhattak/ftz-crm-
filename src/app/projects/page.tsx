import {
  FaBriefcase,
  FaInbox,
  FaPlus,
  FaUsers,
} from "react-icons/fa6";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { db } from "@/server/db";
import type { Role } from "@/server/permissions";
import { requireUser } from "@/server/require-user";
import {
  addProjectMemberAction,
  createProjectAction,
  removeProjectMemberAction,
} from "./actions";

export default async function ProjectsPage() {
  const { user } = await requireUser();
  const role = user.role as Role;
  const canManage =
    role === "ceo" || role === "manager" || role === "team_lead";

  const [projects, clients, allUsers] = await Promise.all([
    db.project.findMany({
      where:
        role === "ceo" || role === "manager"
          ? {}
          : {
              OR: [
                { createdById: user.id },
                { members: { some: { userId: user.id } } },
              ],
            },
      include: {
        client: { select: { company: true } },
        members: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                role: true,
                jobTitle: true,
                team: { select: { name: true } },
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    db.client.findMany({
      where: { deletedAt: null },
      select: { id: true, company: true },
      orderBy: { company: "asc" },
    }),
    db.user.findMany({
      where: { banned: false },
      select: {
        id: true,
        name: true,
        role: true,
        jobTitle: true,
        team: { select: { name: true } },
      },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <AppShell role={role} userName={user.name}>
      <div className="space-y-8">
        {/* Page Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-4xl font-bold text-slate-900 dark:text-white">Projects</h1>
            <p className="mt-2 text-base text-slate-500">Manage your team projects and collaborations</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-blue-50 px-5 py-3 dark:bg-blue-900/20">
              <div className="text-sm font-medium text-slate-500">Total Projects</div>
              <div className="text-3xl font-bold text-blue-600">{projects.length}</div>
            </div>
          </div>
        </div>

        {canManage && (
          <div className="group rounded-2xl border-2 border-dashed border-slate-300 bg-white p-8 shadow-lg transition-all hover:border-blue-500 hover:shadow-xl dark:border-slate-700 dark:bg-slate-800">
            <div className="mb-6 flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-600 shadow-lg">
                <FaPlus className="h-6 w-6 text-white" />
              </div>
              <div>
                <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Create New Project</h2>
                <p className="text-sm text-slate-500">Set up a new project and assign team members</p>
              </div>
            </div>

            <form
              id="add-project"
              action={createProjectAction}
              className="space-y-6"
            >
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                    Project Name *
                  </label>
                  <input
                    name="name"
                    required
                    placeholder="Enter project name"
                    className="h-12 w-full rounded-xl border-2 border-slate-200 bg-white px-4 text-base font-medium transition-all focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
                
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                    Client
                  </label>
                  <select
                    name="clientId"
                    defaultValue=""
                    className="h-12 w-full rounded-xl border-2 border-slate-200 bg-white px-4 text-base font-medium transition-all focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  >
                    <option value="">Internal / No client</option>
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.company}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                    Status
                  </label>
                  <select
                    name="status"
                    defaultValue="ACTIVE"
                    className="h-12 w-full rounded-xl border-2 border-slate-200 bg-white px-4 text-base font-medium transition-all focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  >
                    <option value="ACTIVE">🟢 Active</option>
                    <option value="PAUSED">⏸️ Paused</option>
                    <option value="COMPLETED">✅ Completed</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                    Description
                  </label>
                  <input
                    name="description"
                    placeholder="Short description (optional)"
                    className="h-12 w-full rounded-xl border-2 border-slate-200 bg-white px-4 text-base font-medium transition-all focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <FaUsers className="h-5 w-5 text-blue-600" />
                  <label className="text-sm font-bold text-slate-700 dark:text-slate-300">
                    Team Members
                  </label>
                  <span className="rounded-lg bg-blue-100 px-2 py-1 text-xs font-bold text-blue-600 dark:bg-blue-900/50">
                    {allUsers.length} available
                  </span>
                </div>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {allUsers.map((u) => (
                    <label
                      key={u.id}
                      className="group/member flex cursor-pointer items-center gap-3 rounded-xl border-2 border-slate-200 bg-slate-50 p-4 transition-all hover:border-blue-500 hover:bg-blue-50 hover:shadow-md dark:border-slate-700 dark:bg-slate-800 dark:hover:border-blue-600 dark:hover:bg-slate-700"
                    >
                      <input 
                        type="checkbox" 
                        name="memberIds" 
                        value={u.id}
                        className="h-5 w-5 rounded-lg border-2 border-slate-300 text-blue-600 focus:ring-2 focus:ring-blue-500/50"
                      />
                      <div className="flex-1">
                        <div className="font-semibold text-slate-900 group-hover/member:text-blue-600 dark:text-white">
                          {u.name}
                        </div>
                        <div className="text-xs text-slate-500">
                          {u.jobTitle ?? u.role}
                          {u.team?.name && (
                            <span className="ml-1 rounded bg-slate-200 px-1.5 py-0.5 text-xs font-medium dark:bg-slate-700">
                              {u.team.name}
                            </span>
                          )}
                        </div>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-3 border-t-2 border-slate-200 pt-6 dark:border-slate-700">
                <button
                  type="submit"
                  className="flex items-center gap-2 rounded-xl bg-blue-600 px-8 py-4 text-base font-bold text-white shadow-lg transition-all hover:bg-blue-700 hover:shadow-xl"
                >
                  <FaPlus className="h-5 w-5" />
                  Create Project
                </button>
              </div>
            </form>
          </div>
        )}

        {projects.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-12 dark:border-slate-700 dark:bg-slate-900">
            <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-slate-200 dark:bg-slate-800">
              <FaInbox className="h-10 w-10 text-slate-400" />
            </div>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white">No Projects Yet</h3>
            <p className="mt-2 text-center text-base text-slate-500">
              Create your first project to start collaborating with your team
            </p>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {projects.map((p) => {
              const memberIdSet = new Set(p.members.map((m) => m.userId));
              const availableUsers = allUsers.filter(
                (u) => !memberIdSet.has(u.id),
              );

              const statusStyles = {
                ACTIVE: "bg-green-100 text-green-700 border-green-300 dark:bg-green-900/50 dark:text-green-400",
                PAUSED: "bg-yellow-100 text-yellow-700 border-yellow-300 dark:bg-yellow-900/50 dark:text-yellow-400",
                COMPLETED: "bg-blue-100 text-blue-700 border-blue-300 dark:bg-blue-900/50 dark:text-blue-400",
              };

              return (
                <div
                  key={p.id}
                  className="group flex flex-col justify-between gap-6 rounded-2xl border-2 border-slate-200 bg-white p-6 shadow-lg transition-all hover:border-blue-500 hover:shadow-2xl dark:border-slate-700 dark:bg-slate-800"
                >
                  {/* Project Header */}
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1">
                        <h2 className="text-xl font-bold text-slate-900 group-hover:text-blue-600 dark:text-white">
                          {p.name}
                        </h2>
                        <div className="mt-2 flex items-center gap-2 text-sm text-slate-500">
                          <FaBriefcase className="h-4 w-4" />
                          <span className="font-medium">{p.client?.company ?? "Internal Project"}</span>
                        </div>
                      </div>
                      <span className={`rounded-xl border-2 px-4 py-2 text-xs font-bold ${statusStyles[p.status as keyof typeof statusStyles]}`}>
                        {p.status === 'ACTIVE' ? '🟢 Active' : p.status === 'PAUSED' ? '⏸️ Paused' : '✅ Done'}
                      </span>
                    </div>

                    {p.description && (
                      <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-900/50">
                        <p className="text-sm text-slate-700 dark:text-slate-300">
                          {p.description}
                        </p>
                      </div>
                    )}

                    {/* Team Members */}
                    <div className="space-y-3">
                      <div className="flex items-center gap-2">
                        <FaUsers className="h-5 w-5 text-blue-600" />
                        <span className="text-sm font-bold text-slate-700 dark:text-slate-300">
                          Team
                        </span>
                        <span className="rounded-lg bg-blue-100 px-2 py-1 text-xs font-bold text-blue-600 dark:bg-blue-900/50">
                          {p.members.length}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {p.members.map((m) => (
                          <div
                            key={m.userId}
                            className="group/member inline-flex items-center gap-2 rounded-xl border-2 border-slate-200 bg-slate-50 px-3 py-2 transition-all hover:border-blue-500 hover:bg-blue-50 dark:border-slate-700 dark:bg-slate-900/50"
                          >
                            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 font-bold text-white shadow-md">
                              {m.user.name.charAt(0).toUpperCase()}
                            </div>
                            <div className="flex flex-col">
                              <span className="text-sm font-semibold text-slate-900 dark:text-white">
                                {m.user.name}
                              </span>
                              <span className="text-xs text-slate-500">
                                {m.user.team?.name ?? m.user.jobTitle ?? m.user.role}
                              </span>
                            </div>
                            {canManage && (
                              <form action={removeProjectMemberAction}>
                                <input
                                  type="hidden"
                                  name="projectId"
                                  value={p.id}
                                />
                                <input
                                  type="hidden"
                                  name="userId"
                                  value={m.userId}
                                />
                                <button
                                  type="submit"
                                  aria-label={`Remove ${m.user.name}`}
                                  className="ml-1 flex h-6 w-6 items-center justify-center rounded-lg bg-red-100 text-sm font-bold text-red-600 transition-all hover:bg-red-600 hover:text-white dark:bg-red-900/50"
                                >
                                  ×
                                </button>
                              </form>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Add Member Form */}
                  {canManage && availableUsers.length > 0 && (
                    <form
                      action={addProjectMemberAction}
                      className="flex items-center gap-3 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-900/50"
                    >
                      <input type="hidden" name="projectId" value={p.id} />
                      <select
                        name="userId"
                        required
                        className="h-10 flex-1 rounded-lg border-2 border-slate-200 bg-white px-3 text-sm font-medium transition-all focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      >
                        <option value="">Add team member...</option>
                        {availableUsers.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.name} · {u.jobTitle ?? u.role}
                            {u.team?.name ? ` (${u.team.name})` : ""}
                          </option>
                        ))}
                      </select>
                      <button
                        type="submit"
                        className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-bold text-white transition-all hover:bg-blue-700"
                      >
                        Add
                      </button>
                    </form>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
