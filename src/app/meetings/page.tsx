import { revalidatePath } from "next/cache";
import Link from "next/link";
import {
  FaBuilding,
  FaCalendarDays,
  FaCheck,
  FaClipboardList,
  FaClock,
  FaFileLines,
  FaLink,
  FaPlus,
} from "react-icons/fa6";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { db } from "@/server/db";
import { createMeeting } from "@/server/meetings";
import type { Role } from "@/server/permissions";
import { requireUser } from "@/server/require-user";

async function addMeetingAction(formData: FormData) {
  "use server";
  const { user } = await requireUser();
  const title = String(formData.get("title") ?? "").trim();
  const startsAt = String(formData.get("startsAt") ?? "");
  const clientId = String(formData.get("clientId") ?? "") || null;
  const link = String(formData.get("link") ?? "").trim() || null;
  if (!title || !startsAt) return;

  await createMeeting(
    { id: user.id, role: user.role as Role },
    { title, startsAt: new Date(startsAt), clientId, link, attendeeIds: [user.id] },
  );
  revalidatePath("/meetings");
}

export default async function MeetingsPage() {
  const { user } = await requireUser();
  const role = user.role as Role;
  const canCreate = role === "ceo" || role === "manager" || role === "team_lead";

  const [meetings, clients] = await Promise.all([
    db.meeting.findMany({
      where:
        role === "ceo" || role === "manager"
          ? {}
          : {
              OR: [
                { createdById: user.id },
                { attendees: { some: { userId: user.id } } },
              ],
            },
      include: { client: { select: { company: true } } },
      orderBy: { startsAt: "desc" },
      take: 30,
    }),
    db.client.findMany({
      where: { deletedAt: null },
      select: { id: true, company: true },
      orderBy: { company: "asc" },
    }),
  ]);

  return (
    <AppShell role={role} userName={user.name}>
      <div className="space-y-8">
        <h1 className="text-[36px] font-bold text-indigo-600 flex items-center gap-3">
          <FaCalendarDays className="w-9 h-9" />
          Meetings
        </h1>

        {canCreate && (
          <form
            id="add-meeting"
            action={addMeetingAction}
            className="rounded-2xl border-2 border-blue-600 bg-white p-8 shadow-lg"
          >
            <h2 className="text-[28px] font-bold text-blue-600 mb-6 flex items-center gap-2">
              <FaPlus className="w-7 h-7" />
              Schedule New Meeting
            </h2>
            
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2 flex items-center gap-2">
                  <FaFileLines className="w-4 h-4 text-blue-600" />
                  Meeting Title
                </label>
                <input
                  name="title"
                  required
                  placeholder="Enter meeting title"
                  className="w-full h-12 rounded-xl border-2 border-gray-300 px-4 text-base font-medium focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-200 transition-all"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2 flex items-center gap-2">
                  <FaClock className="w-4 h-4 text-green-600" />
                  Date & Time
                </label>
                <input
                  name="startsAt"
                  type="datetime-local"
                  required
                  className="w-full h-12 rounded-xl border-2 border-gray-300 px-4 text-base font-medium focus:border-green-600 focus:outline-none focus:ring-2 focus:ring-green-200 transition-all"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2 flex items-center gap-2">
                  <FaBuilding className="w-4 h-4 text-purple-600" />
                  Client (Optional)
                </label>
                <select
                  name="clientId"
                  defaultValue=""
                  className="w-full h-12 rounded-xl border-2 border-gray-300 bg-white px-4 text-base font-medium focus:border-purple-600 focus:outline-none focus:ring-2 focus:ring-purple-200 transition-all"
                >
                  <option value="">Internal / No client</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.company}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2">
                <label className="block text-sm font-semibold text-gray-700 mb-2 flex items-center gap-2">
                  <FaLink className="w-4 h-4 text-orange-600" />
                  Meeting Link (Optional)
                </label>
                <input
                  name="link"
                  type="url"
                  placeholder="https://meet.google.com/..."
                  className="w-full h-12 rounded-xl border-2 border-gray-300 px-4 text-base font-medium focus:border-orange-600 focus:outline-none focus:ring-2 focus:ring-orange-200 transition-all"
                />
              </div>

              <div className="flex items-end">
                <Button type="submit" size="lg" className="w-full h-12 rounded-xl bg-blue-600 hover:bg-blue-700 text-base font-bold shadow-lg">
                  <FaCheck className="w-5 h-5 mr-2" />
                  Schedule Meeting
                </Button>
              </div>
            </div>
          </form>
        )}

        {meetings.length === 0 ? (
          <div className="rounded-2xl border-2 border-blue-300 bg-blue-50 p-12 text-center shadow-lg">
            <FaCalendarDays className="w-20 h-20 mx-auto mb-6 text-blue-400" />
            <p className="text-[24px] font-semibold text-blue-800">
              No meetings scheduled yet
            </p>
            <p className="text-lg text-blue-600 mt-3">
              Schedule your first meeting to get started!
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <h2 className="text-[28px] font-bold text-gray-800 flex items-center gap-2">
              <FaClipboardList className="w-7 h-7 text-indigo-600" />
              Scheduled Meetings ({meetings.length})
            </h2>

            {meetings.map((m) => {
              const isPast = new Date(m.startsAt) < new Date();
              const isToday = new Date(m.startsAt).toDateString() === new Date().toDateString();
              const borderColor = isPast ? 'border-gray-400' : isToday ? 'border-green-400' : 'border-blue-400';
              const bgColor = isPast ? 'bg-gray-50' : isToday ? 'bg-green-50' : 'bg-blue-50';
              const statusEmoji = isPast ? '✅' : isToday ? '🔴' : '📅';
              
              return (
                <div
                  key={m.id}
                  className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 ${borderColor} ${bgColor} p-6 shadow-lg hover:shadow-xl transition-all`}
                >
                  <div className="flex items-start gap-4 flex-1">
                    <span className="text-3xl">{statusEmoji}</span>
                    <div>
                      <Link 
                        href={`/meetings/${m.id}`} 
                        className="text-[20px] font-bold text-gray-800 hover:text-blue-600 hover:underline"
                      >
                        {m.title}
                      </Link>
                      <div className="flex items-center gap-3 mt-2">
                        <span className="px-3 py-1 rounded-lg bg-purple-100 text-base font-semibold text-purple-700">
                          🏢 {m.client?.company ?? "Internal"}
                        </span>
                        {m.link && (
                          <a 
                            href={m.link} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="px-3 py-1 rounded-lg bg-blue-100 text-base font-semibold text-blue-700 hover:bg-blue-200 transition-colors"
                          >
                            🔗 Join Link
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[20px] font-bold text-gray-800">
                      {new Date(m.startsAt).toLocaleDateString('en-US', { 
                        month: 'short', 
                        day: 'numeric',
                        year: 'numeric'
                      })}
                    </div>
                    <div className="text-base font-semibold text-gray-600">
                      🕐 {new Date(m.startsAt).toLocaleTimeString('en-US', { 
                        hour: '2-digit', 
                        minute: '2-digit'
                      })}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
