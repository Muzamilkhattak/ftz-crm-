'use client';

import { useState } from 'react';
import {
  FaArrowUpRightFromSquare,
  FaClock,
  FaCommentDots,
  FaFileLines,
  FaXmark,
} from 'react-icons/fa6';
import { Button } from '@/components/ui/button';
import { TaskStatusBadge } from '@/components/task-status-badge';
import { TaskSubmissionModal } from './task-submission-modal';
import type { Task, User, TaskComment, TaskSubmission } from '@/generated/prisma/client';
import { formatDistanceToNow, formatDate } from '@/lib/utils';

interface TaskDetailModalProps {
  task: any;
  isOpen: boolean;
  onClose: () => void;
  currentUser: any;
  onStatusChange?: (status: string) => void;
  onCommentAdd?: (comment: string) => void;
  onSubmissionAdd?: (data: { description: string; links: string[] }) => void;
}

export function TaskDetailModal({
  task,
  isOpen,
  onClose,
  currentUser,
  onStatusChange,
  onCommentAdd,
  onSubmissionAdd,
}: TaskDetailModalProps) {
  const [comment, setComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSubmissionModal, setShowSubmissionModal] = useState(false);

  if (!isOpen) return null;

  const isAssignee = task.assigneeId === currentUser.id;
  const isReviewer = task.reviewerId === currentUser.id;
  const isCeoOrManager = currentUser.role === 'ceo' || currentUser.role === 'manager';
  const canSubmit =
    isAssignee && ['ASSIGNED', 'IN_PROGRESS', 'CHANGES_REQUESTED'].includes(task.status);
  const canReview = isReviewer && task.status === 'IN_REVIEW';
  const canChangeStatus = isCeoOrManager;

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!comment.trim() || isSubmitting) return;

    setIsSubmitting(true);
    try {
      await onCommentAdd?.(comment);
      setComment('');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmissionSubmit = async (data: { description: string; links: string[] }) => {
    await onSubmissionAdd?.(data);
    await onStatusChange?.('IN_REVIEW');
    setShowSubmissionModal(false);
  };

  const getStatusColor = (status: string) => {
    const statusMap: Record<string, string> = {
      DRAFT: 'bg-slate-100 text-slate-700',
      ASSIGNED: 'bg-blue-100 text-blue-700',
      IN_PROGRESS: 'bg-cyan-100 text-cyan-700',
      IN_REVIEW: 'bg-purple-100 text-purple-700',
      CHANGES_REQUESTED: 'bg-orange-100 text-orange-700',
      APPROVED: 'bg-green-100 text-green-700',
      LOCKED: 'bg-red-100 text-red-700',
      CANCELLED: 'bg-gray-100 text-gray-700',
    };
    return statusMap[status] || 'bg-gray-100 text-gray-700';
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black bg-opacity-50 p-4">
      <div className="w-full md:max-w-2xl max-h-[90vh] bg-white rounded-lg shadow-lg flex flex-col">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-gray-200 p-6">
          <div className="flex-1">
            <h2 className="text-xl font-semibold text-gray-900 mb-2">
              {task.title}
            </h2>
            <div className="flex flex-wrap gap-3 items-center">
              {canChangeStatus ? (
                <select
                  value={task.status}
                  onChange={(e) => {
                    if (confirm('Are you sure you want to change the task status?')) {
                      onStatusChange?.(e.target.value);
                    }
                  }}
                  className="inline-block px-3 py-1 rounded-full text-sm font-medium border-2 border-blue-500 bg-white cursor-pointer hover:bg-blue-50 transition"
                >
                  <option value="DRAFT">DRAFT</option>
                  <option value="ASSIGNED">ASSIGNED</option>
                  <option value="IN_PROGRESS">IN_PROGRESS</option>
                  <option value="IN_REVIEW">IN_REVIEW</option>
                  <option value="CHANGES_REQUESTED">CHANGES_REQUESTED</option>
                  <option value="APPROVED">APPROVED</option>
                  <option value="LOCKED">LOCKED</option>
                  <option value="CANCELLED">CANCELLED</option>
                </select>
              ) : (
                <span className={`inline-block px-3 py-1 rounded-full text-sm font-medium ${getStatusColor(task.status)}`}>
                  {task.status}
                </span>
              )}
              {task.priority && (
                <TaskStatusBadge
                  status={mapTaskStatus(task.status)}
                  priority={mapPriority(task.priority)}
                  size="sm"
                />
              )}
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700 transition"
          >
            <FaXmark className="h-5 w-5" />
          </button>
        </div>

        {/* Body - Scrollable */}
        <div className="flex-1 overflow-y-auto">
          {/* Task Details */}
          <div className="p-6 border-b border-gray-200">
            <div className="grid grid-cols-2 gap-4 mb-6">
              <div>
                <label className="block text-sm font-medium text-gray-600 mb-1">
                  Assigned To
                </label>
                <p className="text-gray-900">
                  {task.assignee?.name || 'Unassigned'}
                </p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-600 mb-1">
                  Reviewer
                </label>
                <p className="text-gray-900">
                  {task.reviewer?.name || 'No reviewer'}
                </p>
              </div>
              {task.dueAt && (
                <div>
                  <label className="block text-sm font-medium text-gray-600 mb-1">
                    Due Date
                  </label>
                  <div className="flex items-center gap-2">
                    <FaClock className="h-4 w-4 text-gray-500" />
                    <p className="text-gray-900">
                      {formatDate(task.dueAt)}
                    </p>
                    {task.dueAt < new Date() && task.status !== 'APPROVED' && (
                      <span className="text-xs bg-red-100 text-red-700 px-2 py-1 rounded">
                        Overdue
                      </span>
                    )}
                  </div>
                </div>
              )}
              {task.client && (
                <div>
                  <label className="block text-sm font-medium text-gray-600 mb-1">
                    Client
                  </label>
                  <p className="text-gray-900">{task.client.company}</p>
                </div>
              )}
            </div>

            {task.description && (
              <div>
                <label className="block text-sm font-medium text-gray-600 mb-2">
                  Description
                </label>
                <p className="text-gray-700 leading-relaxed whitespace-pre-wrap">
                  {task.description}
                </p>
              </div>
            )}

            {/* Attached Reference Files, Screenshots & Media */}
            {task.documents && task.documents.length > 0 && (
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mt-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-blue-900">
                    Attached Files &amp; Media ({task.documents.length})
                  </h4>
                </div>
                <ul className="space-y-2">
                  {task.documents.map((doc: any) => {
                    const mime = doc.versions?.[0]?.mimeType || '';
                    const isImage =
                      mime.startsWith('image/') ||
                      /\.(png|jpe?g|webp|svg|gif)$/i.test(doc.name || '');
                    const isVideo =
                      mime.startsWith('video/') ||
                      /\.(mp4|webm|mov)$/i.test(doc.name || '');
                    return (
                      <li
                        key={doc.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-blue-100 bg-white p-2.5"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {doc.externalUrl && isImage && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={doc.externalUrl}
                              alt={doc.name}
                              className="h-14 w-14 shrink-0 rounded border border-gray-200 bg-gray-50 object-contain p-0.5"
                            />
                          )}
                          {doc.externalUrl && isVideo && (
                            <video
                              src={doc.externalUrl}
                              controls
                              className="h-20 w-32 shrink-0 rounded border border-gray-200 bg-black object-contain"
                            />
                          )}
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-gray-900">
                              {doc.name}
                            </p>
                            <p className="text-xs text-gray-500">
                              /{doc.folder}
                              {doc.versions?.[0]?.uploadedBy?.name
                                ? ` · ${doc.versions[0].uploadedBy.name}`
                                : ''}
                            </p>
                          </div>
                        </div>
                        {doc.externalUrl && (
                          <a
                            href={doc.externalUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                          >
                            <FaArrowUpRightFromSquare className="h-3 w-3" />
                            Open
                          </a>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            {/* Submission Details */}
            {task.submission && (
              <div className="bg-green-50 border border-green-200 rounded-lg p-4 mt-4">
                <div className="flex items-start gap-3">
                  <FaFileLines className="h-5 w-5 text-green-600 mt-0.5" />
                  <div className="flex-1">
                    <h4 className="text-sm font-semibold text-green-900 mb-2">
                      Work Submission
                    </h4>
                    <p className="text-sm text-gray-700 whitespace-pre-wrap mb-3">
                      {task.submission.description}
                    </p>
                    {task.submission.links && task.submission.links.length > 0 && (
                      <div>
                        <p className="text-xs font-medium text-gray-600 mb-2">
                          Attached Links:
                        </p>
                        <div className="space-y-1">
                          {task.submission.links.map((link: string, index: number) => (
                            <a
                              key={index}
                              href={link}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-2 text-sm text-blue-600 hover:text-blue-700 hover:underline"
                            >
                              <FaArrowUpRightFromSquare className="h-3 w-3" />
                              {link}
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Comments Section */}
          <div className="p-6 border-b border-gray-200">
            <div className="flex items-center gap-2 mb-4">
              <FaCommentDots className="h-5 w-5 text-gray-600" />
              <h3 className="font-semibold text-gray-900">
                Comments ({task.comments?.length || 0})
              </h3>
            </div>

            <div className="space-y-3 mb-4 max-h-48 overflow-y-auto">
              {task.comments && task.comments.length > 0 ? (
                task.comments.map((comment: any) => (
                  <div
                    key={comment.id}
                    className="bg-gray-50 rounded-lg p-3 border border-gray-200"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-medium text-sm text-gray-900">
                        {comment.author.name}
                      </span>
                      <span className="text-xs text-gray-500">
                        {formatDistanceToNow(comment.createdAt)}
                      </span>
                    </div>
                    <p className="text-sm text-gray-700">{comment.body}</p>
                  </div>
                ))
              ) : (
                <p className="text-sm text-gray-500 text-center py-4">
                  No comments yet
                </p>
              )}
            </div>

            {/* Comment Input */}
            <form onSubmit={handleCommentSubmit}>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Add a comment..."
                  className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  disabled={isSubmitting}
                />
                <Button
                  type="submit"
                  size="sm"
                  disabled={!comment.trim() || isSubmitting}
                >
                  Send
                </Button>
              </div>
            </form>
          </div>
        </div>

        {/* Footer - Action Buttons */}
        <div className="border-t border-gray-200 p-6 flex gap-3 justify-end">
          {canSubmit && (
            <Button
              onClick={() => setShowSubmissionModal(true)}
              className="bg-green-600 hover:bg-green-700"
            >
              Submit for Review
            </Button>
          )}
          {canReview && (
            <>
              <Button
                onClick={() => onStatusChange?.('CHANGES_REQUESTED')}
                variant="outline"
              >
                Request Changes
              </Button>
              <Button
                onClick={() => onStatusChange?.('APPROVED')}
                className="bg-green-600 hover:bg-green-700"
              >
                Approve
              </Button>
            </>
          )}
          <Button onClick={onClose} variant="outline">
            Close
          </Button>
        </div>
      </div>

      {/* Submission Modal */}
      <TaskSubmissionModal
        isOpen={showSubmissionModal}
        onClose={() => setShowSubmissionModal(false)}
        onSubmit={handleSubmissionSubmit}
        taskTitle={task.title}
        taskId={task.id}
      />
    </div>
  );
}

// Helper functions to map between DB and UI types
function mapTaskStatus(
  status: string,
): 'pending' | 'in_progress' | 'submitted' | 'approved' | 'rejected' | 'paused' {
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
}

function mapPriority(priority: string): 'low' | 'medium' | 'high' | 'urgent' {
  const map: Record<string, any> = {
    LOW: 'low',
    NORMAL: 'medium',
    HIGH: 'high',
    URGENT: 'urgent',
  };
  return map[priority] || 'medium';
}
