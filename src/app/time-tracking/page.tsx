import { AppShell } from '@/components/app-shell';
import { requireUser } from '@/server/require-user';
import { type Role } from '@/server/permissions';
import { TimeTrackingWrapper } from './wrapper';
import { getActiveTimeEntry, getTimeEntries, getTimeSummary } from './actions';

export default async function TimeTrackingPage() {
  const { user } = await requireUser();
  const role = user.role as Role;

  const activeEntry = await getActiveTimeEntry();
  const entries = await getTimeEntries();
  const summary = await getTimeSummary();

  return (
    <AppShell role={role} userName={user.name}>
      <div className="space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Time Tracking</h1>
          <p className="text-sm text-gray-600 mt-1">
            Track your work hours and manage time entries
          </p>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="rounded-lg border border-gray-200 bg-white p-4">
            <div className="text-sm text-gray-600 mb-1">Total Hours</div>
            <div className="text-2xl font-semibold text-gray-900">
              {summary.totalHours.toFixed(1)}h
            </div>
          </div>
          <div className="rounded-lg border border-gray-200 bg-white p-4">
            <div className="text-sm text-gray-600 mb-1">Billable Hours</div>
            <div className="text-2xl font-semibold text-green-700">
              {summary.billableHours.toFixed(1)}h
            </div>
          </div>
          <div className="rounded-lg border border-gray-200 bg-white p-4">
            <div className="text-sm text-gray-600 mb-1">Total Amount</div>
            <div className="text-2xl font-semibold text-gray-900">
              ${summary.totalAmount.toFixed(2)}
            </div>
          </div>
          <div className="rounded-lg border border-gray-200 bg-white p-4">
            <div className="text-sm text-gray-600 mb-1">Entries</div>
            <div className="text-2xl font-semibold text-gray-900">
              {summary.entryCount}
            </div>
          </div>
        </div>

        {/* Time Tracking Interface */}
        <TimeTrackingWrapper
          activeEntry={activeEntry}
          entries={entries}
          currentUserId={user.id}
        />
      </div>
    </AppShell>
  );
}
