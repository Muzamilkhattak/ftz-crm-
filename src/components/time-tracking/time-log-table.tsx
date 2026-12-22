'use client';

import {
  FaClock,
  FaDollarSign,
  FaPen,
  FaTrash,
} from 'react-icons/fa6';
import { Button } from '@/components/ui/button';
import { formatDate, formatTime } from '@/lib/utils';

interface TimeEntry {
  id: string;
  description?: string;
  startedAt: Date;
  endedAt?: Date;
  duration?: number;
  billable: boolean;
  hourlyRate?: number;
  task?: { id: string; title: string };
  project?: { id: string; name: string };
  client?: { id: string; company: string };
}

interface TimeLogTableProps {
  entries: TimeEntry[];
  onEdit?: (entry: TimeEntry) => void;
  onDelete?: (entryId: string) => void;
  showActions?: boolean;
}

export function TimeLogTable({
  entries,
  onEdit,
  onDelete,
  showActions = true,
}: TimeLogTableProps) {
  const formatDuration = (seconds?: number) => {
    if (!seconds) return '—';
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    return `${hours}h ${minutes}m`;
  };

  const calculateTotal = () => {
    return entries.reduce((sum, entry) => sum + (entry.duration || 0), 0);
  };

  const calculateBillableTotal = () => {
    return entries
      .filter(e => e.billable && e.hourlyRate)
      .reduce((sum, entry) => {
        const hours = (entry.duration || 0) / 3600;
        const rate = Number(entry.hourlyRate) || 0;
        return sum + (hours * rate);
      }, 0);
  };

  if (entries.length === 0) {
    return (
      <div className="rounded-lg border border-gray-200 bg-white p-8 text-center">
        <FaClock className="h-12 w-12 text-gray-400 mx-auto mb-3" />
        <p className="text-gray-600">No time entries yet</p>
        <p className="text-sm text-gray-500 mt-1">
          Start the timer to track your work
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-gray-200 bg-white overflow-hidden">
      {/* Header */}
      <div className="border-b border-gray-200 p-4 bg-gray-50">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <FaClock className="h-5 w-5 text-gray-600" />
            <h3 className="font-semibold text-gray-900">Time Log</h3>
          </div>
          <div className="text-sm text-gray-600">
            Total: <span className="font-semibold">{formatDuration(calculateTotal())}</span>
            {calculateBillableTotal() > 0 && (
              <span className="ml-4">
                Billable: <span className="font-semibold text-green-700">
                  ${calculateBillableTotal().toFixed(2)}
                </span>
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-600 uppercase">
                Description
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-600 uppercase">
                Context
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-600 uppercase">
                Start
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-600 uppercase">
                End
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-600 uppercase">
                Duration
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-600 uppercase">
                Billable
              </th>
              {showActions && (
                <th className="px-4 py-3 text-right text-xs font-medium text-gray-600 uppercase">
                  Actions
                </th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {entries.map((entry) => (
              <tr key={entry.id} className="hover:bg-gray-50 transition">
                <td className="px-4 py-3">
                  <div className="text-sm text-gray-900">
                    {entry.description || (
                      <span className="text-gray-400 italic">No description</span>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3">
                  <div className="text-sm space-y-1">
                    {entry.task && (
                      <div className="text-blue-600">Task: {entry.task.title}</div>
                    )}
                    {entry.project && (
                      <div className="text-purple-600">Project: {entry.project.name}</div>
                    )}
                    {entry.client && (
                      <div className="text-gray-700">Client: {entry.client.company}</div>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3 text-sm text-gray-700 tabular-nums">
                  {formatDate(entry.startedAt)}
                </td>
                <td className="px-4 py-3 text-sm text-gray-700 tabular-nums">
                  {entry.endedAt ? formatDate(entry.endedAt) : (
                    <span className="text-green-600 font-medium">Running...</span>
                  )}
                </td>
                <td className="px-4 py-3 text-sm font-medium text-gray-900 tabular-nums">
                  {formatDuration(entry.duration)}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    {entry.billable ? (
                      <>
                        <FaDollarSign className="h-4 w-4 text-green-600" />
                        <span className="text-sm text-green-700 font-medium">
                          {entry.hourlyRate ? `$${entry.hourlyRate}/h` : 'Yes'}
                        </span>
                      </>
                    ) : (
                      <span className="text-sm text-gray-500">No</span>
                    )}
                  </div>
                </td>
                {showActions && (
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-2">
                      {onEdit && (
                        <Button
                          onClick={() => onEdit(entry)}
                          size="sm"
                          variant="ghost"
                          className="h-8 w-8 p-0"
                        >
                          <FaPen className="h-4 w-4" />
                        </Button>
                      )}
                      {onDelete && (
                        <Button
                          onClick={() => {
                            if (confirm('Delete this time entry?')) {
                              onDelete(entry.id);
                            }
                          }}
                          size="sm"
                          variant="ghost"
                          className="h-8 w-8 p-0 text-red-600 hover:text-red-700 hover:bg-red-50"
                        >
                          <FaTrash className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
