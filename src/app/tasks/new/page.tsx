import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { db } from "@/server/db";
import type { Role } from "@/server/permissions";
import { requireUser } from "@/server/require-user";
import { createTaskAction } from "./actions";
import { FaTasks, FaCommentDots, FaAlignLeft, FaTag, FaExclamationTriangle, FaBriefcase, FaUsers, FaUserCheck, FaCalendarAlt, FaCheckCircle } from "react-icons/fa";

export default async function NewTaskPage() {
  const { user } = await requireUser();
  const role = user.role as Role;

  const [users, clients, projects] = await Promise.all([
    db.user.findMany({
      where: { banned: false },
      select: { id: true, name: true, role: true },
      orderBy: { name: "asc" },
    }),
    db.client.findMany({
      where: { deletedAt: null },
      select: { id: true, company: true },
      orderBy: { company: "asc" },
    }),
    db.project.findMany({
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <AppShell role={role} userName={user.name}>
      <div className="max-w-4xl space-y-8">
        {/* Page Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-4xl font-bold text-slate-900 dark:text-white">Create New Task</h1>
            <p className="mt-2 text-base text-slate-500">Set up a new task and assign it to your team</p>
          </div>
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-600 shadow-lg">
            <FaTasks className="h-8 w-8 text-white" />
          </div>
        </div>

        <form
          action={createTaskAction}
          className="space-y-6 rounded-2xl border-2 border-slate-200 bg-white p-8 shadow-lg dark:border-slate-700 dark:bg-slate-800"
        >
          {/* Task Title */}
          <div className="space-y-3">
            <label htmlFor="title" className="flex items-center gap-2 text-sm font-bold text-slate-700 dark:text-slate-300">
              <FaCommentDots className="h-5 w-5 text-blue-600" />
              Task Title *
            </label>
            <input
              id="title"
              name="title"
              required
              placeholder="Enter a clear, descriptive title..."
              className="h-14 w-full rounded-xl border-2 border-slate-200 bg-white px-4 text-base font-medium transition-all focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
          </div>

          {/* Description */}
          <div className="space-y-3">
            <label htmlFor="description" className="flex items-center gap-2 text-sm font-bold text-slate-700 dark:text-slate-300">
              <FaAlignLeft className="h-5 w-5 text-blue-600" />
              Description
            </label>
            <textarea
              id="description"
              name="description"
              rows={4}
              placeholder="Add task details, requirements, and any important notes..."
              className="w-full rounded-xl border-2 border-slate-200 bg-white p-4 text-base transition-all focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
          </div>

          {/* Type and Priority */}
          <div className="grid gap-6 md:grid-cols-2">
            <div className="space-y-3">
              <label htmlFor="type" className="flex items-center gap-2 text-sm font-bold text-slate-700 dark:text-slate-300">
                <FaTag className="h-5 w-5 text-blue-600" />
                Task Type
              </label>
              <select
                id="type"
                name="type"
                defaultValue="OTHER"
                className="h-12 w-full rounded-xl border-2 border-slate-200 bg-white px-4 text-base font-medium transition-all focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                <option value="POST">📱 Post</option>
                <option value="REEL">🎬 Reel</option>
                <option value="EDIT">✂️ Edit</option>
                <option value="SHOOT">📸 Shoot</option>
                <option value="DEV">💻 Development</option>
                <option value="OTHER">📋 Other</option>
              </select>
            </div>

            <div className="space-y-3">
              <label htmlFor="priority" className="flex items-center gap-2 text-sm font-bold text-slate-700 dark:text-slate-300">
                <FaExclamationTriangle className="h-5 w-5 text-blue-600" />
                Priority Level
              </label>
              <select
                id="priority"
                name="priority"
                defaultValue="NORMAL"
                className="h-12 w-full rounded-xl border-2 border-slate-200 bg-white px-4 text-base font-medium transition-all focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                <option value="LOW">🟢 Low Priority</option>
                <option value="NORMAL">🔵 Normal Priority</option>
                <option value="HIGH">🟠 High Priority</option>
                <option value="URGENT">🔴 Urgent Priority</option>
              </select>
            </div>
          </div>

          {/* Client, Project & Group */}
          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-2">
              <label htmlFor="clientId" className="flex items-center gap-2 text-sm font-bold text-slate-700 dark:text-slate-300">
                <FaBriefcase className="h-4 w-4 text-blue-600" />
                Client (optional)
              </label>
              <select
                id="clientId"
                name="clientId"
                className="h-12 w-full rounded-xl border-2 border-slate-200 bg-white px-4 text-sm font-medium focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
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
              <label htmlFor="projectId" className="block text-sm font-bold text-slate-700 dark:text-slate-300">
                Project (optional)
              </label>
              <select
                id="projectId"
                name="projectId"
                className="h-12 w-full rounded-xl border-2 border-slate-200 bg-white px-4 text-sm font-medium focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                <option value="">No project</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <label htmlFor="groupName" className="block text-sm font-bold text-slate-700 dark:text-slate-300">
                Group / Folder Label
              </label>
              <input
                id="groupName"
                name="groupName"
                placeholder="e.g. Content, Printing, Ads"
                className="h-12 w-full rounded-xl border-2 border-slate-200 bg-white px-4 text-sm font-medium focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
          </div>

          {/* Reference Files, Screenshots & Folder */}
          <div className="grid gap-4 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-5 md:grid-cols-3 dark:border-slate-700 dark:bg-slate-900/40">
            <div className="space-y-2 md:col-span-2">
              <label htmlFor="attachments" className="block text-sm font-bold text-slate-700 dark:text-slate-300">
                Attach Reference Files / Screenshots / Images (optional, multiple allowed)
              </label>
              <input
                id="attachments"
                name="attachments"
                type="file"
                multiple
                className="h-11 w-full rounded-xl border-2 border-slate-200 bg-white px-3 text-xs file:mr-2 file:rounded-lg file:border-0 file:bg-blue-600 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white"
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="attachmentFolder" className="block text-sm font-bold text-slate-700 dark:text-slate-300">
                Folder
              </label>
              <select
                id="attachmentFolder"
                name="attachmentFolder"
                defaultValue="docs"
                className="h-11 w-full rounded-xl border-2 border-slate-200 bg-white px-3 text-sm font-medium"
              >
                <option value="docs">docs</option>
                <option value="media">media</option>
                <option value="assets">assets</option>
                <option value="printing">printing</option>
                <option value="content">content</option>
              </select>
            </div>
          </div>

          {(role === "ceo" || role === "manager" || role === "team_lead") && (
            <div className="space-y-6 rounded-xl border-2 border-dashed border-blue-300 bg-blue-50 p-6 dark:border-blue-700 dark:bg-blue-900/20">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-600">
                  <FaUsers className="h-6 w-6 text-white" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">Assignment & Deadline</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400">Assign team members and set due date</p>
                </div>
              </div>

              <div className="grid gap-6 md:grid-cols-3">
                <div className="space-y-3">
                  <label htmlFor="assigneeId" className="flex items-center gap-2 text-sm font-bold text-slate-700 dark:text-slate-300">
                    <FaUserCheck className="h-5 w-5 text-blue-600" />
                    Assignee
                  </label>
                  <select
                    id="assigneeId"
                    name="assigneeId"
                    className="h-12 w-full rounded-xl border-2 border-slate-200 bg-white px-4 text-base font-medium transition-all focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  >
                    <option value="">📝 Draft (unassigned)</option>
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>
                        👤 {u.name} ({u.role})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-3">
                  <label htmlFor="reviewerId" className="flex items-center gap-2 text-sm font-bold text-slate-700 dark:text-slate-300">
                    <FaCheckCircle className="h-5 w-5 text-blue-600" />
                    Reviewer
                  </label>
                  <select
                    id="reviewerId"
                    name="reviewerId"
                    defaultValue={user.id}
                    className="h-12 w-full rounded-xl border-2 border-slate-200 bg-white px-4 text-base font-medium transition-all focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  >
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>
                        ✅ {u.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-3">
                  <label htmlFor="dueAt" className="flex items-center gap-2 text-sm font-bold text-slate-700 dark:text-slate-300">
                    <FaCalendarAlt className="h-5 w-5 text-blue-600" />
                    Deadline
                  </label>
                  <input
                    id="dueAt"
                    name="dueAt"
                    type="datetime-local"
                    className="h-12 w-full rounded-xl border-2 border-slate-200 bg-white px-4 text-base font-medium transition-all focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Submit Button */}
          <div className="flex items-center gap-4 border-t-2 border-slate-200 pt-6 dark:border-slate-700">
            <button
              type="submit"
              className="flex items-center gap-3 rounded-xl bg-blue-600 px-8 py-4 text-base font-bold text-white shadow-lg transition-all hover:bg-blue-700 hover:shadow-xl"
            >
              <FaCheckCircle className="h-6 w-6" />
              Create Task
            </button>
            <Link
              href="/tasks"
              className="rounded-xl border-2 border-slate-200 bg-white px-8 py-4 text-base font-bold text-slate-700 transition-all hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
            >
              Cancel
            </Link>
          </div>
        </form>
      </div>
    </AppShell>
  );
}
