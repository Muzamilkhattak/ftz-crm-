'use client';

import { useState } from 'react';
import { FaCircleExclamation, FaXmark } from 'react-icons/fa6';
import { PasswordField } from '@/components/password-field';

interface User {
  id: string;
  name: string;
  email: string;
  role: 'ceo' | 'manager' | 'team_lead' | 'member';
  jobTitle: string | null;
  teamId: string | null;
  banned: boolean;
}

interface Team {
  id: string;
  name: string;
}

export interface UserEditPayload {
  name: string;
  email: string;
  role: 'ceo' | 'manager' | 'team_lead' | 'member';
  jobTitle: string;
  teamId: string;
  newPassword: string;
}

interface UserEditModalProps {
  user: User;
  teams: Team[];
  isOpen: boolean;
  onClose: () => void;
  onSave?: (data: UserEditPayload) => Promise<{ error?: string } | void>;
}

export function UserEditModal({
  user,
  teams,
  isOpen,
  onClose,
  onSave,
}: UserEditModalProps) {
  const [formData, setFormData] = useState<UserEditPayload>({
    name: user.name,
    email: user.email,
    role: user.role,
    jobTitle: user.jobTitle || '',
    teamId: user.teamId || '',
    newPassword: '',
  });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (!isOpen) return null;

  const handleSave = async () => {
    setError(null);
    if (!formData.name.trim()) {
      setError('Full name is required.');
      return;
    }
    const trimmedPassword = formData.newPassword.trim();
    if (trimmedPassword.length > 0 && trimmedPassword.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }

    setSaving(true);
    try {
      const result = await onSave?.({
        ...formData,
        name: formData.name.trim(),
        newPassword: trimmedPassword,
      });
      if (result?.error) {
        setError(result.error);
        return;
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update user.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-40 bg-black/50"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Edit ${user.name}`}
          className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-[var(--border)] p-6">
            <div>
              <h2 className="text-xl font-semibold">Edit User</h2>
              <p className="text-sm text-[var(--muted-foreground)]">{user.email}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="rounded-lg p-2 transition-colors hover:bg-[var(--background)]"
            >
              <FaXmark className="h-5 w-5" />
            </button>
          </div>

          {/* Content */}
          <div className="space-y-6 p-6">
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
              >
                <FaCircleExclamation className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* User Info Section */}
            <div className="space-y-4">
              <h3 className="text-sm font-semibold">User Information</h3>

              {/* Name */}
              <div>
                <label className="mb-2 block text-sm font-medium">Full Name</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2"
                  placeholder="Full name"
                />
              </div>

              {/* Email */}
              <div>
                <label className="mb-2 block text-sm font-medium">Email</label>
                <input
                  type="email"
                  value={formData.email}
                  disabled
                  className="w-full cursor-not-allowed rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 opacity-50"
                  placeholder="Email (read-only)"
                />
                <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                  Email cannot be changed
                </p>
              </div>

              {/* Job Title */}
              <div>
                <label className="mb-2 block text-sm font-medium">Job Title</label>
                <input
                  type="text"
                  value={formData.jobTitle}
                  onChange={(e) =>
                    setFormData({ ...formData, jobTitle: e.target.value })
                  }
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2"
                  placeholder="e.g. Social Media Manager"
                  list="job-titles"
                />
              </div>
            </div>

            {/* Role & Department Section */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-2 block text-sm font-medium">Role</label>
                <select
                  value={formData.role}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      role: e.target.value as User['role'],
                    })
                  }
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2"
                >
                  <option value="member">Member</option>
                  <option value="team_lead">Team Lead</option>
                  <option value="manager">Manager</option>
                  <option value="ceo">CEO</option>
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">Department</label>
                <select
                  value={formData.teamId}
                  onChange={(e) =>
                    setFormData({ ...formData, teamId: e.target.value })
                  }
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2"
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
            <div className="space-y-3 rounded-lg border border-[var(--border)] bg-[var(--background)] p-4">
              <h3 className="text-sm font-semibold">Password Management</h3>

              <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-xs text-blue-900">
                Existing passwords are stored as one-way <strong>bcrypt</strong> hashes and cannot be viewed. Use the options below to set a new password (with show/hide, generate &amp; copy), or use <strong>Reset Password</strong> on the table to issue a temporary password.
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">
                  Set New Password
                </label>
                <PasswordField
                  value={formData.newPassword}
                  onChange={(val) =>
                    setFormData({ ...formData, newPassword: val })
                  }
                  placeholder="Leave empty to keep current password"
                  minLength={8}
                  ariaLabel="Set new password"
                />
                <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                  Minimum 8 characters. Copy the password before saving if you want to share it with the user.
                </p>
              </div>
            </div>

            {/* Account Status */}
            <div className="rounded-lg border border-[var(--border)] bg-[var(--background)] p-4">
              <h3 className="mb-2 text-sm font-semibold">Account Status</h3>
              <div className="flex items-center gap-2">
                <div
                  className={`h-3 w-3 rounded-full ${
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
          <div className="flex items-center justify-end gap-3 border-t border-[var(--border)] p-6">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="rounded-lg border border-[var(--border)] px-4 py-2 transition-colors hover:bg-[var(--background)] disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="rounded-lg bg-[var(--primary)] px-4 py-2 font-semibold text-white transition-colors hover:bg-[var(--primary-hover)] disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
