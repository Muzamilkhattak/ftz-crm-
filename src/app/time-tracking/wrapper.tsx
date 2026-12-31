'use client';

import { useTransition } from 'react';
import { TimeTracker } from '@/components/time-tracking/time-tracker';
import { TimeLogTable } from '@/components/time-tracking/time-log-table';
import {
  startTimeEntry,
  stopTimeEntry,
  deleteTimeEntry,
} from './actions';

type DecimalLike = number | { toNumber(): number } | null | undefined;

type RawTimeEntry = {
  id: string;
  description?: string | null;
  startedAt: Date;
  endedAt?: Date | null;
  duration?: number | null;
  billable: boolean;
  hourlyRate?: DecimalLike;
  task?: { id: string; title: string } | null;
  project?: { id: string; name: string } | null;
  client?: { id: string; company: string } | null;
};

interface TimeTrackingWrapperProps {
  activeEntry: {
    id: string;
    startedAt: Date;
    description?: string | null;
  } | null;
  entries: RawTimeEntry[];
  currentUserId: string;
}

function toNumericRate(value: DecimalLike): number | undefined {
  if (value === null || value === undefined) return undefined;
  return typeof value === 'number' ? value : value.toNumber();
}

export function TimeTrackingWrapper({
  activeEntry,
  entries,
}: TimeTrackingWrapperProps) {
  const [, startTransition] = useTransition();

  const normalizedActive = activeEntry
    ? {
        id: activeEntry.id,
        startedAt: activeEntry.startedAt,
        description: activeEntry.description ?? undefined,
      }
    : null;

  const normalizedEntries = entries.map((e) => ({
    id: e.id,
    description: e.description ?? undefined,
    startedAt: e.startedAt,
    endedAt: e.endedAt ?? undefined,
    duration: e.duration ?? undefined,
    billable: e.billable,
    hourlyRate: toNumericRate(e.hourlyRate),
    task: e.task ?? undefined,
    project: e.project ?? undefined,
    client: e.client ?? undefined,
  }));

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

  const handleEdit = async () => {
    // Edit modal placeholder
  };

  return (
    <div className="space-y-6">
      <TimeTracker
        onStart={handleStart}
        onStop={handleStop}
        activeEntry={normalizedActive}
      />

      <TimeLogTable
        entries={normalizedEntries}
        onEdit={handleEdit}
        onDelete={handleDelete}
      />
    </div>
  );
}
