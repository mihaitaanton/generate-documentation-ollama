import { Router, Request, Response } from 'express';
import { requireAuth } from '../middleware/auth';
import { asyncHandler } from './requestHandler';
import { exportService } from '../services/exportService';
import { NotificationService } from '../services/notificationService';
import { prisma } from '../config/database';
import fs from 'fs';
import path from 'path';
import rateLimit from 'express-rate-limit';

const router = Router();

// Rate limiting for exports
const exportLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // Limit each user to 10 export requests per windowMs
  message: {
    success: false,
    error: 'Too many export requests. Please try again later.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Rate limiting for downloads
const downloadLimiter = rateLimit({
  windowMs: 5 * 60 * 1000, // 5 minutes
  max: 20, // Limit each user to 20 downloads per windowMs
  message: {
    success: false,
    error: 'Too many download requests. Please try again later.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// POST /api/exports/markdown/:docId - Generate markdown export
router.post(
  '/markdown/:docId',
  requireAuth,
  exportLimiter,
  asyncHandler(async (req: Request, res: Response) => {
    const { docId } = req.params;
    const {
      includeMetadata = true,
      includeToc = true,
      template = 'default',
    } = req.body;

    if (!docId) {
      return res.status(400).json({
        success: false,
        error: 'Documentation ID is required',
      });
    }

    try {
      const { filePath, metadata } = await exportService.exportToMarkdown(
        docId,
        {
          includeMetadata,
          includeToc,
          format: 'markdown',
          template,
        }
      );

      const fileName = path.basename(filePath);
      const downloadToken = await exportService.createDownloadToken(
        filePath,
        fileName,
        'markdown',
        5 // Max 5 downloads
      );

      // Send notification for successful export
      try {
        const userId = req.user!.id;
        await NotificationService.notifyExportCompleted(
          userId,
          metadata.title || 'Documentation',
          'Markdown',
          `/api/exports/download/${downloadToken}`
        );
      } catch (notificationError) {
        console.error('Failed to send export notification:', notificationError);
      }

      return res.json({
        success: true,
        data: {
          downloadToken,
          fileName,
          metadata,
          expiresIn: '24 hours',
          maxDownloads: 5,
        },
      });
    } catch (error: any) {
      console.error('Markdown export error:', error);
      return res.status(500).json({
        success: false,
        error: error.message || 'Failed to generate markdown export',
      });
    }
  })
);

// POST /api/exports/pdf/:docId - Generate PDF export
router.post(
  '/pdf/:docId',
  requireAuth,
  exportLimiter,
  asyncHandler(async (req: Request, res: Response) => {
    const { docId } = req.params;
    const {
      includeMetadata = true,
      includeToc = true,
      template = 'default',
    } = req.body;

    if (!docId) {
      return res.status(400).json({
        success: false,
        error: 'Documentation ID is required',
      });
    }

    try {
      const { filePath, metadata } = await exportService.exportToPDF(docId, {
        includeMetadata,
        includeToc,
        format: 'pdf',
        template,
      });

      const fileName = path.basename(filePath);
      const downloadToken = await exportService.createDownloadToken(
        filePath,
        fileName,
        'pdf',
        3 // Max 3 downloads for PDF (larger files)
      );

      // Send notification for successful export
      try {
        const userId = req.user!.id;
        await NotificationService.notifyExportCompleted(
          userId,
          metadata.title || 'Documentation',
          'PDF',
          `/api/exports/download/${downloadToken}`
        );
      } catch (notificationError) {
        console.error('Failed to send export notification:', notificationError);
      }

      return res.json({
        success: true,
        data: {
          downloadToken,
          fileName,
          metadata,
          expiresIn: '24 hours',
          maxDownloads: 3,
        },
      });
    } catch (error: any) {
      console.error('PDF export error:', error);
      return res.status(500).json({
        success: false,
        error: error.message || 'Failed to generate PDF export',
      });
    }
  })
);

// GET /api/exports/download/:token - Download exported file
router.get(
  '/download/:token',
  downloadLimiter,
  asyncHandler(async (req: Request, res: Response) => {
    const { token } = req.params;

    if (!token) {
      return res.status(400).json({
        success: false,
        error: 'Download token is required',
      });
    }

    try {
      const downloadToken = exportService.validateDownloadToken(token);

      if (!downloadToken) {
        return res.status(404).json({
          success: false,
          error: 'Invalid or expired download token',
        });
      }

      if (!fs.existsSync(downloadToken.filePath)) {
        return res.status(404).json({
          success: false,
          error: 'File not found',
        });
      }

      // Set appropriate headers
      const mimeType =
        downloadToken.format === 'pdf' ? 'application/pdf' : 'text/markdown';

      res.setHeader('Content-Type', mimeType);
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${downloadToken.fileName}"`
      );
      res.setHeader('Cache-Control', 'no-cache');

      // Track the download
      console.log(
        `📥 [Export] Download: ${downloadToken.fileName} (${downloadToken.downloads}/${downloadToken.maxDownloads})`
      );

      return res.sendFile(downloadToken.filePath);
    } catch (error: any) {
      console.error('Download error:', error);
      return res.status(500).json({
        success: false,
        error: 'Failed to download file',
      });
    }
  })
);

// GET /api/exports/stats - Get export statistics (admin only)
router.get(
  '/stats',
  requireAuth,
  asyncHandler(async (req: Request, res: Response) => {
    // Only allow admin users to see stats
    if (req.user?.role !== 'admin') {
      return res.status(403).json({
        success: false,
        error: 'Admin access required',
      });
    }

    try {
      const stats = exportService.getDownloadStats();
      return res.json({
        success: true,
        data: stats,
      });
    } catch (error: any) {
      console.error('Stats error:', error);
      return res.status(500).json({
        success: false,
        error: 'Failed to get statistics',
      });
    }
  })
);

// GET /api/exports/templates - Get available export templates
router.get(
  '/templates',
  requireAuth,
  asyncHandler(async (req: Request, res: Response) => {
    const templates = [
      {
        id: 'default',
        name: 'Default',
        description: 'Standard styling with good readability',
        preview: '/templates/default-preview.png',
      },
      {
        id: 'professional',
        name: 'Professional',
        description: 'Corporate-style formatting with emphasis on structure',
        preview: '/templates/professional-preview.png',
      },
      {
        id: 'minimal',
        name: 'Minimal',
        description: 'Clean, minimal design with focus on content',
        preview: '/templates/minimal-preview.png',
      },
    ];

    return res.json({
      success: true,
      data: templates,
    });
  })
);

// DELETE /api/exports/cleanup - Manual cleanup of expired tokens (admin only)
router.delete(
  '/cleanup',
  requireAuth,
  asyncHandler(async (req: Request, res: Response) => {
    if (req.user?.role !== 'admin') {
      return res.status(403).json({
        success: false,
        error: 'Admin access required',
      });
    }

    try {
      // This will trigger cleanup in the service
      const statsBefore = exportService.getDownloadStats();

      // Force cleanup by creating a new token (which triggers cleanup)
      await exportService.createDownloadToken(
        '/tmp/cleanup',
        'cleanup',
        'temp',
        1
      );

      const statsAfter = exportService.getDownloadStats();

      return res.json({
        success: true,
        data: {
          message: 'Cleanup completed',
          before: statsBefore,
          after: statsAfter,
        },
      });
    } catch (error: any) {
      console.error('Cleanup error:', error);
      return res.status(500).json({
        success: false,
        error: 'Failed to cleanup expired tokens',
      });
    }
  })
);

export default router;
