import {
  PrismaClient,
  NotificationType,
  Notification,
} from '../generated/prisma';
import { getSocketInstance } from './socketService';

const prisma = new PrismaClient();

export interface CreateNotificationData {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  repositoryId?: string;
  documentId?: string;
  chatId?: string;
  actionUrl?: string;
  metadata?: any;
  expiresAt?: Date;
}

export interface NotificationFilters {
  isRead?: boolean;
  type?: NotificationType;
  repositoryId?: string;
  chatId?: string;
  limit?: number;
  offset?: number;
}

export class NotificationService {
  /**
   * Create a new notification
   */
  static async createNotification(
    data: CreateNotificationData
  ): Promise<Notification> {
    // Build the create data object, converting undefined to null for optional fields
    const createData: any = {
      userId: data.userId,
      type: data.type,
      title: data.title,
      message: data.message,
      repositoryId: data.repositoryId || null,
      documentId: data.documentId || null,
      chatId: data.chatId || null,
      actionUrl: data.actionUrl || null,
      metadata: data.metadata || null,
      expiresAt: data.expiresAt || null,
    };

    const notification = await prisma.notification.create({
      data: createData,
      include: {
        repository: true,
        chat: true,
      },
    });

    // Emit real-time notification to user
    const io = getSocketInstance();
    if (io) {
      io.to(`user-${data.userId}`).emit('notification', {
        type: 'new-notification',
        notification,
      });
    }

    return notification;
  }

  /**
   * Get notifications for a user with filters
   */
  static async getUserNotifications(
    userId: string,
    filters: NotificationFilters = {}
  ): Promise<{
    notifications: Notification[];
    unreadCount: number;
    total: number;
  }> {
    const baseConditions: any = {
      userId,
    };

    if (filters.isRead !== undefined) baseConditions.isRead = filters.isRead;
    if (filters.type) baseConditions.type = filters.type;
    if (filters.repositoryId)
      baseConditions.repositoryId = filters.repositoryId;
    if (filters.chatId) baseConditions.chatId = filters.chatId;

    const where: any = {
      AND: [
        baseConditions,
        {
          OR: [
            { expiresAt: { gt: new Date() } }, // Not expired
            { expiresAt: null }, // No expiration
          ],
        },
      ],
    };

    const [notifications, unreadCount, total] = await Promise.all([
      prisma.notification.findMany({
        where,
        include: {
          repository: true,
          chat: true,
        },
        orderBy: { createdAt: 'desc' },
        take: filters.limit || 50,
        skip: filters.offset || 0,
      }),
      prisma.notification.count({
        where: { ...where, isRead: false },
      }),
      prisma.notification.count({ where }),
    ]);

    return { notifications, unreadCount, total };
  }

  /**
   * Mark notification(s) as read
   */
  static async markAsRead(
    userId: string,
    notificationIds: string[]
  ): Promise<void> {
    await prisma.notification.updateMany({
      where: {
        id: { in: notificationIds },
        userId, // Ensure user owns the notifications
      },
      data: { isRead: true },
    });

    // Emit updated unread count
    const { unreadCount } = await this.getUserNotifications(userId, {
      isRead: false,
    });
    const io = getSocketInstance();
    if (io) {
      io.to(`user-${userId}`).emit('notification', {
        type: 'unread-count-updated',
        unreadCount,
      });
    }
  }

