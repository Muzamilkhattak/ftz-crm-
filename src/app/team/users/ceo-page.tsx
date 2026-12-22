'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  FaCircleExclamation,
  FaPen,
  FaPlus,
  FaRotateLeft,
  FaTrash,
} from 'react-icons/fa6';
import { UserEditModal } from '@/components/user-edit-modal';
import {
  createTeamUserWithResult,
  resetUserPassword,
  deleteUser,
  updateTeamUser,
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
  const [selectedUser, setSelectedUser] = useState<(User & { password?: string }) | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [addingUser, setAddingUser] = useState(false);
  const [loading, setLoading] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleAddUser = async (formData: FormData) => {
    setAddingUser(true);
    setMessage(null);
    try {
      const result = await createTeamUserWithResult(formData);
      if (result.success) {
        setMessage({ type: 'success', text: 'New team member created successfully' });
        setShowAddForm(false);
        router.refresh();
      } else {
        setMessage({ type: 'error', text: result.error || 'Failed to add user' });
      }
    } finally {
      setAddingUser(false);
    }
  };

  const handleEditClick = async (user: User) => {
    // For now, we'll store a placeholder since passwords are hashed
    // In production, you might want to fetch actual password from server
    setSelectedUser({
      ...user,
      password: undefined, // Passwords are hashed, so we can't retrieve them
    });
  };

  const handleResetPassword = async (userId: string) => {
    if (!confirm('Reset password for this user? They will need to log in with the temporary password.')) {
      return;
    }

    setLoading(userId);
    try {
      const result = await resetUserPassword(userId);
      if (result.success) {
        setMessage({
          type: 'success',
          text: result.message || 'Password reset instructions sent.',
        });
        router.refresh();
      } else {
        setMessage({ type: 'error', text: result.error || 'Failed to reset password' });
      }
    } catch (error) {
      setMessage({ type: 'error', text: 'An error occurred' });
    } finally {
      setLoading(null);
    }
  };

  const handleDeleteUser = async (userId: string) => {
    if (!confirm('PERMANENTLY delete this user from the database? Their clients, tasks, and files will be reassigned to you. This cannot be undone.')) {
      return;
    }

    setLoading(userId);
    try {
      const result = await deleteUser(userId);
      if (result.success) {
        setMessage({ type: 'success', text: 'User deleted successfully' });
        router.refresh();
      } else {
        setMessage({ type: 'error', text: result.error || 'Failed to delete user' });
      }
    } catch (error) {
      setMessage({ type: 'error', text: 'An error occurred' });
    } finally {
      setLoading(null);
    }
  };

  const handleEditSave = async (data: any) => {
    setLoading(selectedUser?.id || null);
    try {
      const formData = new FormData();
      formData.append('userId', selectedUser?.id || '');
      formData.append('name', data.name);
      formData.append('role', data.role);
      formData.append('jobTitle', data.jobTitle);
      formData.append('teamId', data.teamId);
      if (data.newPassword) {
        formData.append('newPassword', data.newPassword);
      }

      await updateTeamUser(formData);
      setMessage({ type: 'success', text: 'User updated successfully' });
      setSelectedUser(null);
      router.refresh();
    } catch (error) {
      setMessage({ type: 'error', text: 'Failed to update user' });
    } finally {
      setLoading(null);
    }
  };

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">CEO User Management</h1>
          <p className="text-gray-600 mt-1">Manage users, passwords, and permissions</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="bg-blue-50 px-4 py-2 rounded-lg">
            <p className="text-sm text-blue-900">Total Users: {users.length}</p>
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
          <input
            name="password"
            type="password"
            minLength={8}
            required
            placeholder="Password (min 8 chars) *"
            className="h-10 rounded-xl border border-gray-300 px-3 text-sm"
          />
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
          <div className="sm:col-span-2 lg:col-span-3 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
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
          className={`p-4 rounded-lg flex items-gap-3 ${
            message.type === 'success'
              ? 'bg-green-50 border border-green-200 text-green-800'
              : 'bg-red-50 border border-red-200 text-red-800'
          }`}
        >
          <FaCircleExclamation className="h-5 w-5 mt-0.5" />
          <div>
            <p className="font-medium">{message.type === 'success' ? 'Success' : 'Error'}</p>
            <p className="text-sm">{message.text}</p>
          </div>
        </div>
      )}

      {/* Users Table */}
      <div className="border border-gray-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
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
                <tr key={user.id} className="hover:bg-gray-50 transition-colors">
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
                        <p className="text-xs text-gray-500">ID: {user.id.slice(0, 8)}...</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-700">{user.email}</td>
                  <td className="px-6 py-4 text-sm text-gray-700">
                    {user.jobTitle || '-'}
                  </td>
                  <td className="px-6 py-4">
                    <span className="inline-block px-3 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                      {user.role.replace(/_/g, ' ')}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-700">
                    {teams.find((t) => t.id === user.teamId)?.name || '-'}
                  </td>
                  <td className="px-6 py-4">
                    <span
                      className={`inline-block px-3 py-1 rounded-full text-xs font-medium ${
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
                        onClick={() => handleEditClick(user)}
                        disabled={loading === user.id}
                        className="p-2 hover:bg-blue-50 rounded text-blue-600 disabled:opacity-50"
                        title="Edit user"
                      >
                        <FaPen className="h-4 w-4" />
                      </button>
                      {user.id !== currentUserId && (
                        <>
                          <button
                            onClick={() => handleResetPassword(user.id)}
                            disabled={loading === user.id}
                            className="p-2 hover:bg-orange-50 rounded text-orange-600 disabled:opacity-50"
                            title="Reset password"
                          >
                            <FaRotateLeft className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteUser(user.id)}
                            disabled={loading === user.id}
                            className="p-2 hover:bg-red-50 rounded text-red-600 disabled:opacity-50"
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
      <div className="grid grid-cols-4 gap-4 mt-6">
        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <p className="text-sm text-gray-600">Total Users</p>
          <p className="text-2xl font-bold text-gray-900">{users.length}</p>
        </div>
        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <p className="text-sm text-gray-600">Managers</p>
          <p className="text-2xl font-bold text-gray-900">
            {users.filter((u) => u.role === 'manager').length}
          </p>
        </div>
        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <p className="text-sm text-gray-600">Team Leads</p>
          <p className="text-2xl font-bold text-gray-900">
            {users.filter((u) => u.role === 'team_lead').length}
          </p>
        </div>
        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <p className="text-sm text-gray-600">Active Users</p>
          <p className="text-2xl font-bold text-gray-900">
            {users.filter((u) => !u.banned).length}
          </p>
        </div>
      </div>

      {/* Edit Modal */}
      {selectedUser && (
        <UserEditModal
          user={selectedUser}
          teams={teams}
          isOpen={!!selectedUser}
          onClose={() => setSelectedUser(null)}
          onSave={handleEditSave}
        />
      )}
    </div>
  );
}
