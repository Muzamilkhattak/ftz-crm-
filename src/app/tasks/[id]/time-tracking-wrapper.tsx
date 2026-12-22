'use client';

import { useState, useTransition, useEffect } from 'react';
import { TimeTracker } from '@/components/time-tracking/time-tracker';
import { TimeLogTable } from '@/components/time-tracking/time-log-table';
import { startTimeEntry, stopTimeEntry, getActiveTimeEntry } from '@/app/time-tracking/actions';

interface TaskTimeTrackingWrapperProps {
  taskId: string;
  timeEntries: any[];
  userId: string;
}

export function TaskTimeTrackingWrapper({
  taskId,
  timeEntries,
  userId,
}: TaskTimeTrackingWrapperProps) {
  const [activeEntry, setActiveEntry] = useState<any>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    // Find active entry for this task
    const active = timeEntries.find(e => !e.endedAt);
    setActiveEntry(active || null);
  }, [timeEntries]);

  const handleStart = async (data: { description?: string }) => {
    startTransition(async () => {
      await startTimeEntry({
        taskId,
        description: data.description,
      });
      // Reload to get updated active entry
      const newActive = await getActiveTimeEntry();
      setActiveEntry(newActive);
    });
  };

  const handleStop = async (entryId: string) => {
    startTransition(async () => {
      await stopTimeEntry(entryId);
      setActiveEntry(null);
    });
  };

  const completedEntries = timeEntries.filter(e => e.endedAt);

  return (
    <div className="space-y-6 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-5">
      <h2 className="text-[16px] font-semibold">Time Tracking</h2>
      
      <TimeTracker
        taskId={taskId}
        onStart={handleStart}
        onStop={handleStop}
        activeEntry={activeEntry}
      />

      {completedEntries.length > 0 && (
        <div className="mt-6">
          <TimeLogTable
            entries={completedEntries}
            showActions={false}
          />
        </div>
      )}
    </div>
  );
}
