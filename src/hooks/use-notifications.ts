'use client';

import { useEffect, useRef, useCallback } from 'react';
// import { useQueryClient } from '@tanstack/react-query';

interface NotificationData {
  id: string;
  type: string;
  title: string;
  link: string;
  createdAt: string;
}

const NOTIFICATION_SOUND_DATA = 'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAAB9AAACABAAZGF0YQIAAAAAAA==';

export function useNotifications() {
  // const queryClient = useQueryClient();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const notificationQueueRef = useRef<Map<string, boolean>>(new Map());

  // Initialize audio element
  useEffect(() => {
    if (typeof window === 'undefined') return;

    if (!audioRef.current) {
      const audio = new Audio();
      audio.src = NOTIFICATION_SOUND_DATA;
      audioRef.current = audio;
    }
  }, []);

  // Play notification sound
  const playSound = useCallback(async () => {
    try {
      if (audioRef.current) {
        audioRef.current.currentTime = 0;
        await audioRef.current.play().catch(() => {
          // Silently fail if audio play is blocked by browser
        });
      }
    } catch (error) {
      console.debug('Could not play notification sound:', error);
    }
  }, []);

  // Show browser notification
  const showBrowserNotification = useCallback(
    (title: string, options?: NotificationOptions) => {
      if (typeof window === 'undefined') return;

      // Check if Notifications API is available and permission is granted
      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification(title, {
          icon: '/icon.png',
          ...options,
        });
      }
    },
    [],
  );

  // Show in-app toast notification (using existing toast system)
  const showToastNotification = useCallback((title: string) => {
    // This will be handled by integrating with existing toast/sonner system
    // For now, we'll use console but this should integrate with your UI
    console.log('Notification:', title);
  }, []);

  // Request notification permission
  const requestPermission = useCallback(async () => {
    if (typeof window === 'undefined') return;

    if ('Notification' in window && Notification.permission === 'default') {
      const permission = await Notification.requestPermission();
      return permission === 'granted';
    }
    return Notification.permission === 'granted';
  }, []);

  // Handle new notification
  const handleNotification = useCallback(
    (notification: NotificationData) => {
      const key = notification.id;

      // Prevent duplicate notifications
      if (notificationQueueRef.current.has(key)) {
        return;
      }
      notificationQueueRef.current.set(key, true);

      // Clean up after 1 minute
      setTimeout(() => {
        notificationQueueRef.current.delete(key);
      }, 60000);

      // Show all three types of notifications
      playSound();
      showBrowserNotification(notification.title, {
        body: new Date(notification.createdAt).toLocaleTimeString(),
        tag: `task-${notification.type}`,
      });
      showToastNotification(notification.title);

      // Invalidate queries to refresh task lists
      // queryClient.invalidateQueries({ queryKey: ['tasks'] });
      // queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
    [playSound, showBrowserNotification, showToastNotification],
  );

  // Set up SSE listener for real-time notifications
  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Request notification permission on mount
    requestPermission().catch(() => {
      // Silently handle permission request failure
    });

    // Set up EventSource for real-time updates
    let eventSource: EventSource | null = null;

    try {
      eventSource = new EventSource('/api/notifications/stream');

      eventSource.addEventListener('notification', (event) => {
        try {
          const data = JSON.parse(event.data) as NotificationData;
          handleNotification(data);
        } catch (error) {
          console.debug('Error parsing notification:', error);
        }
      });

      eventSource.addEventListener('error', () => {
        eventSource?.close();
        // Attempt to reconnect after 5 seconds
        setTimeout(() => {
          if (eventSource?.readyState === EventSource.CLOSED) {
            // Trigger a soft reconnect
          }
        }, 5000);
      });
    } catch (error) {
      console.debug('Could not establish notification stream:', error);
    }

    return () => {
      eventSource?.close();
    };
  }, [requestPermission, handleNotification]);

  return {
    playSound,
    showBrowserNotification,
    showToastNotification,
    requestPermission,
    handleNotification,
  };
}
