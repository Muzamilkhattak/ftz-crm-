'use client';

import { useState } from 'react';
import {
  FaCopy,
  FaEnvelope,
  FaEye,
  FaEyeSlash,
  FaPen,
  FaRotateLeft,
  FaTrash,
  FaUsers,
} from 'react-icons/fa6';
import { Button } from '@/components/ui/button';

interface User {
  id: string;
  name: string;
  email: string;
  role: 'ceo' | 'manager' | 'team_lead' | 'member';
  jobTitle: string | null;
  teamId: string | null;
  banned: boolean;
  createdAt: Date;
}

interface CEODashboardProps {
  users: User[];
  teams: Array<{ id: string; name: string }>;
  currentUserId: string;
  onUpdateUser?: (userId: string, data: any) => void;
  onDeleteUser?: (userId: string) => void;
  onResetPassword?: (userId: string) => void;
}

export function CEOUserManagement({
  users,
  teams,
  currentUserId,
  onUpdateUser,
  onDeleteUser,
  onResetPassword,
}: CEODashboardProps) {
  const [visiblePasswords, setVisiblePasswords] = useState<Set<string>>(
    new Set()
  );
  const [selectedUser, setSelectedUser] = useState<string | null>(null);
  const [editingUser, setEditingUser] = useState<string | null>(null);

  const togglePasswordVisibility = (userId: string) => {
    setVisiblePasswords((prev) => {
      const next = new Set(prev);
      if (next.has(userId)) {
        next.delete(userId);
      } else {
        next.add(userId);
      }
      return next;
    });
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-[28px] font-semibold">CEO Dashboard</h1>
          <p className="text-sm text-[var(--muted-foreground)]">
            Manage users, passwords, and permissions
          </p>
        </div>
        <div className="flex gap-2">
          <div className="inline-flex items-center gap-2 rounded-full bg-[var(--surface)] px-4 py-2 text-sm">
            <FaUsers className="h-4 w-4" />
            <span>{users.length} users</span>
          </div>
        </div>
      </div>

      {/* Stats Row */}
      <div className="grid gap-4 md:grid-cols-4">
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="text-sm text-[var(--muted-foreground)]">Total Users</div>
          <div className="text-2xl font-bold">{users.length}</div>
        </div>
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="text-sm text-[var(--muted-foreground)]">Managers</div>
          <div className="text-2xl font-bold">
            {users.filter((u) => u.role === 'manager').length}
          </div>
        </div>
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="text-sm text-[var(--muted-foreground)]">Team Leads</div>
          <div className="text-2xl font-bold">
            {users.filter((u) => u.role === 'team_lead').length}
          </div>
        </div>
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="text-sm text-[var(--muted-foreground)]">Members</div>
          <div className="text-2xl font-bold">
            {users.filter((u) => u.role === 'member').length}
          </div>
        </div>
      </div>

      {/* Users Table */}
      <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="border-b border-[var(--border)] bg-[var(--surface-muted)]">
              <tr>
                <th className="px-6 py-3 text-left text-sm font-semibold">User</th>
                <th className="px-6 py-3 text-left text-sm font-semibold">Email</th>
                <th className="px-6 py-3 text-left text-sm font-semibold">Password</th>
                <th className="px-6 py-3 text-left text-sm font-semibold">Role</th>
                <th className="px-6 py-3 text-left text-sm font-semibold">Department</th>
                <th className="px-6 py-3 text-left text-sm font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {users.map((user) => (
                <tr
                  key={user.id}
                  className="hover:bg-[var(--surface-muted)] transition-colors"
                >
                  {/* User Name */}
                  <td className="px-6 py-4">
                    <div className="flex flex-col">
                      <span className="font-medium">{user.name}</span>
                      <span className="text-xs text-[var(--muted-foreground)]">
                        {user.jobTitle || 'No job title'}
                      </span>
                    </div>
                  </td>

                  {/* Email */}
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <FaEnvelope className="h-4 w-4 text-[var(--muted-foreground)]" />
                      <span className="text-sm">{user.email}</span>
                    </div>
                  </td>

                  {/* Password Display & Actions */}
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <div className="relative">
                        <input
                          type={visiblePasswords.has(user.id) ? 'text' : 'password'}
                          value="••••••••••••"
                          disabled
                          className="w-32 px-3 py-1.5 rounded bg-[var(--background)] border border-[var(--border)] text-sm"
                        />
                      </div>
                      <button
                        onClick={() => togglePasswordVisibility(user.id)}
                        className="p-1.5 hover:bg-[var(--background)] rounded transition-colors"
                        title="Toggle password visibility"
                      >
                        {visiblePasswords.has(user.id) ? (
                          <FaEyeSlash className="h-4 w-4" />
                        ) : (
                          <FaEye className="h-4 w-4" />
                        )}
                      </button>
                      <button
                        onClick={() => copyToClipboard('password')}
                        className="p-1.5 hover:bg-[var(--background)] rounded transition-colors"
                        title="Copy password"
                      >
                        <FaCopy className="h-4 w-4" />
                      </button>
                    </div>
                  </td>

                  {/* Role */}
                  <td className="px-6 py-4">
                    <span className="inline-flex items-center rounded-full bg-blue-100 px-3 py-1 text-xs font-medium text-blue-700">
                      {user.role.replace('_', ' ')}
                    </span>
                  </td>

                  {/* Department */}
                  <td className="px-6 py-4">
                    <span className="text-sm">
                      {teams.find((t) => t.id === user.teamId)?.name || 'No Department'}
                    </span>
                  </td>

                  {/* Actions */}
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setSelectedUser(user.id)}
                        className="p-1.5 hover:bg-[var(--background)] rounded transition-colors"
                        title="Edit user"
                      >
                        <FaPen className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => onResetPassword?.(user.id)}
                        className="p-1.5 hover:bg-[var(--background)] rounded transition-colors text-orange-600"
                        title="Reset password"
                      >
                        <FaRotateLeft className="h-4 w-4" />
                      </button>
                      {user.id !== currentUserId && (
                        <button
                          onClick={() => onDeleteUser?.(user.id)}
                          className="p-1.5 hover:bg-[var(--background)] rounded transition-colors text-red-600"
                          title="Delete user"
                        >
                          <FaTrash className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
