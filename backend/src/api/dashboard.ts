import { Router, Request, Response } from 'express';
import { prisma } from '../config/database';
import { asyncHandler } from './requestHandler';
import { requireAuth } from '../middleware/auth';

const router = Router();

interface Activity {
  user: string;
  action: string;
  subject: string;
  time: string;
  type: string;
  createdAt: Date;
}

// GET /api/dashboard/stats - Get dashboard statistics
router.get(
  '/stats',
  requireAuth,
  asyncHandler(async (req: Request, res: Response) => {
    // Get total repositories count
    const totalRepositories = await prisma.repository.count({
      where: { isActive: true },
    });

    // Get total chats count (as proxy for documents generated)
    const totalChats = await prisma.chat.count({
      where: { isActive: true },
    });

    // Get most recent repository update
    const lastUpdatedRepo = await prisma.repository.findFirst({
      where: { isActive: true },
      orderBy: { updatedAt: 'desc' },
      select: {
        name: true,
        updatedAt: true,
      },
    });

    // Calculate last update time
    let lastUpdateTime = 'Never';
    let lastUpdateRepo = '';
    if (lastUpdatedRepo) {
      const now = new Date();
      const lastUpdate = new Date(lastUpdatedRepo.updatedAt);
      const diffMs = now.getTime() - lastUpdate.getTime();
      const diffHours = diffMs / (1000 * 60 * 60);
      const diffDays = diffHours / 24;

      if (diffHours < 1) {
        const diffMinutes = Math.floor(diffMs / (1000 * 60));
        lastUpdateTime = `${diffMinutes}m ago`;
      } else if (diffHours < 24) {
        const hours = Math.floor(diffHours);
        lastUpdateTime = `${hours}h ago`;
      } else if (diffDays < 7) {
        const days = Math.floor(diffDays);
        lastUpdateTime = `${days}d ago`;
      } else {
        lastUpdateTime = lastUpdate.toLocaleDateString();
      }
      lastUpdateRepo = lastUpdatedRepo.name;
    }

    // Get repositories created this month
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const repositoriesThisMonth = await prisma.repository.count({
      where: {
        isActive: true,
        createdAt: { gte: startOfMonth },
      },
    });

    // Get chats created this week
    const startOfWeek = new Date();
    startOfWeek.setDate(startOfWeek.getDate() - 7);
    const chatsThisWeek = await prisma.chat.count({
      where: {
        isActive: true,
        createdAt: { gte: startOfWeek },
      },
    });

    const stats = [
      {
        title: 'Total Repositories',
        value: totalRepositories.toString(),
        icon: 'GitFork',
        change:
          repositoriesThisMonth > 0
            ? `+${repositoriesThisMonth} this month`
            : 'No new repos this month',
      },
      {
        title: 'Chat Conversations',
        value: totalChats.toString(),
        icon: 'MessageCircle',
        change:
          chatsThisWeek > 0
            ? `+${chatsThisWeek} this week`
            : 'No new chats this week',
      },
      {
        title: 'Last Update Time',
        value: lastUpdateTime,
        icon: 'Activity',
        change: lastUpdateRepo || 'No repositories yet',
      },
      {
        title: 'API Usage This Month',
        value: '1%',
        icon: 'CreditCard',
        change: '99% remaining',
      },
    ];

    return res.json({
      success: true,
      data: { stats },
    });
  })
);

