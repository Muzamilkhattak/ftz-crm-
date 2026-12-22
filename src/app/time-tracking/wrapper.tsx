'use client';

import { useState, useTransition } from 'react';
import { TimeTracker } from '@/components/time-tracking/time-tracker';
import { TimeLogTable } from '@/components/time-tracking/time-log-table';
import {
  startTimeEntry,
  stopTimeEntry,
  deleteTimeEntry,
  updateTimeEntry,
} from './actions';

interface TimeTrackingWrapperProps {
  activeEntry: any;
  entries: any[];
  currentUserId: string;
}

export function TimeTrackingWrapper({
  activeEntry,
  entries,
  currentUserId,
}: TimeTrackingWrapperProps) {
  const [isPending, startTransition] = useTransition();

  const handleStart = async (data: { description?: string }) => {
    startTransition(async () => {
      await startTimeEntry(data);
    });
  };

  const handleStop = async (entryId: string) => {
    startTransition(async () => {
      await stopTimeEntry(entryId);
    });
  };

  const handleDelete = async (entryId: string) => {
    startTransition(async () => {
      await deleteTimeEntry(entryId);
    });
  };

  const handleEdit = async (entry: any) => {
    // TODO: Implement edit modal
    console.log('Edit entry:', entry);
  };

  return (
    <div className="space-y-6">
      {/* Timer */}
      <TimeTracker
        onStart={handleStart}
        onStop={handleStop}
        activeEntry={activeEntry}
      />

      {/* Time Log */}
      <TimeLogTable
        entries={entries}
        onEdit={handleEdit}
        onDelete={handleDelete}
      />
    </div>
  );
}
