import { Router, Request, Response } from 'express';
import {
  NotificationService,
  NotificationFilters,
} from '../services/notificationService';
import { NotificationType } from '../generated/prisma';
import { requireAuth } from '../middleware/auth';
import { asyncHandler } from './requestHandler';

const router = Router();

// Apply authentication middleware to all routes
router.use(requireAuth);

/**
 * GET /api/notifications - Get user notifications
 * Query params:
 * - isRead: boolean (filter by read status)
 * - type: NotificationType (filter by type)
 * - repositoryId: string (filter by repository)
 * - chatId: string (filter by chat)
 * - limit: number (pagination limit, default 50)
 * - offset: number (pagination offset, default 0)
 */
router.get(
  '/',
  asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id;
    const { isRead, type, repositoryId, chatId, limit, offset } = req.query;

    const filters: NotificationFilters = {};

    if (isRead !== undefined) {
      filters.isRead = isRead === 'true';
    }
    if (type) filters.type = type as any;
    if (repositoryId) filters.repositoryId = repositoryId as string;
    if (chatId) filters.chatId = chatId as string;
    if (limit) filters.limit = parseInt(limit as string, 10);
    if (offset) filters.offset = parseInt(offset as string, 10);

    const result = await NotificationService.getUserNotifications(
      userId,
      filters
    );

    res.json({
      success: true,
      data: result,
    });
  })
);

/**
 * GET /api/notifications/unread-count - Get unread notification count
 */
router.get(
  '/unread-count',
  asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id;

    const { unreadCount } = await NotificationService.getUserNotifications(
      userId,
      {
        isRead: false,
        limit: 0, // We only want the count
      }
    );

    res.json({
      success: true,
      data: { unreadCount },
    });
  })
);

/**
 * PUT /api/notifications/mark-read - Mark specific notifications as read
 * Body: { notificationIds: string[] }
 */
router.put(
  '/mark-read',
  asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id;
    const { notificationIds } = req.body;

    if (!Array.isArray(notificationIds) || notificationIds.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'notificationIds must be a non-empty array',
      });
    }

    await NotificationService.markAsRead(userId, notificationIds);

    return res.json({
      success: true,
      message: 'Notifications marked as read',
    });
  })
);

/**
 * PUT /api/notifications/mark-all-read - Mark all notifications as read
 */
router.put(
  '/mark-all-read',
  asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id;

    await NotificationService.markAllAsRead(userId);

    return res.json({
      success: true,
      message: 'All notifications marked as read',
    });
  })
);

/**
 * DELETE /api/notifications - Delete specific notifications
 * Body: { notificationIds: string[] }
 */
router.delete(
  '/',
  asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id;
    const { notificationIds } = req.body;

    if (!Array.isArray(notificationIds) || notificationIds.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'notificationIds must be a non-empty array',
      });
    }

    await NotificationService.deleteNotifications(userId, notificationIds);

    return res.json({
      success: true,
      message: 'Notifications deleted',
    });
  })
);

/**
 * POST /api/notifications/test - Create test notifications (development only)
 */
if (process.env.NODE_ENV === 'development') {
  router.post(
    '/test',
    asyncHandler(async (req: Request, res: Response) => {
      const userId = req.user!.id;

      // Create a few test notifications (without repository dependencies)
      const testNotifications = await Promise.all([
        NotificationService.notifyExportCompleted(userId, 'README', 'PDF'),
        NotificationService.notifyExportCompleted(
          userId,
          'API Documentation',
          'Markdown'
        ),
        NotificationService.notifyProfileUpdated(userId, 'email'),
        NotificationService.notifyProfileUpdated(userId, 'password'),
        NotificationService.createNotification({
          userId,
          type: NotificationType.SYSTEM_MAINTENANCE,
          title: 'System Maintenance',
          message: 'Scheduled maintenance will occur tonight from 2-4 AM',
          actionUrl: '/maintenance',
        }),
      ]);

      return res.json({
        success: true,
        message: 'Test notifications created',
        data: testNotifications,
      });
    })
  );
}

export default router;