// GET /api/dashboard/recent-activity - Get recent activities
router.get(
  '/recent-activity',
  requireAuth,
  asyncHandler(async (req: Request, res: Response) => {
    const activities: Activity[] = [];

    // Get recent repositories (last 10)
    const recentRepositories = await prisma.repository.findMany({
      where: { isActive: true },
      orderBy: { createdAt: 'desc' },
      take: 5,
      select: {
        id: true,
        name: true,
        type: true,
        createdAt: true,
      },
    });

    // Get recent chats (last 10)
    const recentChats = await prisma.chat.findMany({
      where: { isActive: true },
      orderBy: { createdAt: 'desc' },
      take: 5,
      include: {
        repository: {
          select: {
            name: true,
          },
        },
      },
    });
    // Recently updated repositories and documentation signals
    const updatedRepositories = await prisma.repository.findMany({
      where: { isActive: true },
      orderBy: { updatedAt: 'desc' },
      take: 5,
      select: { id: true, name: true, createdAt: true, updatedAt: true },
    });
    const [recentDocs, recentPendings] = await Promise.all([
      prisma.documentation.findMany({
        orderBy: { updatedAt: 'desc' },
        take: 5,
        include: { repository: { select: { name: true } } },
      }),
      prisma.pendingDocumentation.findMany({
        orderBy: { updatedAt: 'desc' },
        take: 5,
        include: { repository: { select: { name: true } } },
      }),
    ]);

    // Add repository activities
    recentRepositories.forEach((repo) => {
      const timeAgo = getTimeAgo(repo.createdAt);
      activities.push({
        user: 'User',
        action: 'uploaded new repository',
        subject: repo.name,
        time: timeAgo,
        type: 'repository',
        createdAt: repo.createdAt,
      });
    });

    // Add chat activities
    recentChats.forEach((chat) => {
      const timeAgo = getTimeAgo(chat.createdAt);
      const subject = chat.repository
        ? `${chat.repository.name}${chat.title ? ` - ${chat.title}` : ''}`
        : chat.title || 'General Chat';

      activities.push({
        user: 'User',
        action: 'started a new chat about',
        subject: subject,
        time: timeAgo,
        type: 'chat',
        createdAt: chat.createdAt,
      });
    });

    // Add repository updated activities (skip near-identical to creation)
    updatedRepositories.forEach((repo) => {
      if (repo.updatedAt.getTime() - repo.createdAt.getTime() < 1000) return;
      const timeAgo = getTimeAgo(repo.updatedAt);
      activities.push({
        user: 'System',
        action: 'updated repository',
        subject: repo.name,
        time: timeAgo,
        type: 'repository-update',
        createdAt: repo.updatedAt,
      });
    });

    // Add documentation generation activities
    recentDocs.forEach((doc) => {
      const timeAgo = getTimeAgo(doc.updatedAt);
      activities.push({
        user: 'DocWorker',
        action: `generated documentation (${doc.type}) for`,
        subject: doc.repository?.name || 'repository',
        time: timeAgo,
        type: 'documentation',
        createdAt: doc.updatedAt,
      });
    });

    // Add pending documentation status updates (including sync-run note)
    recentPendings.forEach((p) => {
      const timeAgo = getTimeAgo(p.updatedAt);
      if (p.type === 'sync-run') {
        activities.push({
          user: 'System',
          action: 'no changes detected for',
          subject: p.repository?.name || 'repository',
          time: timeAgo,
          type: 'sync-run',
          createdAt: p.updatedAt,
        });
      } else {
        activities.push({
          user: 'DocWorker',
          action: `documentation ${p.status} (${p.type}) for`,
          subject: p.repository?.name || 'repository',
          time: timeAgo,
          type: 'documentation-status',
          createdAt: p.updatedAt,
        });
      }
    });

    // Sort all activities by creation date and take the 6 most recent
    const sortedActivities = activities
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      )
      .slice(0, 6)
      .map(({ createdAt, ...activity }) => activity); // Remove createdAt from response

    return res.json({
      success: true,
      data: { activities: sortedActivities },
    });
  })
);

// Helper function to calculate time ago
function getTimeAgo(date: Date): string {
  const now = new Date();
  const diffMs = now.getTime() - new Date(date).getTime();
  const diffMinutes = Math.floor(diffMs / (1000 * 60));
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffMinutes < 1) {
    return 'Just now';
  } else if (diffMinutes < 60) {
    return `${diffMinutes}m ago`;
  } else if (diffHours < 24) {
    return `${diffHours}h ago`;
  } else if (diffDays < 7) {
    return `${diffDays}d ago`;
  } else {
    return new Date(date).toLocaleDateString();
  }
}

export default router;
