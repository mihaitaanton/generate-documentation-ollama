import fs from 'fs/promises';
import path from 'path';
import { prisma } from '../config/database';
import {
  NotificationService,
  CreateNotificationData,
} from './notificationService';
import cron from 'node-cron';

class FileCleanupService {
  private isRunning = false;

  // Initialize cleanup tasks
  init(): void {
    // Run cleanup every day at 2 AM
    cron.schedule('0 2 * * *', () => {
      this.runDailyCleanup().catch((error) => {
        console.error('Daily cleanup failed:', error);
      });
    });

    // Run orphaned file cleanup every week
    cron.schedule('0 3 * * 0', () => {
      this.cleanupOrphanedFiles().catch((error) => {
        console.error('Orphaned file cleanup failed:', error);
      });
    });

    console.log('File cleanup service initialized');
  }

  async runDailyCleanup(): Promise<void> {
    if (this.isRunning) {
      console.log('Cleanup already running, skipping...');
      return;
    }

    this.isRunning = true;
    console.log('Starting daily file cleanup...');

    try {
      const results = await Promise.allSettled([
        this.cleanupExpiredFiles(),
        this.cleanupTempFiles(),
        this.cleanupQuarantinedFiles(),
        this.cleanupDuplicateFiles(),
        this.optimizeFileStorage(),
      ]);

      const successCount = results.filter(
        (r) => r.status === 'fulfilled'
      ).length;
      const failureCount = results.filter(
        (r) => r.status === 'rejected'
      ).length;

      console.log(
        `Daily cleanup completed: ${successCount} successful, ${failureCount} failed`
      );

      // Log any failures
      results.forEach((result, index) => {
        if (result.status === 'rejected') {
          console.error(`Cleanup task ${index} failed:`, result.reason);
        }
      });
    } finally {
      this.isRunning = false;
    }
  }

  // Remove files that have expired
  async cleanupExpiredFiles(): Promise<{
    deletedCount: number;
    errorCount: number;
  }> {
    console.log('Cleaning up expired files...');

    const expiredFiles = await prisma.file.findMany({
      where: {
        expiresAt: {
          lt: new Date(),
        },
      },
      include: {
        user: {
          select: { id: true },
        },
      },
    });

    let deletedCount = 0;
    let errorCount = 0;

    for (const file of expiredFiles) {
      try {
        // Delete file from filesystem
        try {
          await fs.unlink(file.path);
        } catch (fsError) {
          console.warn(`File already deleted or not found: ${file.path}`);
        }

        // Delete from database
        await prisma.file.delete({
          where: { id: file.id },
        });

        // Create notification
        if (file.user) {
          const notificationData: CreateNotificationData = {
            userId: file.user.id,
            type: 'FILE_CLEANUP_COMPLETED',
            title: 'Expired File Removed',
            message: `Expired file "${file.originalName}" has been automatically deleted`,
          };

          if (file.repositoryId) {
            notificationData.repositoryId = file.repositoryId;
          }

          await NotificationService.createNotification(notificationData);
        }

        deletedCount++;
      } catch (error) {
        console.error(`Failed to delete expired file ${file.id}:`, error);
        errorCount++;
      }
    }

    console.log(
      `Expired files cleanup: ${deletedCount} deleted, ${errorCount} errors`
    );
    return { deletedCount, errorCount };
  }

  // Remove temporary files older than 24 hours
  async cleanupTempFiles(): Promise<{ deletedCount: number }> {
    console.log('Cleaning up temporary files...');

    const uploadsDir = path.resolve(process.cwd(), '../user-uploads');
    const tempDir = path.join(uploadsDir, 'temp');
    const extractedTempDir = path.join(uploadsDir, 'extracted', 'tmp');

    let deletedCount = 0;

    // Clean up temp directories
    for (const dir of [tempDir, extractedTempDir]) {
      try {
        await fs.access(dir);
        const entries = await fs.readdir(dir, { withFileTypes: true });

        for (const entry of entries) {
          const fullPath = path.join(dir, entry.name);
          const stats = await fs.stat(fullPath);

          // Delete files/dirs older than 24 hours
          const ageHours =
            (Date.now() - stats.mtime.getTime()) / (1000 * 60 * 60);
          if (ageHours > 24) {
            if (entry.isDirectory()) {
              await fs.rm(fullPath, { recursive: true, force: true });
            } else {
              await fs.unlink(fullPath);
            }
            deletedCount++;
          }
        }
      } catch (error) {
        // Directory might not exist, which is fine
        if ((error as any).code !== 'ENOENT') {
          console.error(`Error cleaning temp directory ${dir}:`, error);
        }
      }
    }

    console.log(`Temporary files cleanup: ${deletedCount} items deleted`);
    return { deletedCount };
  }

