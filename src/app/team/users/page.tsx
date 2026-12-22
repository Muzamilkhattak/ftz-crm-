import Link from "next/link";
import { notFound } from "next/navigation";
import {
  FaBriefcase,
  FaBuilding,
  FaEnvelope,
  FaLock,
  FaPlus,
  FaShieldHalved,
  FaUser,
  FaUserPlus,
  FaUsers,
} from "react-icons/fa6";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { db } from "@/server/db";
import { canManageUsers, type Role } from "@/server/permissions";
import { requireUser } from "@/server/require-user";
import { createTeamUser, toggleTeamUserBan, updateTeamUser } from "./actions";
import { CEOUserDashboard } from "./ceo-page";

const JOB_TITLE_OPTIONS = [
  "Web Developer",
  "Graphic Designer",
  "Video Editor",
  "Videographer",
  "Social Media Manager",
  "Manager",
  "Team Lead",
];

export default async function TeamUsersPage() {
  const { user } = await requireUser();
  const role = user.role as Role;

  if (!canManageUsers({ id: user.id, role })) {
    notFound();
  }

  const [users, teams] = await Promise.all([
    db.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        image: true,
        role: true,
        jobTitle: true,
        teamId: true,
        banned: true,
        createdAt: true,
      },
      orderBy: { createdAt: "asc" },
    }),
    db.team.findMany({ orderBy: { name: "asc" } }),
  ]);

  // If user is CEO, show enhanced dashboard
  if (role === "ceo") {
    return (
      <AppShell role={role} userName={user.name}>
        <CEOUserDashboard 
          users={users as any}
          teams={teams}
          currentUserId={user.id}
        />
      </AppShell>
    );
  }

  // Manager view - vibrant interface
  return (
    <AppShell role={role} userName={user.name}>
      <div className="space-y-8">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-[36px] font-bold text-blue-600 flex items-center gap-3">
            <FaUsers className="w-9 h-9" />
            Team & Users
          </h1>
          <Link
            href="/team/teams"
            className="inline-flex h-14 items-center rounded-xl border-2 border-blue-600 bg-blue-50 px-6 text-lg font-semibold text-blue-600 hover:bg-blue-100 transition-colors"
          >
            <FaBuilding className="w-5 h-5 mr-2" />
            Manage Departments
          </Link>
        </div>

        <datalist id="job-titles">
          {JOB_TITLE_OPTIONS.map((t) => (
            <option key={t} value={t} />
          ))}
        </datalist>

        {/* Create User Form */}
        <form
          action={createTeamUser}
          className="grid gap-6 rounded-2xl border-2 border-green-600 bg-white shadow-lg p-8"
        >
          <h2 className="text-[28px] font-bold text-green-600 flex items-center gap-2">
            <FaUserPlus className="w-7 h-7" />
            Add New Team Member
          </h2>
          
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2 flex items-center gap-2">
                <FaUser className="w-4 h-4 text-blue-600" />
                Full Name
              </label>
              <input
                name="name"
                required
                placeholder="Enter full name"
                className="w-full h-12 rounded-xl border-2 border-gray-300 px-4 text-base font-medium focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-200 transition-all"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2 flex items-center gap-2">
                <FaEnvelope className="w-4 h-4 text-green-600" />
                Email Address
              </label>
              <input
                name="email"
                type="email"
                required
                placeholder="user@example.com"
                className="w-full h-12 rounded-xl border-2 border-gray-300 px-4 text-base font-medium focus:border-green-600 focus:outline-none focus:ring-2 focus:ring-green-200 transition-all"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2 flex items-center gap-2">
                <FaLock className="w-4 h-4 text-red-600" />
                Password
              </label>
              <input
                name="password"
                type="password"
                minLength={12}
                required
                placeholder="Min 12 characters"
                className="w-full h-12 rounded-xl border-2 border-gray-300 px-4 text-base font-medium focus:border-red-600 focus:outline-none focus:ring-2 focus:ring-red-200 transition-all"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2 flex items-center gap-2">
                <FaBriefcase className="w-4 h-4 text-purple-600" />
                Job Title
              </label>
              <input
                name="jobTitle"
                list="job-titles"
                placeholder="e.g. Video Editor"
                className="w-full h-12 rounded-xl border-2 border-gray-300 px-4 text-base font-medium focus:border-purple-600 focus:outline-none focus:ring-2 focus:ring-purple-200 transition-all"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2 flex items-center gap-2">
                <FaBuilding className="w-4 h-4 text-orange-600" />
                Department
              </label>
              <select
                name="teamId"
                defaultValue=""
                className="w-full h-12 rounded-xl border-2 border-gray-300 bg-white px-4 text-base font-medium focus:border-orange-600 focus:outline-none focus:ring-2 focus:ring-orange-200 transition-all"
              >
                <option value="">No department</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2 flex items-center gap-2">
                <FaShieldHalved className="w-4 h-4 text-indigo-600" />
                Role
              </label>
              <select
                name="role"
                defaultValue="member"
                className="w-full h-12 rounded-xl border-2 border-gray-300 bg-white px-4 text-base font-medium focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-200 transition-all"
              >
                <option value="manager">👔 Manager</option>
                <option value="team_lead">⭐ Team Lead</option>
                <option value="member">👤 Member</option>
              </select>
            </div>
          </div>

          <Button type="submit" size="lg" className="w-full md:w-auto text-lg h-14 rounded-xl bg-green-600 hover:bg-green-700 shadow-lg">
            <FaPlus className="w-5 h-5 mr-2" />
            Add Team Member
          </Button>
        </form>

        {/* Users List */}
        <div className="space-y-4">
          <h2 className="text-[28px] font-bold text-gray-800 flex items-center gap-2">
            <FaUsers className="w-7 h-7 text-blue-600" />
            Current Team Members ({users.length})
          </h2>

          {users.map((u) => {
            const roleEmoji = u.role === 'ceo' ? '👑' : u.role === 'manager' ? '👔' : u.role === 'team_lead' ? '⭐' : '👤';
            const statusEmoji = u.banned ? '🔴' : '🟢';
            
            return (
              <div
                key={u.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 border-gray-300 bg-white shadow-lg p-6 hover:border-blue-400 transition-colors"
              >
                <form
                  action={updateTeamUser}
                  className="flex flex-1 flex-wrap items-center gap-4"
                >
                  <input type="hidden" name="userId" value={u.id} />
                  
                  <div className="flex items-center gap-2">
                    <span className="text-2xl">{statusEmoji}</span>
                    <span className="text-2xl">{roleEmoji}</span>
                  </div>

                  <input
                    name="name"
                    defaultValue={u.name}
                    required
                    aria-label="Name"
                    className="h-12 w-48 rounded-xl border-2 border-gray-300 px-4 text-base font-semibold focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-200 transition-all"
                  />
                  
                  <span className="text-sm font-medium text-gray-600 px-3 py-2 bg-gray-100 rounded-lg">
                    {u.email}
                  </span>
                  
                  <input
                    name="jobTitle"
                    list="job-titles"
                    defaultValue={u.jobTitle ?? ""}
                    placeholder="Job title"
                    aria-label="Job title"
                    className="h-12 w-44 rounded-xl border-2 border-gray-300 px-4 text-base font-medium focus:border-purple-600 focus:outline-none focus:ring-2 focus:ring-purple-200 transition-all"
                  />
                  
                  <select
                    name="teamId"
                    defaultValue={u.teamId ?? ""}
                    aria-label="Department"
                    className="h-12 rounded-xl border-2 border-gray-300 bg-white px-4 text-base font-medium focus:border-orange-600 focus:outline-none focus:ring-2 focus:ring-orange-200 transition-all"
                  >
                    <option value="">No department</option>
                    {teams.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                  
                  <select
                    name="role"
                    defaultValue={u.role}
                    aria-label="Role"
                    className="h-12 rounded-xl border-2 border-gray-300 bg-white px-4 text-base font-medium focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-200 transition-all"
                  >
                    <option value="ceo">👑 CEO</option>
                    <option value="manager">👔 Manager</option>
                    <option value="team_lead">⭐ Team Lead</option>
                    <option value="member">👤 Member</option>
                  </select>
                  
                  <input
                    name="newPassword"
                    type="password"
                    minLength={12}
                    placeholder="New password"
                    aria-label="New password"
                    className="h-12 w-44 rounded-xl border-2 border-gray-300 px-4 text-base font-medium focus:border-red-600 focus:outline-none focus:ring-2 focus:ring-red-200 transition-all"
                  />
                  
                  <Button type="submit" size="default" variant="outline" className="h-12 rounded-xl border-2 font-semibold">
                    💾 Save
                  </Button>
                </form>

                {u.id !== user.id && (
                  <form action={toggleTeamUserBan}>
                    <input type="hidden" name="userId" value={u.id} />
                    <input
                      type="hidden"
                      name="banned"
                      value={String(u.banned)}
                    />
                    <Button
                      type="submit"
                      size="default"
                      variant={u.banned ? "outline" : "destructive"}
                      className="h-12 rounded-xl border-2 font-semibold"
                    >
                      {u.banned ? "✅ Enable" : "🚫 Disable"}
                    </Button>
                  </form>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </AppShell>
  );
}
