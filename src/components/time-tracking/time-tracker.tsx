'use client';

import { useState, useEffect, useRef } from 'react';
import { FaClock, FaPlay, FaStop } from 'react-icons/fa6';
import { Button } from '@/components/ui/button';

interface TimeTrackerProps {
  taskId?: string;
  projectId?: string;
  clientId?: string;
  onStart?: (data: { description?: string }) => Promise<void>;
  onStop?: (entryId: string) => Promise<void>;
  activeEntry?: {
    id: string;
    startedAt: Date;
    description?: string;
  } | null;
}

export function TimeTracker({
  taskId,
  projectId,
  clientId,
  onStart,
  onStop,
  activeEntry,
}: TimeTrackerProps) {
  const [isRunning, setIsRunning] = useState(!!activeEntry);
  const [elapsed, setElapsed] = useState(0);
  const [description, setDescription] = useState('');
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (activeEntry) {
      setIsRunning(true);
      setDescription(activeEntry.description || '');
      const startTime = new Date(activeEntry.startedAt).getTime();
      
      const updateElapsed = () => {
        const now = Date.now();
        setElapsed(Math.floor((now - startTime) / 1000));
      };

      updateElapsed();
      intervalRef.current = setInterval(updateElapsed, 1000);
    } else {
      setIsRunning(false);
      setElapsed(0);
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [activeEntry]);

  const formatTime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleStart = async () => {
    await onStart?.({ description: description.trim() || undefined });
  };

  const handleStop = async () => {
    if (activeEntry) {
      await onStop?.(activeEntry.id);
      setDescription('');
    }
  };

  return (
    <div className="rounded-lg border border-gray-200 bg-white p-4">
      <div className="flex items-center gap-3 mb-3">
        <FaClock className="h-5 w-5 text-gray-600" />
        <h3 className="font-semibold text-gray-900">Time Tracker</h3>
      </div>

      <div className="space-y-3">
        {!isRunning && (
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What are you working on?"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        )}

        <div className="flex items-center justify-between">
          <div className="text-2xl font-mono font-semibold text-gray-900 tabular-nums">
            {formatTime(elapsed)}
          </div>

          <div className="flex gap-2">
            {!isRunning ? (
              <Button
                onClick={handleStart}
                size="sm"
                className="bg-green-600 hover:bg-green-700"
              >
                <FaPlay className="h-4 w-4 mr-1" />
                Start
              </Button>
            ) : (
              <Button
                onClick={handleStop}
                size="sm"
                variant="destructive"
              >
                <FaStop className="h-4 w-4 mr-1" />
                Stop
              </Button>
            )}
          </div>
        </div>

        {isRunning && activeEntry?.description && (
          <p className="text-sm text-gray-600 italic">
            {activeEntry.description}
          </p>
        )}
      </div>
    </div>
  );
}