  // Remove quarantined files older than specified days
  async cleanupQuarantinedFiles(
    maxAgeDays: number = 30
  ): Promise<{ deletedCount: number }> {
    console.log(
      `Cleaning up quarantined files older than ${maxAgeDays} days...`
    );

    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - maxAgeDays);

    const quarantinedFiles = await prisma.file.findMany({
      where: {
        malwareStatus: 'infected',
        createdAt: { lt: cutoffDate },
      },
      include: {
        user: {
          select: { id: true },
        },
      },
    });

    let deletedCount = 0;

    for (const file of quarantinedFiles) {
      try {
        // Delete file from filesystem
        try {
          await fs.unlink(file.path);
        } catch (fsError) {
          console.warn(`Quarantined file already deleted: ${file.path}`);
        }

        // Delete from database
        await prisma.file.delete({
          where: { id: file.id },
        });

        // Notify user
        if (file.user) {
          const notificationData: CreateNotificationData = {
            userId: file.user.id,
            type: 'FILE_CLEANUP_COMPLETED',
            title: 'Quarantined File Removed',
            message: `Quarantined file "${file.originalName}" has been permanently deleted after ${maxAgeDays} days`,
          };

          if (file.repositoryId) {
            notificationData.repositoryId = file.repositoryId;
          }

          await NotificationService.createNotification(notificationData);
        }

        deletedCount++;
      } catch (error) {
        console.error(`Failed to delete quarantined file ${file.id}:`, error);
      }
    }

