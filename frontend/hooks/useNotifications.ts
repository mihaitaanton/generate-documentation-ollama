import { useState, useEffect, useCallback } from 'react';
import {
  notificationApi,
  Notification,
  NotificationFilters,
  NotificationData,
} from '@/lib/api';
import { useSocket } from '@/hooks/useSocket';
import { useToast } from '@/hooks/use-toast';

interface UseNotificationsReturn {
  notifications: Notification[];
  unreadCount: number;
  total: number;
  loading: boolean;
  error: string | null;

  // Actions
  fetchNotifications: (filters?: NotificationFilters) => Promise<void>;
  markAsRead: (notificationIds: string[]) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  deleteNotifications: (notificationIds: string[]) => Promise<void>;
  refreshUnreadCount: () => Promise<void>;

  // Pagination
  loadMore: () => Promise<void>;
  hasMore: boolean;
}

export function useNotifications(
  initialFilters?: NotificationFilters
): UseNotificationsReturn {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [currentFilters, setCurrentFilters] = useState<NotificationFilters>(
    initialFilters || {}
  );
  const [socketAuthenticated, setSocketAuthenticated] = useState(false);

  const { toast } = useToast();
  const { socket, connected } = useSocket();

  // Handle socket authentication status
  useEffect(() => {
    if (!socket || !connected) {
      setSocketAuthenticated(false);
      return;
    }

    const handleAuthenticated = (data: {
      success: boolean;
      error?: string;
    }) => {
      console.log('🔔 Socket authentication result:', data);
      setSocketAuthenticated(data.success);
    };

    socket.on('authenticated', handleAuthenticated);

    return () => {
      socket.off('authenticated', handleAuthenticated);
    };
  }, [socket, connected]);

  // Handle real-time notification updates
  useEffect(() => {
    if (!socket || !connected || !socketAuthenticated) return;

    console.log('🔔 Setting up notification listeners');

    const handleNewNotification = (data: {
      type: string;
      notification?: Notification;
      unreadCount?: number;
    }) => {
      console.log('🔔 Received notification event:', data);

      if (data.type === 'new-notification' && data.notification) {
        // Add new notification to the top of the list
        setNotifications((prev) => [data.notification!, ...prev]);
        setUnreadCount((prev) => prev + 1);
        setTotal((prev) => prev + 1);

        // Show toast notification
        toast({
          title: data.notification.title,
          description: data.notification.message,
          duration: 5000,
        });
      } else if (
        data.type === 'unread-count-updated' &&
        typeof data.unreadCount === 'number'
      ) {
        setUnreadCount(data.unreadCount);
      }
    };

    socket.on('notification', handleNewNotification);

    return () => {
      console.log('🔔 Cleaning up notification listeners');
      socket.off('notification', handleNewNotification);
    };
  }, [socket, connected, socketAuthenticated, toast]);

  const fetchNotifications = useCallback(
    async (filters?: NotificationFilters) => {
      try {
        setLoading(true);
        setError(null);

        const mergedFilters = { ...currentFilters, ...filters };
        const response = await notificationApi.getAll(mergedFilters);

        if (response.data.success) {
          const data: NotificationData = response.data.data;

          if (mergedFilters.offset && mergedFilters.offset > 0) {
            // Append to existing notifications (pagination)
            setNotifications((prev) => [...prev, ...data.notifications]);
          } else {
            // Replace notifications (fresh fetch)
            setNotifications(data.notifications);
          }

          setUnreadCount(data.unreadCount);
          setTotal(data.total);
          setHasMore(data.notifications.length === (mergedFilters.limit || 50));
          setCurrentFilters(mergedFilters);
        }
      } catch (err: any) {
        setError(
          err.response?.data?.error ||
            err.message ||
            'Failed to fetch notifications'
        );
        console.error('Error fetching notifications:', err);
      } finally {
        setLoading(false);
      }
    },
    [currentFilters]
  );

  const loadMore = useCallback(async () => {
    if (loading || !hasMore) return;

    const nextOffset = notifications.length;
    await fetchNotifications({ ...currentFilters, offset: nextOffset });
  }, [
    loading,
    hasMore,
    notifications.length,
    currentFilters,
    fetchNotifications,
  ]);

  const markAsRead = useCallback(
    async (notificationIds: string[]) => {
      try {
        await notificationApi.markAsRead(notificationIds);

        // Update local state
        setNotifications((prev) =>
          prev.map((notification) =>
            notificationIds.includes(notification.id)
              ? { ...notification, isRead: true }
              : notification
          )
        );

        // Update unread count
        const unreadNotifications = notificationIds.filter((id) => {
          const notification = notifications.find((n) => n.id === id);
          return notification && !notification.isRead;
        });
        setUnreadCount((prev) => prev - unreadNotifications.length);
      } catch (err: any) {
        setError(
          err.response?.data?.error ||
            err.message ||
            'Failed to mark notifications as read'
        );
        console.error('Error marking notifications as read:', err);
      }
    },
    [notifications]
  );

  const markAllAsRead = useCallback(async () => {
    try {
      await notificationApi.markAllAsRead();

      // Update local state
      setNotifications((prev) =>
        prev.map((notification) => ({ ...notification, isRead: true }))
      );
      setUnreadCount(0);
    } catch (err: any) {
      setError(
        err.response?.data?.error ||
          err.message ||
          'Failed to mark all notifications as read'
      );
      console.error('Error marking all notifications as read:', err);
    }
  }, []);

  const deleteNotifications = useCallback(
    async (notificationIds: string[]) => {
      try {
        await notificationApi.delete(notificationIds);

        // Update local state
        const deletedUnreadCount = notificationIds.filter((id) => {
          const notification = notifications.find((n) => n.id === id);
          return notification && !notification.isRead;
        }).length;

        setNotifications((prev) =>
          prev.filter((n) => !notificationIds.includes(n.id))
        );
        setUnreadCount((prev) => prev - deletedUnreadCount);
        setTotal((prev) => prev - notificationIds.length);
      } catch (err: any) {
        setError(
          err.response?.data?.error ||
            err.message ||
            'Failed to delete notifications'
        );
        console.error('Error deleting notifications:', err);
      }
    },
    [notifications]
  );

  const refreshUnreadCount = useCallback(async () => {
    try {
      const response = await notificationApi.getUnreadCount();
      if (response.data.success) {
        setUnreadCount(response.data.data.unreadCount);
      }
    } catch (err: any) {
      console.error('Error refreshing unread count:', err);
    }
  }, []);

  // Initial fetch - wait for socket authentication or proceed without socket after delay
  useEffect(() => {
    let timeoutId: NodeJS.Timeout;

    const doInitialFetch = () => {
      fetchNotifications();
    };

    if (socketAuthenticated || !connected) {
      // If socket is authenticated or not connected, fetch immediately
      doInitialFetch();
    } else if (connected) {
      // If connected but not authenticated yet, wait a bit for auth
      timeoutId = setTimeout(doInitialFetch, 1500);
    } else {
      // No socket connection, fetch immediately
      doInitialFetch();
    }

    return () => {
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
    };
  }, [socketAuthenticated, connected, fetchNotifications]);

  // Refresh unread count periodically only if socket is not authenticated
  useEffect(() => {
    if (socketAuthenticated) {
      // Real-time updates are working, no need for polling
      return;
    }

    const interval = setInterval(refreshUnreadCount, 30000); // Every 30 seconds
    return () => clearInterval(interval);
  }, [refreshUnreadCount, socketAuthenticated]);

  return {
    notifications,
    unreadCount,
    total,
    loading,
    error,
    fetchNotifications,
    markAsRead,
    markAllAsRead,
    deleteNotifications,
    refreshUnreadCount,
    loadMore,
    hasMore,
  };
}
