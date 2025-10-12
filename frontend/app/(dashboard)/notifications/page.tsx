'use client';

import React, { useState } from 'react';
import { Bell, Check, Trash2, Filter, MoreVertical } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useNotifications } from '@/hooks/useNotifications';
import { NotificationItem } from '@/components/notifications/NotificationItem';
import { NotificationType, NotificationFilters } from '@/lib/api';
import { useRouter } from 'next/navigation';
import useAppStore from '@/lib/store';

const notificationTypeLabels: Record<NotificationType, string> = {
  [NotificationType.DOCUMENT_GENERATION_STARTED]: 'Document Generation Started',
  [NotificationType.DOCUMENT_GENERATION_COMPLETED]:
    'Document Generation Completed',
  [NotificationType.DOCUMENT_GENERATION_FAILED]: 'Document Generation Failed',
  [NotificationType.REPOSITORY_UPLOADED]: 'Repository Uploaded',
  [NotificationType.REPOSITORY_SYNC_COMPLETED]: 'Repository Sync Completed',
  [NotificationType.REPOSITORY_SYNC_FAILED]: 'Repository Sync Failed',
  [NotificationType.EXPORT_COMPLETED]: 'Export Completed',
  [NotificationType.EXPORT_FAILED]: 'Export Failed',
  [NotificationType.PROFILE_UPDATED]: 'Profile Updated',
  [NotificationType.PASSWORD_CHANGED]: 'Password Changed',
  [NotificationType.EMAIL_UPDATED]: 'Email Updated',
  [NotificationType.CHAT_MESSAGE_RECEIVED]: 'Chat Message Received',
  [NotificationType.SYSTEM_MAINTENANCE]: 'System Maintenance',
  [NotificationType.ACCOUNT_SECURITY_ALERT]: 'Security Alert',
};