    console.log(`Quarantined files cleanup: ${deletedCount} files deleted`);
    return { deletedCount };
  }

  // Find and remove orphaned files (files in filesystem but not in database)
  async cleanupOrphanedFiles(): Promise<{ deletedCount: number }> {
    console.log('Cleaning up orphaned files...');

    const uploadsDir = path.resolve(process.cwd(), '../user-uploads');
    let deletedCount = 0;

    try {
      const entries = await fs.readdir(uploadsDir, { withFileTypes: true });

      for (const entry of entries) {
        if (!entry.isFile()) continue; // Skip directories

        const filename = entry.name;
        const fullPath = path.join(uploadsDir, filename);

        // Check if file exists in database
        const dbFile = await prisma.file.findFirst({
          where: { filename },
        });

        if (!dbFile) {
          // Check file age before deleting (only delete files older than 1 day)
          const stats = await fs.stat(fullPath);
          const ageHours =
            (Date.now() - stats.mtime.getTime()) / (1000 * 60 * 60);

          if (ageHours > 24) {
            await fs.unlink(fullPath);
            deletedCount++;
            console.log(`Deleted orphaned file: ${filename}`);
          }
        }
      }
    } catch (error) {
      console.error('Error during orphaned file cleanup:', error);
    }

    console.log(`Orphaned files cleanup: ${deletedCount} files deleted`);
    return { deletedCount };
  }

  // Remove duplicate files (same hash, keep only the newest)
  async cleanupDuplicateFiles(): Promise<{ deletedCount: number }> {
    console.log('Cleaning up duplicate files...');

    // Find files with duplicate hashes
    const duplicateHashes = await prisma.file.groupBy({
      by: ['hash', 'userId'],
      where: {
        hash: { not: null },
      },
      having: {
        hash: {
          _count: {
            gt: 1,
          },
        },
      },
    });

    let deletedCount = 0;

    for (const group of duplicateHashes) {
      if (!group.hash) continue;

      // Get all files with this hash for this user
      const duplicateFiles = await prisma.file.findMany({
        where: {
          hash: group.hash,
          userId: group.userId,
        },
        orderBy: { createdAt: 'desc' },
      });

      // Keep the newest file, delete the rest
      const filesToDelete = duplicateFiles.slice(1);

      for (const file of filesToDelete) {
        try {
          // Delete file from filesystem
          try {
            await fs.unlink(file.path);
          } catch (fsError) {
            console.warn(`Duplicate file already deleted: ${file.path}`);
          }

          // Delete from database
          await prisma.file.delete({
            where: { id: file.id },
          });

          deletedCount++;
        } catch (error) {
          console.error(`Failed to delete duplicate file ${file.id}:`, error);
        }
      }
    }

    console.log(`Duplicate files cleanup: ${deletedCount} files deleted`);
    return { deletedCount };
  }

  // Optimize file storage by compressing old files
  async optimizeFileStorage(): Promise<{ processedCount: number }> {
    // This is a placeholder for future optimization features
    // Could include:
    // - Compressing old files
    // - Moving old files to cheaper storage
    // - Generating smaller previews for images

    console.log('File storage optimization completed (placeholder)');
    return { processedCount: 0 };
  }

  // Manual cleanup methods
  async manualCleanup(
    options: {
      expiredFiles?: boolean;
      tempFiles?: boolean;
      quarantinedFiles?: boolean;
      orphanedFiles?: boolean;
      duplicateFiles?: boolean;
    } = {}
  ): Promise<{
    expiredFiles?: { deletedCount: number; errorCount: number };
    tempFiles?: { deletedCount: number };
    quarantinedFiles?: { deletedCount: number };
    orphanedFiles?: { deletedCount: number };
    duplicateFiles?: { deletedCount: number };
  }> {
    const results: any = {};

    if (options.expiredFiles !== false) {
      results.expiredFiles = await this.cleanupExpiredFiles();
    }

    if (options.tempFiles !== false) {
      results.tempFiles = await this.cleanupTempFiles();
    }

    if (options.quarantinedFiles !== false) {
      results.quarantinedFiles = await this.cleanupQuarantinedFiles();
    }

    if (options.orphanedFiles !== false) {
      results.orphanedFiles = await this.cleanupOrphanedFiles();
    }

    if (options.duplicateFiles !== false) {
      results.duplicateFiles = await this.cleanupDuplicateFiles();
    }

    return results;
  }

  // Get cleanup statistics
  async getCleanupStats(): Promise<{
    totalFiles: number;
    expiredFiles: number;
    quarantinedFiles: number;
    pendingScanFiles: number;
    diskUsage: {
      totalSize: number;
      uploadsSize: number;
      quarantineSize: number;
    };
  }> {
    const [totalFiles, expiredFiles, quarantinedFiles, pendingScanFiles] =
      await Promise.all([
        prisma.file.count(),
        prisma.file.count({
          where: {
            expiresAt: { lt: new Date() },
          },
        }),
        prisma.file.count({
          where: { malwareStatus: 'infected' },
        }),
        prisma.file.count({
          where: { malwareStatus: 'pending' },
        }),
      ]);

    // Calculate disk usage
    const uploadsDir = path.resolve(process.cwd(), '../user-uploads');
    const quarantineDir = path.join(uploadsDir, 'quarantine');

    const diskUsage = {
      totalSize: 0,
      uploadsSize: 0,
      quarantineSize: 0,
    };

    try {
      diskUsage.uploadsSize = await this.calculateDirectorySize(uploadsDir);
      diskUsage.quarantineSize =
        await this.calculateDirectorySize(quarantineDir);
      diskUsage.totalSize = diskUsage.uploadsSize;
    } catch (error) {
      console.error('Failed to calculate disk usage:', error);
    }

    return {
      totalFiles,
      expiredFiles,
      quarantinedFiles,
      pendingScanFiles,
      diskUsage,
    };
  }

  private async calculateDirectorySize(dirPath: string): Promise<number> {
    let totalSize = 0;

    try {
      const entries = await fs.readdir(dirPath, { withFileTypes: true });

      for (const entry of entries) {
        const fullPath = path.join(dirPath, entry.name);

        if (entry.isDirectory()) {
          totalSize += await this.calculateDirectorySize(fullPath);
        } else {
          const stats = await fs.stat(fullPath);
          totalSize += stats.size;
        }
      }
    } catch (error) {
      // Directory might not exist
      if ((error as any).code !== 'ENOENT') {
        throw error;
      }
    }

    return totalSize;
  }
}

export const fileCleanupService = new FileCleanupService();
