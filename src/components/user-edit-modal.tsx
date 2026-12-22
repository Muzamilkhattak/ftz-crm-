'use client';

import { useState } from 'react';
import { FaXmark } from 'react-icons/fa6';

interface User {
  id: string;
  name: string;
  email: string;
  role: 'ceo' | 'manager' | 'team_lead' | 'member';
  jobTitle: string | null;
  teamId: string | null;
  banned: boolean;
  password?: string; // Store actual password
}

interface Team {
  id: string;
  name: string;
}

interface UserEditModalProps {
  user: User;
  teams: Team[];
  isOpen: boolean;
  onClose: () => void;
  onSave?: (data: any) => void;
}

export function UserEditModal({
  user,
  teams,
  isOpen,
  onClose,
  onSave,
}: UserEditModalProps) {
  const [showPassword, setShowPassword] = useState(false);
  const [copied, setCopied] = useState(false);
  const [formData, setFormData] = useState({
    name: user.name,
    email: user.email,
    role: user.role,
    jobTitle: user.jobTitle || '',
    teamId: user.teamId || '',
    newPassword: '',
  });

  if (!isOpen) return null;

  const handleCopyPassword = () => {
    if (user.password) {
      navigator.clipboard.writeText(user.password);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleSave = () => {
    onSave?.(formData);
    onClose();
  };

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50 z-40"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="bg-[var(--surface)] rounded-lg border border-[var(--border)] shadow-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto">
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b border-[var(--border)]">
            <div>
              <h2 className="text-xl font-semibold">Edit User</h2>
              <p className="text-sm text-[var(--muted-foreground)]">{user.email}</p>
            </div>
            <button
              onClick={onClose}
              className="p-2 hover:bg-[var(--background)] rounded-lg transition-colors"
            >
              <FaXmark className="h-5 w-5" />
            </button>
          </div>

          {/* Content */}
          <div className="p-6 space-y-6">
            {/* User Info Section */}
            <div className="space-y-4">
              <h3 className="font-semibold text-sm">User Information</h3>

              {/* Name */}
              <div>
                <label className="block text-sm font-medium mb-2">Full Name</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--background)]"
                  placeholder="Full name"
                />
              </div>

              {/* Email */}
              <div>
                <label className="block text-sm font-medium mb-2">Email</label>
                <input
                  type="email"
                  value={formData.email}
                  disabled
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--background)] opacity-50 cursor-not-allowed"
                  placeholder="Email (read-only)"
                />
                <p className="text-xs text-[var(--muted-foreground)] mt-1">Email cannot be changed</p>
              </div>

              {/* Job Title */}
              <div>
                <label className="block text-sm font-medium mb-2">Job Title</label>
                <input
                  type="text"
                  value={formData.jobTitle}
                  onChange={(e) =>
                    setFormData({ ...formData, jobTitle: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--background)]"
                  placeholder="e.g. Web Developer"
                  list="job-titles"
                />
              </div>
            </div>

            {/* Role & Department Section */}
            <div className="grid grid-cols-2 gap-4">
              {/* Role */}
              <div>
                <label className="block text-sm font-medium mb-2">Role</label>
                <select
                  value={formData.role}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      role: e.target.value as any,
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--background)]"
                >
                  <option value="member">Member</option>
                  <option value="team_lead">Team Lead</option>
                  <option value="manager">Manager</option>
                  <option value="ceo">CEO</option>
                </select>
              </div>

              {/* Department */}
              <div>
                <label className="block text-sm font-medium mb-2">Department</label>
                <select
                  value={formData.teamId}
                  onChange={(e) =>
                    setFormData({ ...formData, teamId: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--background)]"
                >
                  <option value="">No Department</option>
                  {teams.map((team) => (
                    <option key={team.id} value={team.id}>
                      {team.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Password Section */}
            <div className="space-y-4 p-4 bg-[var(--background)] rounded-lg border border-[var(--border)]">
              <h3 className="font-semibold text-sm">Password Management</h3>

              {/* Current Password Display */}
              <div>
                <label className="block text-sm font-medium mb-2">Current Password</label>
                <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
                  <p className="text-sm text-blue-900">
                    ⚠️ <strong>Security Note:</strong> Passwords are encrypted and cannot be viewed or retrieved.
                  </p>
                  <p className="text-xs text-blue-800 mt-2">
                    Passwords are hashed in the database for security. You can only:
                  </p>
                  <ul className="text-xs text-blue-800 mt-2 ml-4 list-disc">
                    <li>Reset password - User gets temporary password</li>
                    <li>Set new password - User can login with new password</li>
                  </ul>
                </div>
              </div>

              {/* Alternative: Show what CEO can do */}
              <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
                <h4 className="text-sm font-semibold text-green-900 mb-2">Password Management Options:</h4>
                <ul className="space-y-2 text-sm text-green-800">
                  <li>✅ <strong>Reset Password:</strong> Generate temporary password on main dashboard</li>
                  <li>✅ <strong>Set New Password:</strong> Enter new password below and click Save</li>
                  <li>✅ <strong>Share Credentials:</strong> Use secure methods to share passwords</li>
                </ul>
              </div>

              {/* New Password */}
              <div>
                <label className="block text-sm font-medium mb-2">Set New Password</label>
                <input
                  type="password"
                  value={formData.newPassword}
                  onChange={(e) =>
                    setFormData({ ...formData, newPassword: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--surface)]"
                  placeholder="Leave empty to keep current password"
                  minLength={12}
                />
                <p className="text-xs text-[var(--muted-foreground)] mt-1">
                  Minimum 12 characters
                </p>
              </div>
            </div>

            {/* Account Status */}
            <div className="p-4 bg-[var(--background)] rounded-lg border border-[var(--border)]">
              <h3 className="font-semibold text-sm mb-2">Account Status</h3>
              <div className="flex items-center gap-2">
                <div
                  className={`w-3 h-3 rounded-full ${
                    user.banned ? 'bg-red-500' : 'bg-green-500'
                  }`}
                />
                <span className="text-sm">
                  {user.banned ? 'Disabled' : 'Active'}
                </span>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-3 p-6 border-t border-[var(--border)]">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-[var(--border)] hover:bg-[var(--background)] transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              className="px-4 py-2 rounded-lg bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)] transition-colors"
            >
              Save Changes
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