export default function NotificationsPage() {
  const { isAuthenticated } = useAppStore();
  const router = useRouter();

  React.useEffect(() => {
    if (!isAuthenticated) {
      router.push('/login');
      return;
    }
  }, [isAuthenticated, router]);

  const [selectedNotifications, setSelectedNotifications] = useState<string[]>(
    []
  );
  const [filters, setFilters] = useState<NotificationFilters>({ limit: 50 });

  const {
    notifications,
    unreadCount,
    total,
    loading,
    markAsRead,
    markAllAsRead,
    deleteNotifications,
    fetchNotifications,
    loadMore,
    hasMore,
  } = useNotifications(filters);

  const handleFilterChange = (key: keyof NotificationFilters, value: any) => {
    const newFilters = { ...filters, [key]: value, offset: 0 };
    setFilters(newFilters);
    fetchNotifications(newFilters);
  };

  const handleSelectAll = () => {
    if (selectedNotifications.length === notifications.length) {
      setSelectedNotifications([]);
    } else {
      setSelectedNotifications(notifications.map((n) => n.id));
    }
  };

  const handleSelectNotification = (id: string) => {
    setSelectedNotifications((prev) =>
      prev.includes(id) ? prev.filter((n) => n !== id) : [...prev, id]
    );
  };

  const handleBulkMarkAsRead = () => {
    if (selectedNotifications.length > 0) {
      markAsRead(selectedNotifications);
      setSelectedNotifications([]);
    }
  };

  const handleBulkDelete = () => {
    if (selectedNotifications.length > 0) {
      deleteNotifications(selectedNotifications);
      setSelectedNotifications([]);
    }
  };

  const handleNotificationAction = (notification: any) => {
    if (notification.actionUrl) {
      router.push(notification.actionUrl);
    }
  };

  if (!isAuthenticated) {
    return null;
  }

  return (
    <div className="container mx-auto py-8 px-4 md:px-6 lg:px-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Notifications</h1>
          <p className="text-muted-foreground mt-2">
            Manage your notifications and stay updated on important events.
          </p>
        </div>

        <div className="flex items-center space-x-2">
          {unreadCount > 0 && (
            <Button onClick={markAllAsRead} variant="outline" size="sm">
              <Check className="mr-2 h-4 w-4" />
              Mark all as read ({unreadCount})
            </Button>
          )}
        </div>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Bell className="h-5 w-5" />
              All Notifications
              {total > 0 && <Badge variant="secondary">{total}</Badge>}
            </CardTitle>

            <div className="flex items-center space-x-2">
              {/* Filter Controls */}
              <Select
                value={filters.isRead?.toString() || 'all'}
                onValueChange={(value) =>
                  handleFilterChange(
                    'isRead',
                    value === 'all' ? undefined : value === 'true'
                  )
                }
              >
                <SelectTrigger className="w-32">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All</SelectItem>
                  <SelectItem value="false">Unread</SelectItem>
                  <SelectItem value="true">Read</SelectItem>
                </SelectContent>
              </Select>

              <Select
                value={filters.type || 'all'}
                onValueChange={(value) =>
                  handleFilterChange(
                    'type',
                    value === 'all' ? undefined : value
                  )
                }
              >
                <SelectTrigger className="w-48">
                  <SelectValue placeholder="Type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  {Object.entries(notificationTypeLabels).map(
                    ([key, label]) => (
                      <SelectItem key={key} value={key}>
                        {label}
                      </SelectItem>
                    )
                  )}
                </SelectContent>
              </Select>

              {/* Bulk Actions */}
              {selectedNotifications.length > 0 && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="sm">
                      <MoreVertical className="h-4 w-4" />
                      {selectedNotifications.length} selected
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={handleBulkMarkAsRead}>
                      <Check className="mr-2 h-4 w-4" />
                      Mark as read
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={handleBulkDelete}
                      className="text-red-600"
                    >
                      <Trash2 className="mr-2 h-4 w-4" />
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {loading && notifications.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">
              Loading notifications...
            </div>
          ) : notifications.length === 0 ? (
            <div className="p-8 text-center">
              <Bell className="mx-auto h-12 w-12 text-muted-foreground/50" />
              <p className="mt-4 text-lg font-medium">No notifications found</p>
              <p className="text-muted-foreground mt-2">
                {filters.isRead === false
                  ? "You're all caught up! No unread notifications."
                  : "We'll notify you when something important happens."}
              </p>
            </div>
          ) : (
            <>
              {/* Select All Header */}
              <div className="border-b px-6 py-3 bg-muted/30">
                <div className="flex items-center space-x-2">
                  <Checkbox
                    checked={
                      selectedNotifications.length === notifications.length
                    }
                    onCheckedChange={handleSelectAll}
                  />
                  <span className="text-sm text-muted-foreground">
                    {selectedNotifications.length > 0
                      ? `${selectedNotifications.length} of ${notifications.length} selected`
                      : 'Select all'}
                  </span>
                </div>
              </div>

              <ScrollArea className="max-h-[600px]">
                {notifications.map((notification) => (
                  <div
                    key={notification.id}
                    className="border-b last:border-b-0"
                  >
                    <div className="flex items-start space-x-4 p-4">
                      <Checkbox
                        checked={selectedNotifications.includes(
                          notification.id
                        )}
                        onCheckedChange={() =>
                          handleSelectNotification(notification.id)
                        }
                        className="mt-1"
                      />
                      <div className="flex-1">
                        <NotificationItem
                          notification={notification}
                          onMarkAsRead={(id) => markAsRead([id])}
                          onDelete={(id) => deleteNotifications([id])}
                          onAction={handleNotificationAction}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </ScrollArea>

              {hasMore && (
                <div className="p-4 border-t text-center">
                  <Button
                    variant="outline"
                    onClick={loadMore}
                    disabled={loading}
                  >
                    {loading ? 'Loading...' : 'Load more notifications'}
                  </Button>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
