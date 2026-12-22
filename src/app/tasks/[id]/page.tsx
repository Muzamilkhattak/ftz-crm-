import { notFound } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { db } from "@/server/db";
import {
  canModifyDeadlineOrReassign,
  canReviewTask,
  canSubmitTask,
  type Role,
} from "@/server/permissions";
import { requireUser } from "@/server/require-user";
import {
  addChecklistItemAction,
  addTaskCommentAction,
  deleteChecklistItemAction,
  deleteTaskAction,
  editTaskAction,
  extendDeadlineAction,
  requestChangesAction,
  requestExtensionAction,
  startTaskAction,
  submitTaskAction,
  changeTaskStatusAction,
  toggleChecklistItemAction,
  uploadTaskAttachmentAction,
} from "./actions";
import { TaskTimeTrackingWrapper } from "./time-tracking-wrapper";

export default async function TaskDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { user } = await requireUser();
  const role = user.role as Role;
  const { id } = await params;

  const [task, clients, projects] = await Promise.all([
    db.task.findUnique({
      where: { id },
      include: {
        client: { select: { id: true, company: true } },
        project: { select: { id: true, name: true } },
        assignee: { select: { id: true, name: true, teamId: true } },
        reviewer: { select: { id: true, name: true } },
        submission: true,
        checklist: { orderBy: { position: "asc" } },
        documents: {
          where: { deletedAt: null },
          include: {
            versions: {
              orderBy: { versionNo: "desc" },
              take: 1,
              include: { uploadedBy: { select: { name: true } } },
            },
          },
          orderBy: { createdAt: "desc" },
        },
        events: { orderBy: { createdAt: "desc" }, take: 20 },
        comments: {
          include: { author: { select: { name: true } } },
          orderBy: { createdAt: "desc" },
        },
        timeEntries: {
          include: { user: { select: { id: true, name: true } } },
          orderBy: { startedAt: "desc" },
          take: 10,
        },
      },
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

  if (!task) {
    notFound();
  }

  const ledTeams =
    role === "team_lead"
      ? await db.team.findMany({
          where: { leadId: user.id },
          select: { id: true },
        })
      : [];
  const ledTeamIds = ledTeams.map((t) => t.id);

  // Scoped access check (CEO, Manager, Team Lead, Social Media Manager, or task participant)
  const isSmm = (user.jobTitle ?? "").toLowerCase().includes("social");
  const canSee =
    role === "ceo" ||
    role === "manager" ||
    isSmm ||
    task.assigneeId === user.id ||
    task.createdById === user.id ||
    task.reviewerId === user.id ||
    (role === "team_lead" &&
      task.assignee?.teamId &&
      ledTeamIds.includes(task.assignee.teamId));

  if (!canSee) {
    notFound();
  }

  const isAssignee = canSubmitTask({ id: user.id, role }, task);
  const canReview = canReviewTask(
    { id: user.id, role, ledTeamIds },
    { assigneeId: task.assigneeId, assigneeTeamId: task.assignee?.teamId ?? null },
  );
  const canEditDeadline = canModifyDeadlineOrReassign({ id: user.id, role });
  const isCeoOrManager = role === 'ceo' || role === 'manager';

  return (
    <AppShell role={role} userName={user.name}>
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Main Column */}
        <div className="space-y-6 lg:col-span-8">
          <div className="rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h1 className="text-2xl font-bold text-slate-900">{task.title}</h1>
              <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">
                {task.status}
              </span>
            </div>
            {task.description && (
              <div className="rounded-xl bg-slate-50 p-4 text-sm leading-relaxed text-slate-700 whitespace-pre-wrap border border-slate-100">
                {task.description}
              </div>
            )}

            {/* Work Submission */}
            {task.submission && (
              <div className="bg-green-50 border border-green-200 rounded-lg p-4 mt-4">
                <div className="flex items-start gap-3">
                  <div className="flex-1">
                    <h4 className="text-sm font-semibold text-green-900 mb-2">
                      Work Submission
                    </h4>
                    <p className="text-sm text-gray-700 whitespace-pre-wrap mb-3">
                      {task.submission.description}
                    </p>
                    {task.submission.links && task.submission.links.length > 0 && (
                      <div>
                        <p className="text-xs font-medium text-gray-600 mb-2">
                          Attached Links:
                        </p>
                        <div className="space-y-1">
                          {task.submission.links.map((link: string, index: number) => (
                            <a
                              key={index}
                              href={link}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-2 text-sm text-blue-600 hover:text-blue-700 hover:underline"
                            >
                              {link}
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-2">
              {isCeoOrManager && (
                <form action={changeTaskStatusAction} className="inline-block">
                  <input type="hidden" name="taskId" value={task.id} />
                  <div className="flex items-center gap-2">
                    <select
                      name="status"
                      defaultValue={task.status}
                      className="px-3 py-2 border border-gray-300 rounded-md text-sm"
                    >
                      <option value="DRAFT">DRAFT</option>
                      <option value="ASSIGNED">ASSIGNED</option>
                      <option value="IN_PROGRESS">IN_PROGRESS</option>
                      <option value="IN_REVIEW">IN_REVIEW</option>
                      <option value="CHANGES_REQUESTED">CHANGES_REQUESTED</option>
                      <option value="APPROVED">APPROVED</option>
                      <option value="LOCKED">LOCKED</option>
                      <option value="CANCELLED">CANCELLED</option>
                    </select>
                    <Button type="submit" size="sm" variant="outline">
                      Change Status
                    </Button>
                  </div>
                </form>
              )}

              {isAssignee && task.status === "ASSIGNED" && (
                <form action={startTaskAction}>
                  <input type="hidden" name="taskId" value={task.id} />
                  <Button type="submit" size="sm">
                    Start task
                  </Button>
                </form>
              )}

            </div>

            {isAssignee &&
              ["ASSIGNED", "IN_PROGRESS", "CHANGES_REQUESTED"].includes(
                task.status,
              ) && (
                <form
                  action={submitTaskAction}
                  className="mt-4 space-y-3 rounded-xl border-2 border-blue-200 bg-blue-50/50 p-4"
                >
                  <input type="hidden" name="taskId" value={task.id} />
                  <h3 className="text-sm font-bold text-blue-900">
                    Submit Work for Review
                  </h3>
                  <textarea
                    name="submissionDescription"
                    rows={2}
                    placeholder="What did you complete? Add notes for the reviewer..."
                    className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-sm"
                  />
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                        Time Spent (Hours)
                      </label>
                      <input
                        name="timeHours"
                        type="number"
                        min={0}
                        step={1}
                        defaultValue={0}
                        className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                        Time Spent (Minutes)
                      </label>
                      <input
                        name="timeMinutes"
                        type="number"
                        min={0}
                        max={59}
                        step={1}
                        defaultValue={0}
                        className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                        Work Link (Optional)
                      </label>
                      <input
                        name="submissionLink"
                        type="url"
                        placeholder="https://..."
                        className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      Upload Video / Screenshot / Document / ZIP (Optional, multiple files, max 50 MB each)
                    </label>
                    <input
                      name="submissionFile"
                      type="file"
                      multiple
                      accept="video/mp4,video/webm,video/quicktime,image/png,image/jpeg,image/webp,application/pdf,application/zip,.docx,.xlsx,.txt,.csv"
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs file:mr-2 file:rounded file:border-0 file:bg-blue-600 file:px-2.5 file:py-1 file:text-[11px] file:font-semibold file:text-white"
                    />
                  </div>
                  <Button type="submit" size="sm">
                    Submit for Review
                  </Button>
                </form>
              )}
          </div>

          {/* CEO / Manager Deadline Edit / Extend (Day + Time) */}
          {canEditDeadline &&
            task.status !== "APPROVED" &&
            task.status !== "CANCELLED" && (
              <form
                action={extendDeadlineAction}
                className="space-y-3 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-5"
              >
                <h2 className="text-[16px] font-semibold">
                  Edit or extend deadline
                </h2>
                <input type="hidden" name="taskId" value={task.id} />
                <div className="grid gap-3 md:grid-cols-2">
                  <input
                    name="dueAt"
                    type="datetime-local"
                    required
                    className="h-9 rounded-[6px] border border-[var(--input)] px-3 text-sm"
                  />
                  <input
                    name="reason"
                    required
                    placeholder="Reason for deadline change"
                    className="h-9 rounded-[6px] border border-[var(--input)] px-3 text-sm"
                  />
                </div>
                <Button type="submit" size="sm" variant="outline">
                  Save new deadline
                </Button>
              </form>
            )}

          {/* Reviewer Request Changes with New Deadline */}
          {canReview && task.status === "IN_REVIEW" && (
            <form
              action={requestChangesAction}
              className="space-y-3 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-5"
            >
              <h2 className="text-[16px] font-semibold">Request changes</h2>
              <input type="hidden" name="taskId" value={task.id} />
              <div className="grid gap-3 md:grid-cols-2">
                <input
                  name="dueAt"
                  type="datetime-local"
                  required
                  className="h-9 rounded-[6px] border border-[var(--input)] px-3 text-sm"
                />
                <input
                  name="comment"
                  required
                  placeholder="What needs to change?"
                  className="h-9 rounded-[6px] border border-[var(--input)] px-3 text-sm"
                />
              </div>
              <Button type="submit" size="sm" variant="outline">
                Request changes
              </Button>
            </form>
          )}

          {/* Assignee / Team Lead Extension Request */}
          {(isAssignee || role === "team_lead") &&
            ["ASSIGNED", "IN_PROGRESS", "CHANGES_REQUESTED", "LOCKED"].includes(
              task.status,
            ) && (
              <form
                action={requestExtensionAction}
                className="space-y-3 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-5"
              >
                <h2 className="text-[16px] font-semibold">Request extension</h2>
                <input type="hidden" name="taskId" value={task.id} />
                <div className="grid gap-3 md:grid-cols-2">
                  <input
                    name="requestedDueAt"
                    type="datetime-local"
                    required
                    className="h-9 rounded-[6px] border border-[var(--input)] px-3 text-sm"
                  />
                  <input
                    name="reason"
                    required
                    placeholder="Reason for extension request"
                    className="h-9 rounded-[6px] border border-[var(--input)] px-3 text-sm"
                  />
                </div>
                <Button type="submit" size="sm" variant="outline">
                  Submit extension request
                </Button>
              </form>
            )}

          {/* Subtasks / Checklist */}
          <div className="rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3">
            <h2 className="text-[16px] font-semibold">
              Subtasks ({task.checklist.filter((i) => i.done).length}/
              {task.checklist.length})
            </h2>
            <ul className="divide-y divide-[var(--border)] text-sm">
              {task.checklist.length === 0 && (
                <li className="py-2 text-xs text-[var(--muted-foreground)]">
                  No subtasks yet.
                </li>
              )}
              {task.checklist.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-2 py-2"
                >
                  <form action={toggleChecklistItemAction} className="flex items-center gap-2">
                    <input type="hidden" name="taskId" value={task.id} />
                    <input type="hidden" name="itemId" value={item.id} />
                    <input type="hidden" name="done" value={String(item.done)} />
                    <button
                      type="submit"
                      className={`h-5 w-5 rounded border text-xs font-bold ${
                        item.done
                          ? "border-emerald-600 bg-emerald-600 text-white"
                          : "border-slate-300 bg-white"
                      }`}
                    >
                      {item.done ? "✓" : ""}
                    </button>
                    <span className={item.done ? "line-through text-slate-400" : ""}>
                      {item.label}
                    </span>
                  </form>
                  <form action={deleteChecklistItemAction}>
                    <input type="hidden" name="taskId" value={task.id} />
                    <input type="hidden" name="itemId" value={item.id} />
                    <button
                      type="submit"
                      className="text-xs text-red-600 hover:underline"
                    >
                      Remove
                    </button>
                  </form>
                </li>
              ))}
            </ul>
            <form action={addChecklistItemAction} className="flex gap-2 pt-1">
              <input type="hidden" name="taskId" value={task.id} />
              <input
                name="label"
                required
                placeholder="Add a subtask..."
                className="h-9 flex-1 rounded-[6px] border border-[var(--input)] px-3 text-sm"
              />
              <Button type="submit" size="sm" variant="outline">
                Add
              </Button>
            </form>
          </div>

          {/* Attachments */}
          <div className="rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3">
            <h2 className="text-[16px] font-semibold">
              Attachments ({task.documents.length})
            </h2>
            <ul className="divide-y divide-[var(--border)] text-sm">
              {task.documents.length === 0 && (
                <li className="py-2 text-xs text-[var(--muted-foreground)]">
                  No attachments yet.
                </li>
              )}
              {task.documents.map((doc) => {
                const mime = doc.versions[0]?.mimeType ?? "";
                const isImage =
                  mime.startsWith("image/") ||
                  /\.(png|jpe?g|webp|svg|gif)$/i.test(doc.name);
                const isVideo =
                  mime.startsWith("video/") ||
                  /\.(mp4|webm|mov)$/i.test(doc.name);
                return (
                  <li
                    key={doc.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-2.5"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {doc.externalUrl && isImage && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={doc.externalUrl}
                          alt={doc.name}
                          className="h-12 w-12 shrink-0 rounded-lg border border-slate-200 bg-slate-50 object-contain p-0.5"
                        />
                      )}
                      {doc.externalUrl && isVideo && (
                        <video
                          src={doc.externalUrl}
                          controls
                          className="h-20 w-32 shrink-0 rounded-lg border border-slate-200 bg-black object-contain"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="truncate font-medium">{doc.name}</div>
                        <div className="text-xs text-[var(--muted-foreground)]">
                          /{doc.folder} · {doc.versions[0]?.uploadedBy?.name ?? "Unknown"} ·{" "}
                          {doc.createdAt.toISOString().slice(0, 10)}
                        </div>
                      </div>
                    </div>
                    {doc.externalUrl && (
                      <a
                        href={doc.externalUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs font-semibold text-blue-600 hover:underline"
                      >
                        Open / Download
                      </a>
                    )}
                  </li>
                );
              })}
            </ul>
            <form
              action={uploadTaskAttachmentAction}
              className="flex flex-wrap items-center gap-2 pt-1"
            >
              <input type="hidden" name="taskId" value={task.id} />
              <input
                name="file"
                type="file"
                required
                className="h-9 flex-1 rounded-[6px] border border-[var(--input)] bg-white px-2 text-xs"
              />
              <Button type="submit" size="sm" variant="outline">
                Upload Attachment
              </Button>
            </form>
          </div>

          {/* Comments */}
          <div className="rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3">
            <h2 className="text-[16px] font-semibold">
              Comments ({task.comments.length})
            </h2>
            <ul className="divide-y divide-[var(--border)] text-sm">
              {task.comments.length === 0 && (
                <li className="py-2 text-xs text-[var(--muted-foreground)]">
                  No comments yet.
                </li>
              )}
              {task.comments.map((c) => (
                <li key={c.id} className="py-2 space-y-0.5">
                  <div className="flex justify-between text-xs text-[var(--muted-foreground)]">
                    <span className="font-semibold text-slate-700">
                      {c.author.name}
                    </span>
                    <span className="tabular-nums">
                      {c.createdAt.toISOString().slice(0, 16).replace("T", " ")}
                    </span>
                  </div>
                  <p className="text-sm">{c.body}</p>
                </li>
              ))}
            </ul>
            <form action={addTaskCommentAction} className="flex gap-2 pt-1">
              <input type="hidden" name="taskId" value={task.id} />
              <input
                name="body"
                required
                placeholder="Write a comment..."
                className="h-9 flex-1 rounded-[6px] border border-[var(--input)] px-3 text-sm"
              />
              <Button type="submit" size="sm">
                Post
              </Button>
            </form>
          </div>

          {/* History */}
          <div className="rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-5">
            <h2 className="text-[16px] font-semibold">History</h2>
            <ul className="mt-3 divide-y divide-[var(--border)] text-sm">
              {task.events.map((ev) => (
                <li
                  key={ev.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2"
                >
                  <span>
                    <strong className="font-medium">{ev.action}</strong>
                    {ev.reason ? ` — ${ev.reason}` : ""}
                  </span>
                  <span className="text-xs tabular-nums text-[var(--muted-foreground)]">
                    {ev.createdAt.toISOString().slice(0, 16).replace("T", " ")}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {/* Time Tracking */}
          {isAssignee && (
            <TaskTimeTrackingWrapper
              taskId={task.id}
              timeEntries={task.timeEntries}
              userId={user.id}
            />
          )}
        </div>

        {/* Side Panel (320px) */}
        <aside className="space-y-4 lg:col-span-4">
          <div className="rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3 text-sm">
            <h2 className="text-[16px] font-semibold">Details</h2>
            <div>
              <span className="text-[var(--muted-foreground)]">Client: </span>
              {task.client?.company ?? "Internal"}
            </div>
            <div>
              <span className="text-[var(--muted-foreground)]">Project: </span>
              {task.project?.name ?? "—"}
            </div>
            <div>
              <span className="text-[var(--muted-foreground)]">Group: </span>
              {task.groupName ?? "General"}
            </div>
            <div>
              <span className="text-[var(--muted-foreground)]">Assignee: </span>
              {task.assignee?.name ?? "Unassigned"}
            </div>
            <div>
              <span className="text-[var(--muted-foreground)]">Reviewer: </span>
              {task.reviewer?.name ?? "Unassigned"}
            </div>
            <div className="tabular-nums">
              <span className="text-[var(--muted-foreground)]">
                Current due:{" "}
              </span>
              {task.dueAt
                ? task.dueAt.toISOString().slice(0, 16).replace("T", " ")
                : "—"}
            </div>
            <div className="tabular-nums">
              <span className="text-[var(--muted-foreground)]">
                Original due:{" "}
              </span>
              {task.originalDueAt
                ? task.originalDueAt.toISOString().slice(0, 16).replace("T", " ")
                : "—"}
            </div>
            <div className="tabular-nums">
              <span className="text-[var(--muted-foreground)]">
                Revisions:{" "}
              </span>
              {task.revisionCount}
            </div>
          </div>

          {/* Edit / Delete Task */}
          {(isCeoOrManager || role === "team_lead") && (
            <details className="rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-5 text-sm">
              <summary className="cursor-pointer font-semibold">
                Edit Task
              </summary>
              <form action={editTaskAction} className="mt-3 space-y-2.5">
                <input type="hidden" name="taskId" value={task.id} />
                <input
                  name="title"
                  defaultValue={task.title}
                  required
                  className="h-9 w-full rounded-[6px] border border-[var(--input)] px-3 text-xs"
                />
                <textarea
                  name="description"
                  defaultValue={task.description ?? ""}
                  rows={2}
                  placeholder="Description"
                  className="w-full rounded-[6px] border border-[var(--input)] p-2 text-xs"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    name="priority"
                    defaultValue={task.priority}
                    className="h-9 rounded-[6px] border border-[var(--input)] bg-white px-2 text-xs"
                  >
                    <option value="LOW">Low</option>
                    <option value="NORMAL">Normal</option>
                    <option value="HIGH">High</option>
                    <option value="URGENT">Urgent</option>
                  </select>
                  <select
                    name="type"
                    defaultValue={task.type}
                    className="h-9 rounded-[6px] border border-[var(--input)] bg-white px-2 text-xs"
                  >
                    <option value="POST">Post</option>
                    <option value="REEL">Reel</option>
                    <option value="EDIT">Edit</option>
                    <option value="SHOOT">Shoot</option>
                    <option value="DEV">Dev</option>
                    <option value="OTHER">Other</option>
                  </select>
                </div>
                <select
                  name="clientId"
                  defaultValue={task.clientId ?? ""}
                  className="h-9 w-full rounded-[6px] border border-[var(--input)] bg-white px-2 text-xs"
                >
                  <option value="">Internal / No Client</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.company}
                    </option>
                  ))}
                </select>
                <select
                  name="projectId"
                  defaultValue={task.projectId ?? ""}
                  className="h-9 w-full rounded-[6px] border border-[var(--input)] bg-white px-2 text-xs"
                >
                  <option value="">No Project</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <input
                  name="groupName"
                  defaultValue={task.groupName ?? ""}
                  placeholder="Group (e.g. Content, Ads, Dev)"
                  className="h-9 w-full rounded-[6px] border border-[var(--input)] px-3 text-xs"
                />
                <Button type="submit" size="sm" className="w-full">
                  Save Changes
                </Button>
              </form>

              {isCeoOrManager && (
                <form action={deleteTaskAction} className="mt-3">
                  <input type="hidden" name="taskId" value={task.id} />
                  <Button
                    type="submit"
                    size="sm"
                    variant="destructive"
                    className="w-full"
                  >
                    Delete Task
                  </Button>
                </form>
              )}
            </details>
          )}
        </aside>
      </div>
    </AppShell>
  );
}
