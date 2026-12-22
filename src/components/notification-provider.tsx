'use client';

import { useEffect } from 'react';
import { useNotifications } from '@/hooks/use-notifications';

export function NotificationProvider() {
  const { requestPermission } = useNotifications();

  useEffect(() => {
    // Request notification permission on first load
    requestPermission().catch(() => {
      // Silently handle if user denies
    });
  }, [requestPermission]);

  return null;
}
