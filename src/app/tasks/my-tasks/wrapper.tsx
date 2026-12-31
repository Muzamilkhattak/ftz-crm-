'use client';

import { useRouter } from 'next/navigation';
import { MemberTaskList } from '@/components/tasks/member-task-list';
import type { Task, User, TaskSubmission } from '@/generated/prisma/client';
import { updateTaskStatus, addTaskComment, addTaskSubmission } from './actions';

interface MyTasksWrapperProps {
  tasks: any[];
  currentUser: any;
}

export function MyTasksWrapper({ tasks, currentUser }: MyTasksWrapperProps) {
  const router = useRouter();

  const handleStatusChange = async (taskId: string, status: string) => {
    try {
      await updateTaskStatus(taskId, status);
      window.dispatchEvent(new Event('crm:data-updated'));
      router.refresh();
    } catch (error) {
      console.error('Failed to update task status:', error);
      alert(error instanceof Error ? error.message : 'Failed to update task status');
    }
  };

  const handleAddComment = async (taskId: string, comment: string) => {
    try {
      await addTaskComment(taskId, comment);
      window.dispatchEvent(new Event('crm:data-updated'));
      router.refresh();
    } catch (error) {
      console.error('Failed to add comment:', error);
      alert(error instanceof Error ? error.message : 'Failed to add comment');
    }
  };

  const handleAddSubmission = async (
    taskId: string,
    data: { description: string; links: string[] }
  ) => {
    try {
      await addTaskSubmission(taskId, data);
      window.dispatchEvent(new Event('crm:data-updated'));
      router.refresh();
    } catch (error) {
      console.error('Failed to add submission:', error);
      alert(error instanceof Error ? error.message : 'Failed to add submission');
      throw error; // Re-throw to prevent modal from closing
    }
  };

  return (
    <MemberTaskList
      tasks={tasks}
      currentUser={currentUser}
      onTaskStatusChange={handleStatusChange}
      onAddComment={handleAddComment}
      onAddSubmission={handleAddSubmission}
    />
  );
}