  /**
   * Mark all notifications as read for a user
   */
  static async markAllAsRead(userId: string): Promise<void> {
    await prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });

    // Emit updated unread count (should be 0)
    const io = getSocketInstance();
    if (io) {
      io.to(`user-${userId}`).emit('notification', {
        type: 'unread-count-updated',
        unreadCount: 0,
      });
    }
  }

  /**
   * Delete notification(s)
   */
  static async deleteNotifications(
    userId: string,
    notificationIds: string[]
  ): Promise<void> {
    await prisma.notification.deleteMany({
      where: {
        id: { in: notificationIds },
        userId, // Ensure user owns the notifications
      },
    });

    // Emit updated counts
    const { unreadCount } = await this.getUserNotifications(userId, {
      isRead: false,
    });
    const io = getSocketInstance();
    if (io) {
      io.to(`user-${userId}`).emit('notification', {
        type: 'unread-count-updated',
        unreadCount,
      });
    }
  }

  /**
   * Clean up expired notifications
   */
  static async cleanupExpiredNotifications(): Promise<void> {
    await prisma.notification.deleteMany({
      where: {
        expiresAt: {
          lt: new Date(),
        },
      },
    });
  }

  // Convenience methods for common notification types

  /**
   * Document generation notifications
   */
  static async notifyDocumentGenerationStarted(
    userId: string,
    repositoryId: string,
    documentType: string
  ): Promise<Notification> {
    const repository = await prisma.repository.findUnique({
      where: { id: repositoryId },
    });

    return this.createNotification({
      userId,
      type: NotificationType.DOCUMENT_GENERATION_STARTED,
      title: 'Document Generation Started',
      message: `Generating ${documentType} documentation for ${repository?.name || 'repository'}`,
      repositoryId,
      actionUrl: '/documentation',
      metadata: { documentType },
    });
  }

  static async notifyDocumentGenerationCompleted(
    userId: string,
    repositoryId: string,
    documentType: string,
    documentId: string
  ): Promise<Notification> {
    const repository = await prisma.repository.findUnique({
      where: { id: repositoryId },
    });

    return this.createNotification({
      userId,
      type: NotificationType.DOCUMENT_GENERATION_COMPLETED,
      title: 'Document Generation Completed',
      message: `${documentType} documentation for ${repository?.name || 'repository'} is ready!`,
      repositoryId,
      documentId,
      actionUrl: '/documentation',
      metadata: { documentType },
    });
  }

  static async notifyDocumentGenerationFailed(
    userId: string,
    repositoryId: string,
    documentType: string,
    error: string
  ): Promise<Notification> {
    const repository = await prisma.repository.findUnique({
      where: { id: repositoryId },
    });

    return this.createNotification({
      userId,
      type: NotificationType.DOCUMENT_GENERATION_FAILED,
      title: 'Document Generation Failed',
      message: `Failed to generate ${documentType} documentation for ${repository?.name || 'repository'}`,
      repositoryId,
      actionUrl: '/repositories',
      metadata: { documentType, error },
    });
  }

  /**
   * Repository notifications
   */
  static async notifyRepositoryUploaded(
    userId: string,
    repositoryId: string
  ): Promise<Notification> {
    const repository = await prisma.repository.findUnique({
      where: { id: repositoryId },
    });

    return this.createNotification({
      userId,
      type: NotificationType.REPOSITORY_UPLOADED,
      title: 'Repository Uploaded Successfully',
      message: `${repository?.name || 'Repository'} has been uploaded and is ready for documentation generation`,
      repositoryId,
      actionUrl: `/repositories`,
      metadata: { repositoryName: repository?.name },
    });
  }

  static async notifyRepositorySyncCompleted(
    userId: string,
    repositoryId: string
  ): Promise<Notification> {
    const repository = await prisma.repository.findUnique({
      where: { id: repositoryId },
    });

    return this.createNotification({
      userId,
      type: NotificationType.REPOSITORY_SYNC_COMPLETED,
      title: 'Repository Sync Completed',
      message: `${repository?.name || 'Repository'} has been synchronized successfully`,
      repositoryId,
      actionUrl: `/repositories`,
      metadata: { repositoryName: repository?.name },
    });
  }

  /**
   * Export notifications
   */
  static async notifyExportCompleted(
    userId: string,
    documentType: string,
    format: string,
    downloadUrl?: string
  ): Promise<Notification> {
    return this.createNotification({
      userId,
      type: NotificationType.EXPORT_COMPLETED,
      title: 'Export Completed',
      message: `Your ${documentType} documentation has been exported as ${format.toUpperCase()}`,
      actionUrl: downloadUrl || '/documentation',
      metadata: { documentType, format },
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // Expires in 24 hours
    });
  }

  /**
   * Profile update notifications
   */
  static async notifyProfileUpdated(
    userId: string,
    updateType: 'name' | 'email' | 'password'
  ): Promise<Notification> {
    const titles = {
      name: 'Profile Updated',
      email: 'Email Updated',
      password: 'Password Changed',
    };

    const messages = {
      name: 'Your profile name has been updated successfully',
      email: 'Your email address has been updated successfully',
      password: 'Your password has been changed successfully',
    };

    return this.createNotification({
      userId,
      type:
        updateType === 'name'
          ? NotificationType.PROFILE_UPDATED
          : updateType === 'email'
            ? NotificationType.EMAIL_UPDATED
            : NotificationType.PASSWORD_CHANGED,
      title: titles[updateType],
      message: messages[updateType],
      actionUrl: '/account',
      metadata: { updateType },
    });
  }

  /**
   * Security alert notifications
   */
  static async notifySecurityAlert(
    userId: string,
    alertType: string,
    details: string
  ): Promise<Notification> {
    return this.createNotification({
      userId,
      type: NotificationType.ACCOUNT_SECURITY_ALERT,
      title: 'Security Alert',
      message: `Security alert: ${alertType}`,
      actionUrl: '/account',
      metadata: { alertType, details },
    });
  }
}
