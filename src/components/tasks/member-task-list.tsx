'use client';

import { useState } from 'react';
import {
  FaChevronDown,
  FaCircleExclamation,
  FaClock,
} from 'react-icons/fa6';
import { TaskStatusBadge } from '@/components/task-status-badge';
import { TaskDetailModal } from './task-detail-modal';
import type { Task, User, TaskSubmission } from '@/generated/prisma/client';
import { formatDate } from '@/lib/utils';

interface MemberTaskListProps {
  tasks: any[];
  currentUser: any;
  onTaskStatusChange?: (taskId: string, status: string) => Promise<void>;
  onAddComment?: (taskId: string, comment: string) => Promise<void>;
  onAddSubmission?: (taskId: string, data: { description: string; links: string[] }) => Promise<void>;
}

type TaskFilter = 'all' | 'pending' | 'in_progress' | 'submitted' | 'approved' | 'rejected';

export function MemberTaskList({
  tasks,
  currentUser,
  onTaskStatusChange,
  onAddComment,
  onAddSubmission,
}: MemberTaskListProps) {
  const [filter, setFilter] = useState<TaskFilter>('all');
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({
    assigned: true,
    review: true,
  });
  const [selectedTask, setSelectedTask] = useState<any>(null);

  // Separate tasks by role
  const assignedTasks = tasks.filter((t) => t.assigneeId === currentUser.id);
  const reviewTasks = tasks.filter((t) => t.reviewerId === currentUser.id);

  // Apply filters
  const filterTasks = (taskList: typeof tasks) => {
    if (filter === 'all') return taskList;

    const statusMap: Record<TaskFilter, string[]> = {
      all: [],
      pending: ['DRAFT', 'ASSIGNED'],
      in_progress: ['IN_PROGRESS'],
      submitted: ['IN_REVIEW'],
      approved: ['APPROVED'],
      rejected: ['CHANGES_REQUESTED'],
    };

    return taskList.filter((t) => statusMap[filter].includes(t.status));
  };

  const filteredAssignedTasks = filterTasks(assignedTasks);
  const filteredReviewTasks = filterTasks(reviewTasks);

  const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      DRAFT: 'bg-slate-50 text-slate-700 border-slate-200',
      ASSIGNED: 'bg-blue-50 text-blue-700 border-blue-200',
      IN_PROGRESS: 'bg-cyan-50 text-cyan-700 border-cyan-200',
      IN_REVIEW: 'bg-purple-50 text-purple-700 border-purple-200',
      CHANGES_REQUESTED: 'bg-orange-50 text-orange-700 border-orange-200',
      APPROVED: 'bg-green-50 text-green-700 border-green-200',
      LOCKED: 'bg-red-50 text-red-700 border-red-200',
      CANCELLED: 'bg-gray-50 text-gray-700 border-gray-200',
    };
    return colors[status] || 'bg-gray-50 text-gray-700 border-gray-200';
  };

  const isOverdue = (dueAt: Date | null) =>
    dueAt && dueAt < new Date() ? true : false;

  const mapStatus = (
    status: string,
  ): 'pending' | 'in_progress' | 'submitted' | 'approved' | 'rejected' | 'paused' => {
    const map: Record<string, any> = {
      DRAFT: 'pending',
      ASSIGNED: 'pending',
      IN_PROGRESS: 'in_progress',
      IN_REVIEW: 'submitted',
      CHANGES_REQUESTED: 'rejected',
      APPROVED: 'approved',
      LOCKED: 'paused',
      CANCELLED: 'paused',
    };
    return map[status] || 'pending';
  };

  const mapPriority = (
    priority: string,
  ): 'low' | 'medium' | 'high' | 'urgent' => {
    const map: Record<string, any> = {
      LOW: 'low',
      NORMAL: 'medium',
      HIGH: 'high',
      URGENT: 'urgent',
    };
    return map[priority] || 'medium';
  };

  const TaskRow = ({
    task,
    isReview = false,
  }: {
    task: (typeof tasks)[0];
    isReview?: boolean;
  }) => (
    <div
      key={task.id}
      onClick={() => setSelectedTask(task)}
      className={`p-4 border-l-4 rounded cursor-pointer transition ${getStatusColor(task.status)} hover:shadow-md`}
      style={{
        borderLeftColor: isOverdue(task.dueAt)
          ? '#ef4444'
          : task.priority === 'URGENT'
            ? '#f97316'
            : '#ccc',
      }}
    >
      <div className="space-y-2">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-medium text-sm flex-1 line-clamp-2">
            {task.title}
          </h3>
          {isOverdue(task.dueAt) && (
            <FaCircleExclamation className="h-4 w-4 text-red-500 flex-shrink-0" />
          )}
        </div>

        <p className="text-xs text-gray-600 line-clamp-1">
          {task.description}
        </p>

        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <TaskStatusBadge
              status={mapStatus(task.status)}
              priority={mapPriority(task.priority)}
              size="sm"
            />
          </div>

          <div className="flex items-center gap-3 text-xs text-gray-600">
            {task.client && (
              <span className="bg-gray-200 bg-opacity-50 px-2 py-1 rounded">
                {task.client.company}
              </span>
            )}

            {task.dueAt && (
              <div className="flex items-center gap-1">
                <FaClock className="h-3 w-3" />
                <span
                  className={
                    isOverdue(task.dueAt) ? 'text-red-600 font-medium' : ''
                  }
                >
                  {formatDate(task.dueAt)}
                </span>
              </div>
            )}

            {task.comments && task.comments.length > 0 && (
              <span className="bg-blue-100 text-blue-700 px-2 py-1 rounded">
                {task.comments.length} comments
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <div className="space-y-6">
        {/* Filter Controls */}
        <div className="flex flex-wrap gap-2">
          {(['all', 'pending', 'in_progress', 'submitted', 'approved', 'rejected'] as TaskFilter[]).map(
            (f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
                  filter === f
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                }`}
              >
                {f === 'all' ? 'All Tasks' : f.replace('_', ' ').toUpperCase()}
              </button>
            ),
          )}
        </div>

        {/* Assigned Tasks Section */}
        <div className="space-y-3">
          <button
            onClick={() =>
              setExpandedGroups((prev) => ({
                ...prev,
                assigned: !prev.assigned,
              }))
            }
            className="w-full flex items-center justify-between p-3 bg-gradient-to-r from-blue-50 to-blue-100 rounded-lg border border-blue-200 hover:shadow-md transition"
          >
            <h2 className="font-semibold text-blue-900">
              Assigned Tasks ({filteredAssignedTasks.length})
            </h2>
            <FaChevronDown
              className={`h-5 w-5 transition ${expandedGroups.assigned ? 'rotate-180' : ''}`}
            />
          </button>

          {expandedGroups.assigned && (
            <div className="space-y-3 pl-2">
              {filteredAssignedTasks.length > 0 ? (
                filteredAssignedTasks.map((task) => (
                  <TaskRow key={task.id} task={task} isReview={false} />
                ))
              ) : (
                <div className="p-4 text-center text-gray-500">
                  No assigned tasks
                </div>
              )}
            </div>
          )}
        </div>

        {/* Review Tasks Section */}
        {filteredReviewTasks.length > 0 && (
          <div className="space-y-3">
            <button
              onClick={() =>
                setExpandedGroups((prev) => ({
                  ...prev,
                  review: !prev.review,
                }))
              }
              className="w-full flex items-center justify-between p-3 bg-gradient-to-r from-purple-50 to-purple-100 rounded-lg border border-purple-200 hover:shadow-md transition"
            >
              <h2 className="font-semibold text-purple-900">
                Tasks for Review ({filteredReviewTasks.length})
              </h2>
              <FaChevronDown
                className={`h-5 w-5 transition ${expandedGroups.review ? 'rotate-180' : ''}`}
              />
            </button>

            {expandedGroups.review && (
              <div className="space-y-3 pl-2">
                {filteredReviewTasks.map((task) => (
                  <TaskRow key={task.id} task={task} isReview={true} />
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Task Detail Modal */}
      {selectedTask && (
        <TaskDetailModal
          task={selectedTask}
          isOpen={!!selectedTask}
          onClose={() => setSelectedTask(null)}
          currentUser={currentUser}
          onStatusChange={
            onTaskStatusChange
              ? (status) => onTaskStatusChange(selectedTask.id, status)
              : undefined
          }
          onCommentAdd={
            onAddComment
              ? (comment) => onAddComment(selectedTask.id, comment)
              : undefined
          }
          onSubmissionAdd={
            onAddSubmission
              ? (data) => onAddSubmission(selectedTask.id, data)
              : undefined
          }
        />
      )}
    </>
  );
}
