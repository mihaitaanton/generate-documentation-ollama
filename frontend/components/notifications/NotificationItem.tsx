import React from 'react';
import {
  Bell,
  FileText,
  Upload,
  Download,
  User,
  AlertTriangle,
  Check,
  X,
  GitBranch,
  Shield,
  Settings,
  MessageSquare,
} from 'lucide-react';
import { cn, formatDistanceToNow } from '@/lib/utils';
import { Notification, NotificationType } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

interface NotificationItemProps {
  notification: Notification;
  onMarkAsRead?: (id: string) => void;
  onDelete?: (id: string) => void;
  onAction?: (notification: Notification) => void;
  compact?: boolean;
}

const getNotificationIcon = (type: NotificationType) => {
  switch (type) {
    case NotificationType.DOCUMENT_GENERATION_STARTED:
      return <FileText className="h-4 w-4 text-blue-600" />;
    case NotificationType.DOCUMENT_GENERATION_COMPLETED:
      return <Check className="h-4 w-4 text-green-600" />;
    case NotificationType.DOCUMENT_GENERATION_FAILED:
      return <X className="h-4 w-4 text-red-600" />;
    case NotificationType.REPOSITORY_UPLOADED:
      return <Upload className="h-4 w-4 text-green-600" />;
    case NotificationType.REPOSITORY_SYNC_COMPLETED:
      return <GitBranch className="h-4 w-4 text-green-600" />;
    case NotificationType.REPOSITORY_SYNC_FAILED:
      return <AlertTriangle className="h-4 w-4 text-red-600" />;
    case NotificationType.EXPORT_COMPLETED:
      return <Download className="h-4 w-4 text-green-600" />;
    case NotificationType.EXPORT_FAILED:
      return <AlertTriangle className="h-4 w-4 text-red-600" />;
    case NotificationType.PROFILE_UPDATED:
      return <User className="h-4 w-4 text-blue-600" />;
    case NotificationType.PASSWORD_CHANGED:
      return <Shield className="h-4 w-4 text-green-600" />;
    case NotificationType.EMAIL_UPDATED:
      return <Settings className="h-4 w-4 text-blue-600" />;
    case NotificationType.CHAT_MESSAGE_RECEIVED:
      return <MessageSquare className="h-4 w-4 text-blue-600" />;
    case NotificationType.SYSTEM_MAINTENANCE:
      return <Settings className="h-4 w-4 text-orange-600" />;
    case NotificationType.ACCOUNT_SECURITY_ALERT:
      return <Shield className="h-4 w-4 text-red-600" />;
    default:
      return <Bell className="h-4 w-4 text-gray-600" />;
  }
};

const getNotificationColor = (type: NotificationType) => {
  switch (type) {
    case NotificationType.DOCUMENT_GENERATION_COMPLETED:
    case NotificationType.REPOSITORY_UPLOADED:
    case NotificationType.REPOSITORY_SYNC_COMPLETED:
    case NotificationType.EXPORT_COMPLETED:
    case NotificationType.PASSWORD_CHANGED:
      return 'border-l-green-500 bg-green-50 dark:bg-green-950/20';
    case NotificationType.DOCUMENT_GENERATION_FAILED:
    case NotificationType.REPOSITORY_SYNC_FAILED:
    case NotificationType.EXPORT_FAILED:
    case NotificationType.ACCOUNT_SECURITY_ALERT:
      return 'border-l-red-500 bg-red-50 dark:bg-red-950/20';
    case NotificationType.SYSTEM_MAINTENANCE:
      return 'border-l-orange-500 bg-orange-50 dark:bg-orange-950/20';
    default:
      return 'border-l-blue-500 bg-blue-50 dark:bg-blue-950/20';
  }
};

export function NotificationItem({
  notification,
  onMarkAsRead,
  onDelete,
  onAction,
  compact = false,
}: NotificationItemProps) {
  const handleClick = () => {
    if (!notification.isRead && onMarkAsRead) {
      onMarkAsRead(notification.id);
    }
    if (onAction) {
      onAction(notification);
    }
  };

  const timeAgo = formatDistanceToNow(new Date(notification.createdAt), {
    addSuffix: true,
  });

  return (
    <div
      className={cn(
        'border-l-4 p-3 transition-all duration-200 hover:shadow-sm',
        getNotificationColor(notification.type),
        !notification.isRead && 'shadow-sm',
        notification.isRead && 'opacity-75',
        compact && 'p-2'
      )}
    >
      <div className="flex items-start justify-between">
        <div
          className="flex items-start space-x-3 flex-1 cursor-pointer"
          onClick={handleClick}
        >
          <div className="flex-shrink-0 mt-0.5">
            {getNotificationIcon(notification.type)}
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center space-x-2">
              <p
                className={cn(
                  'text-sm font-medium',
                  !notification.isRead && 'font-semibold'
                )}
              >
                {notification.title}
              </p>
              {!notification.isRead && (
                <Badge
                  variant="destructive"
                  className="h-2 w-2 p-0 rounded-full"
                />
              )}
            </div>

            <p className="text-sm text-muted-foreground mt-1">
              {notification.message}
            </p>

            <div className="flex items-center space-x-4 mt-2">
              <span className="text-xs text-muted-foreground">{timeAgo}</span>

              {notification.repository && (
                <span className="text-xs text-muted-foreground">
                  {notification.repository.name}
                </span>
              )}

              {notification.expiresAt && (
                <span className="text-xs text-orange-600">
                  Expires{' '}
                  {formatDistanceToNow(new Date(notification.expiresAt), {
                    addSuffix: true,
                  })}
                </span>
              )}
            </div>
          </div>
        </div>

        {!compact && (
          <div className="flex space-x-1 ml-2">
            {!notification.isRead && onMarkAsRead && (
              <Button
                variant="ghost"
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  onMarkAsRead(notification.id);
                }}
                className="h-6 w-6 p-0"
              >
                <Check className="h-3 w-3" />
              </Button>
            )}

            {onDelete && (
              <Button
                variant="ghost"
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(notification.id);
                }}
                className="h-6 w-6 p-0 text-muted-foreground hover:text-red-600"
              >
                <X className="h-3 w-3" />
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
