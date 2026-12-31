'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  FaCheck,
  FaCircleExclamation,
  FaCopy,
  FaEye,
  FaEyeSlash,
  FaKey,
  FaPen,
  FaPlus,
  FaRotateLeft,
  FaTrash,
  FaXmark,
} from 'react-icons/fa6';
import { PasswordField } from '@/components/password-field';
import { UserEditModal, type UserEditPayload } from '@/components/user-edit-modal';
import {
  createTeamUserWithResult,
  resetUserPassword,
  deleteUser,
  updateTeamUserWithResult,
} from './actions';

interface User {
  id: string;
  name: string;
  email: string;
  image?: string | null;
  role: 'ceo' | 'manager' | 'team_lead' | 'member';
  jobTitle: string | null;
  teamId: string | null;
  banned: boolean;
  createdAt: Date;
}

interface Team {
  id: string;
  name: string;
}

interface ResetPopupData {
  userName: string;
  userEmail: string;
  tempPassword: string;
}

export function CEOUserDashboard({
  users,
  teams,
  currentUserId,
}: {
  users: User[];
  teams: Team[];
  currentUserId: string;
}) {
  const router = useRouter();
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newUserPassword, setNewUserPassword] = useState('');
  const [addingUser, setAddingUser] = useState(false);
  const [loading, setLoading] = useState<string | null>(null);
  const [message, setMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [resetPopup, setResetPopup] = useState<ResetPopupData | null>(null);
  const [resetVisible, setResetVisible] = useState(true);
  const [copiedMode, setCopiedMode] = useState<'password' | 'details' | null>(null);

  const handleAddUser = async (formData: FormData) => {
    setAddingUser(true);
    setMessage(null);
    try {
      const result = await createTeamUserWithResult(formData);
      if (result.success) {
        setMessage({
          type: 'success',
          text: 'New team member created successfully.',
        });
        setNewUserPassword('');
        setShowAddForm(false);
        router.refresh();
      } else {
        setMessage({
          type: 'error',
          text: result.error || 'Failed to add user',
        });
      }
    } catch (err) {
      setMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to add user',
      });
    } finally {
      setAddingUser(false);
    }
  };

  const handleResetPassword = async (user: User) => {
    if (
      !confirm(
        `Reset password for ${user.name}? A new temporary password will be generated and shown once so you can copy and share it.`,
      )
    ) {
      return;
    }

    setLoading(user.id);
    setMessage(null);
    try {
      const result = await resetUserPassword(user.id);
      if (result.success && result.tempPassword) {
        setResetPopup({
          userName: result.userName || user.name,
          userEmail: result.userEmail || user.email,
          tempPassword: result.tempPassword,
        });
        setResetVisible(true);
        setCopiedMode(null);
        router.refresh();
      } else {
        setMessage({
          type: 'error',
          text: result.error || 'Failed to reset password',
        });
      }
    } catch (err) {
      setMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'An error occurred',
      });
    } finally {
      setLoading(null);
    }
  };

  async function copyResetText(mode: 'password' | 'details') {
    if (!resetPopup) return;
    const text =
      mode === 'password'
        ? resetPopup.tempPassword
        : `Name: ${resetPopup.userName}\nEmail: ${resetPopup.userEmail}\nTemporary Password: ${resetPopup.tempPassword}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMode(mode);
      setTimeout(() => setCopiedMode(null), 2000);
    } catch {
      setMessage({
        type: 'error',
        text: 'Clipboard copy blocked by browser. Please select and copy manually.',
      });
    }
  }

  const handleDeleteUser = async (userId: string) => {
    if (
      !confirm(
        'PERMANENTLY delete this user from the database? Their clients, tasks, and files will be reassigned to you. This cannot be undone.',
      )
    ) {
      return;
    }

    setLoading(userId);
    setMessage(null);
    try {
      const result = await deleteUser(userId);
      if (result.success) {
        setMessage({ type: 'success', text: 'User deleted successfully' });
        router.refresh();
      } else {
        setMessage({
          type: 'error',
          text: result.error || 'Failed to delete user',
        });
      }
    } catch (err) {
      setMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'An error occurred',
      });
    } finally {
      setLoading(null);
    }
  };

  const handleEditSave = async (data: UserEditPayload) => {
    if (!selectedUser) return { error: 'No user selected' };
    setLoading(selectedUser.id);
    setMessage(null);
    try {
      const formData = new FormData();
      formData.append('userId', selectedUser.id);
      formData.append('name', data.name);
      formData.append('role', data.role);
      formData.append('jobTitle', data.jobTitle);
      formData.append('teamId', data.teamId);
      if (data.newPassword) {
        formData.append('newPassword', data.newPassword);
      }

      const result = await updateTeamUserWithResult(formData);
      if (result.error) {
        return { error: result.error };
      }
      setMessage({
        type: 'success',
        text: data.newPassword
          ? `Updated ${data.name} and set a new password.`
          : `Updated ${data.name} successfully.`,
      });
      setSelectedUser(null);
      router.refresh();
      return {};
    } catch (err) {
      return {
        error: err instanceof Error ? err.message : 'Failed to update user',
      };
    } finally {
      setLoading(null);
    }
  };

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">CEO User Management</h1>
          <p className="mt-1 text-gray-600">
            Manage users, passwords, and permissions
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-blue-50 px-4 py-2">
            <p className="text-sm font-medium text-blue-900">
              Total Users: {users.length}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-blue-700"
          >
            <FaPlus className="h-3.5 w-3.5" />
            {showAddForm ? 'Close Form' : 'Add User'}
          </button>
        </div>
      </div>

      {/* Add User Form */}
      {showAddForm && (
        <form
          action={handleAddUser}
          className="grid gap-4 rounded-2xl border-2 border-blue-200 bg-white p-6 shadow-sm sm:grid-cols-2 lg:grid-cols-3"
        >
          <input
            name="name"
            required
            placeholder="Full Name *"
            className="h-10 rounded-xl border border-gray-300 px-3 text-sm"
          />
          <input
            name="email"
            type="email"
            required
            placeholder="Email Address *"
            className="h-10 rounded-xl border border-gray-300 px-3 text-sm"
          />
          <div className="sm:col-span-2 lg:col-span-1">
            <PasswordField
              name="password"
              value={newUserPassword}
              onChange={setNewUserPassword}
              required
              minLength={8}
              placeholder="Password (min 8 chars) *"
              ariaLabel="New user password"
            />
          </div>
          <input
            name="jobTitle"
            placeholder="Job Title (e.g. Video Editor)"
            className="h-10 rounded-xl border border-gray-300 px-3 text-sm"
          />
          <select
            name="teamId"
            defaultValue=""
            className="h-10 rounded-xl border border-gray-300 bg-white px-3 text-sm"
          >
            <option value="">No Department</option>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          <select
            name="role"
            defaultValue="member"
            className="h-10 rounded-xl border border-gray-300 bg-white px-3 text-sm"
          >
            <option value="member">Member</option>
            <option value="team_lead">Team Lead</option>
            <option value="manager">Manager</option>
            <option value="ceo">CEO</option>
          </select>
          <div className="flex justify-end gap-2 sm:col-span-2 lg:col-span-3">
            <button
              type="button"
              onClick={() => {
                setShowAddForm(false);
                setNewUserPassword('');
              }}
              className="rounded-xl border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={addingUser}
              className="rounded-xl bg-blue-600 px-5 py-2 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {addingUser ? 'Creating...' : 'Create User'}
            </button>
          </div>
        </form>
      )}

      {/* Message Alert */}
      {message && (
        <div
          role={message.type === 'error' ? 'alert' : 'status'}
          className={`flex items-start gap-3 rounded-lg border p-4 ${
            message.type === 'success'
              ? 'border-green-200 bg-green-50 text-green-800'
              : 'border-red-200 bg-red-50 text-red-800'
          }`}
        >
          <FaCircleExclamation className="mt-0.5 h-5 w-5 shrink-0" />
          <div className="flex-1">
            <p className="font-medium">
              {message.type === 'success' ? 'Success' : 'Error'}
            </p>
            <p className="text-sm">{message.text}</p>
          </div>
          <button
            type="button"
            onClick={() => setMessage(null)}
            aria-label="Dismiss message"
            className="rounded p-1 hover:bg-black/5"
          >
            <FaXmark className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Users Table */}
      <div className="overflow-hidden rounded-lg border border-gray-200">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="border-b border-gray-200 bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">
                  User Name
                </th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">
                  Email
                </th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">
                  Job Title
                </th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">
                  Role
                </th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">
                  Department
                </th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {users.map((user) => (
                <tr
                  key={user.id}
                  className="transition-colors hover:bg-gray-50"
                >
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      {user.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={user.image}
                          alt={user.name}
                          className="h-9 w-9 shrink-0 rounded-full border border-gray-200 object-cover"
                        />
                      ) : (
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white">
                          {user.name.charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div>
                        <p className="font-medium text-gray-900">{user.name}</p>
                        <p className="text-xs text-gray-500">
                          ID: {user.id.slice(0, 8)}...
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-700">
                    {user.email}
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-700">
                    {user.jobTitle || '-'}
                  </td>
                  <td className="px-6 py-4">
                    <span className="inline-block rounded-full bg-blue-100 px-3 py-1 text-xs font-medium text-blue-800">
                      {user.role.replace(/_/g, ' ')}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-700">
                    {teams.find((t) => t.id === user.teamId)?.name || '-'}
                  </td>
                  <td className="px-6 py-4">
                    <span
                      className={`inline-block rounded-full px-3 py-1 text-xs font-medium ${
                        user.banned
                          ? 'bg-red-100 text-red-800'
                          : 'bg-green-100 text-green-800'
                      }`}
                    >
                      {user.banned ? 'Disabled' : 'Active'}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedUser(user)}
                        disabled={loading === user.id}
                        className="rounded p-2 text-blue-600 hover:bg-blue-50 disabled:opacity-50"
                        title="Edit user"
                      >
                        <FaPen className="h-4 w-4" />
                      </button>
                      {user.id !== currentUserId && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleResetPassword(user)}
                            disabled={loading === user.id}
                            className="rounded p-2 text-orange-600 hover:bg-orange-50 disabled:opacity-50"
                            title="Reset password"
                          >
                            <FaRotateLeft className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteUser(user.id)}
                            disabled={loading === user.id}
                            className="rounded p-2 text-red-600 hover:bg-red-50 disabled:opacity-50"
                            title="Delete user permanently"
                          >
                            <FaTrash className="h-4 w-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Stats */}
      <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
        <div className="rounded-lg border border-gray-200 bg-white p-4">
          <p className="text-sm text-gray-600">Total Users</p>
          <p className="text-2xl font-bold text-gray-900">{users.length}</p>
        </div>
        <div className="rounded-lg border border-gray-200 bg-white p-4">
          <p className="text-sm text-gray-600">Managers</p>
          <p className="text-2xl font-bold text-gray-900">
            {users.filter((u) => u.role === 'manager').length}
          </p>
        </div>
        <div className="rounded-lg border border-gray-200 bg-white p-4">
          <p className="text-sm text-gray-600">Team Leads</p>
          <p className="text-2xl font-bold text-gray-900">
            {users.filter((u) => u.role === 'team_lead').length}
          </p>
        </div>
        <div className="rounded-lg border border-gray-200 bg-white p-4">
          <p className="text-sm text-gray-600">Active Users</p>
          <p className="text-2xl font-bold text-gray-900">
            {users.filter((u) => !u.banned).length}
          </p>
        </div>
      </div>

      {/* Edit Modal */}
      {selectedUser && (
        <UserEditModal
          key={selectedUser.id}
          user={selectedUser}
          teams={teams}
          isOpen={!!selectedUser}
          onClose={() => setSelectedUser(null)}
          onSave={handleEditSave}
        />
      )}

      {/* One-Click Copy Temporary Password Popup */}
      {resetPopup && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Temporary Password Ready"
        >
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-gray-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                  <FaKey className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-lg font-bold text-gray-900">
                    Temporary Password Ready
                  </h2>
                  <p className="text-xs text-gray-500">
                    {resetPopup.userName} · {resetPopup.userEmail}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setResetPopup(null)}
                aria-label="Close popup"
                className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
              >
                <FaXmark className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              Copy and share this temporary password now. It is stored securely as a one-way <strong>bcrypt</strong> hash and will not be shown again after you close this popup.
            </div>

            <div className="flex items-center justify-between gap-2 rounded-xl border border-gray-300 bg-gray-50 px-3.5 py-3">
              <code className="select-all font-mono text-base font-bold tracking-wide text-gray-900">
                {resetVisible
                  ? resetPopup.tempPassword
                  : '•'.repeat(resetPopup.tempPassword.length)}
              </code>
              <button
                type="button"
                onClick={() => setResetVisible((v) => !v)}
                aria-label={resetVisible ? 'Hide password' : 'Show password'}
                className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-200 hover:text-gray-800"
              >
                {resetVisible ? (
                  <FaEyeSlash className="h-4 w-4" />
                ) : (
                  <FaEye className="h-4 w-4" />
                )}
              </button>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={() => copyResetText('password')}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-700"
              >
                {copiedMode === 'password' ? (
                  <>
                    <FaCheck className="h-4 w-4" />
                    Copied Password!
                  </>
                ) : (
                  <>
                    <FaCopy className="h-4 w-4" />
                    Copy Password
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => copyResetText('details')}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm font-bold text-gray-800 hover:bg-gray-50"
              >
                {copiedMode === 'details' ? (
                  <>
                    <FaCheck className="h-4 w-4 text-emerald-600" />
                    Copied Login Info!
                  </>
                ) : (
                  <>
                    <FaCopy className="h-4 w-4" />
                    Copy Email + Pass
                  </>
                )}
              </button>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setResetPopup(null)}
                className="rounded-lg px-4 py-1.5 text-xs font-semibold text-gray-500 hover:bg-gray-100 hover:text-gray-800"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
