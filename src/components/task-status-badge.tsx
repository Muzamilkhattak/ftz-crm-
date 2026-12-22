'use client';

import {
  FaCheck,
  FaCircleExclamation,
  FaClock,
  FaPause,
} from 'react-icons/fa6';

interface TaskStatusBadgeProps {
  status: 'pending' | 'in_progress' | 'submitted' | 'approved' | 'rejected' | 'paused';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  size?: 'sm' | 'md' | 'lg';
}

export function TaskStatusBadge({ status, priority, size = 'md' }: TaskStatusBadgeProps) {
  // Status colors
  const statusColors: Record<string, { bg: string; text: string; border: string; icon: React.ReactNode }> = {
    pending: {
      bg: 'bg-yellow-50',
      text: 'text-yellow-700',
      border: 'border-yellow-200',
      icon: <FaClock className="h-3 w-3" />,
    },
    in_progress: {
      bg: 'bg-blue-50',
      text: 'text-blue-700',
      border: 'border-blue-200',
      icon: <FaCircleExclamation className="h-3 w-3" />,
    },
    submitted: {
      bg: 'bg-purple-50',
      text: 'text-purple-700',
      border: 'border-purple-200',
      icon: <FaCheck className="h-3 w-3" />,
    },
    approved: {
      bg: 'bg-green-50',
      text: 'text-green-700',
      border: 'border-green-200',
      icon: <FaCheck className="h-3 w-3" />,
    },
    rejected: {
      bg: 'bg-red-50',
      text: 'text-red-700',
      border: 'border-red-200',
      icon: <FaCircleExclamation className="h-3 w-3" />,
    },
    paused: {
      bg: 'bg-gray-50',
      text: 'text-gray-700',
      border: 'border-gray-200',
      icon: <FaPause className="h-3 w-3" />,
    },
  };

  // Priority colors
  const priorityColors: Record<string, string> = {
    low: 'bg-green-100',
    medium: 'bg-yellow-100',
    high: 'bg-orange-100',
    urgent: 'bg-red-100',
  };

  const priorityRing: Record<string, string> = {
    low: 'ring-green-300',
    medium: 'ring-yellow-300',
    high: 'ring-orange-300',
    urgent: 'ring-red-300',
  };

  const sizeClasses = {
    sm: 'px-2 py-1 text-xs gap-1',
    md: 'px-3 py-1.5 text-sm gap-1.5',
    lg: 'px-4 py-2 text-base gap-2',
  };

  const statusColor = statusColors[status];
  const priorityBg = priorityColors[priority];
  const priorityRingClass = priorityRing[priority];

  return (
    <div className="flex items-center gap-2">
      {/* Status Badge */}
      <div
        className={`inline-flex items-center ${sizeClasses[size]} rounded-full border ${statusColor.border} ${statusColor.bg} ${statusColor.text}`}
      >
        {statusColor.icon}
        <span className="font-medium capitalize">{status.replace('_', ' ')}</span>
      </div>

      {/* Priority Indicator */}
      <div
        className={`w-3 h-3 rounded-full ring-2 ${priorityRingClass} ${priorityBg}`}
        title={`Priority: ${priority.charAt(0).toUpperCase() + priority.slice(1)}`}
      />
    </div>
  );
}

// Status + Priority Legend
export function TaskStatusLegend() {
  return (
    <div className="p-4 bg-[var(--background)] rounded-lg border border-[var(--border)]">
      <h3 className="font-semibold text-sm mb-3">Task Status & Priority</h3>
      
      <div className="grid grid-cols-2 gap-4">
        {/* Status */}
        <div className="space-y-2">
          <h4 className="text-xs font-semibold text-[var(--muted-foreground)]">Status</h4>
          <div className="space-y-1 text-xs">
            <div className="flex items-center gap-2">
              <div className="px-2 py-0.5 rounded-full bg-yellow-50 text-yellow-700 border border-yellow-200">Pending</div>
              <span className="text-[var(--muted-foreground)]">Not started</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">In Progress</div>
              <span className="text-[var(--muted-foreground)]">Being worked on</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200">Submitted</div>
              <span className="text-[var(--muted-foreground)]">Awaiting review</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="px-2 py-0.5 rounded-full bg-green-50 text-green-700 border border-green-200">Approved</div>
              <span className="text-[var(--muted-foreground)]">Completed</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="px-2 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200">Rejected</div>
              <span className="text-[var(--muted-foreground)]">Changes needed</span>
            </div>
          </div>
        </div>

        {/* Priority */}
        <div className="space-y-2">
          <h4 className="text-xs font-semibold text-[var(--muted-foreground)]">Priority</h4>
          <div className="space-y-1 text-xs">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-green-100 ring-2 ring-green-300" />
              <span className="text-[var(--muted-foreground)]">Low</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-yellow-100 ring-2 ring-yellow-300" />
              <span className="text-[var(--muted-foreground)]">Medium</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-orange-100 ring-2 ring-orange-300" />
              <span className="text-[var(--muted-foreground)]">High</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-red-100 ring-2 ring-red-300" />
              <span className="text-[var(--muted-foreground)]">Urgent</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
