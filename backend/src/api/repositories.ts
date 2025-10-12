import { Router, Request, Response } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { prisma } from '../config/database';
import { SearchRepositoriesQuery } from '../types';
import { asyncHandler } from './requestHandler';
import { fileService } from '../services/fileService';
import { documentationService } from '../services/documentationService';
import {
  malwareScanService,
  MalwareScanResult,
} from '../services/malwareScanService';
import { NotificationService } from '../services/notificationService';
import { requireAuth } from '../middleware/auth';

const router = Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadsDir = path.resolve(process.cwd(), '../user-uploads');
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    // Generate unique filename: timestamp_originalname
    const timestamp = Date.now();
    const sanitizedName = file.originalname.replace(/[^a-zA-Z0-9.-]/g, '_');
    cb(null, `${timestamp}_${sanitizedName}`);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: 100 * 1024 * 1024, // Default 100MB, will be overridden by user limit check
    files: 1,
  },
  fileFilter: async (req, file, cb) => {
    try {
      // Get user's upload limit if authenticated
      let userMaxSize = 100 * 1024 * 1024; // Default 100MB
      if (req.user) {
        const user = await prisma.user.findUnique({
          where: { id: req.user.id },
          select: { maxUploadSize: true },
        });
        userMaxSize = user?.maxUploadSize || 10 * 1024 * 1024; // Default 10MB if user exists
      }

      const validation = fileService.validateZipFile(file, userMaxSize);
      if (validation.valid) {
        cb(null, true);
      } else {
        cb(new Error(validation.error));
      }
    } catch (error) {
      cb(new Error('Failed to validate file'));
    }
  },
});

// Helper function removed - now using async WebSocket notifications instead of blocking

// GET /api/repositories - List all repositories with optional search
router.get(
  '/',
  asyncHandler(async (req: Request, res: Response) => {
    const { search, language, type } = req.query as SearchRepositoriesQuery;

    const where: any = {
      isActive: true,
    };

    // Add search filters
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (language) {
      where.language = { contains: language, mode: 'insensitive' };
    }

    if (type) {
      where.type = type;
    }

    const repositories = await prisma.repository.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
      take: 50, // Limit results
    });

    return res.json({
      success: true,
      data: repositories,
      count: repositories.length,
    });
  })
);

// GET /api/repositories/:id - Get a specific repository
router.get(
  '/:id',
  asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        success: false,
        error: 'Repository ID is required',
      });
    }

    const repository = await prisma.repository.findUnique({
      where: { id },
      include: {
        chats: {
          orderBy: { updatedAt: 'desc' },
          take: 10, // Latest 10 chats
        },
      },
    });

    if (!repository) {
      return res.status(404).json({
        success: false,
        error: 'Repository not found',
      });
    }

    return res.json({
      success: true,
      data: repository,
    });
  })
);

// GET /api/repositories/:id/details - Get detailed repository information
router.get(
  '/:id/details',
  asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    const limit = Math.min(
      100,
      Math.max(1, Number((req.query as any).limit ?? 20))
    );
    const offset = Math.max(0, Number((req.query as any).offset ?? 0));

    if (!id) {
      return res.status(400).json({
        success: false,
        error: 'Repository ID is required',
      });
    }

    const repository = await prisma.repository.findUnique({
      where: { id },
      include: {
        chats: {
          where: { isActive: true },
          orderBy: { updatedAt: 'desc' },
          include: {
            _count: {
              select: { messages: true },
            },
          },
        },
      },
    });

    if (!repository) {
      return res.status(404).json({
        success: false,
        error: 'Repository not found',
      });
    }

    // Get file stats for local repositories
    let fileStats = { fileCount: 0, totalSize: 0 };
    if (repository.type === 'local') {
      try {
        fileStats = await fileService.getFileStats(repository.id);
      } catch (error) {
        console.error('Error getting file stats:', error);
        // Continue with default values
      }
    }

    // Create recent activity log (accumulate, then slice by offset/limit)
    const recentActivity: Array<{ message: string; timestamp: string }> = [];

    // Add repository creation activity
    recentActivity.push({
      message: `Repository "${repository.name}" was created`,
      timestamp: repository.createdAt.toISOString(),
    });

    // Add chat creation activities
    repository.chats.slice(0, 5).forEach((chat) => {
      recentActivity.push({
        message: `Chat "${chat.title || 'Untitled'}" was created`,
        timestamp: chat.createdAt.toISOString(),
      });
    });

    // Add repository update activity if updated after creation
    if (
      repository.updatedAt &&
      repository.updatedAt.getTime() - repository.createdAt.getTime() > 1000
    ) {
      recentActivity.push({
        message: `Repository "${repository.name}" was updated`,
        timestamp: repository.updatedAt.toISOString(),
      });
    }

    // Add documentation events (generated/updated)
    const [docs, pendings] = await Promise.all([
      prisma.documentation.findMany({
        where: { repositoryId: id },
        orderBy: { updatedAt: 'desc' },
        take: 10,
        select: { type: true, updatedAt: true, createdAt: true },
      }),
      prisma.pendingDocumentation.findMany({
        where: { repositoryId: id },
        orderBy: { updatedAt: 'desc' },
        take: 10,
        select: { type: true, status: true, updatedAt: true, createdAt: true },
      }),
    ]);

    docs.forEach((d) => {
      recentActivity.push({
        message: `Documentation "${d.type}" generated`,
        timestamp: (d.updatedAt || d.createdAt).toISOString(),
      });
    });

    pendings.forEach((p) => {
      const ts = (p.updatedAt || p.createdAt).toISOString();
      if (p.type === 'sync-run') {
        recentActivity.push({
          message: 'No changes detected. Sync run completed.',
          timestamp: ts,
        });
      } else if (p.type === 'scan-started') {
        recentActivity.push({
          message: 'Started scanning',
          timestamp: ts,
        });
      } else if (p.type === 'scan-completed') {
        recentActivity.push({
          message: 'Scanning now done',
          timestamp: ts,
        });
      } else if (p.type === 'scan-started-update') {
        recentActivity.push({
          message: 'Started scanning for update',
          timestamp: ts,
        });
      } else if (p.type === 'scan-completed-update') {
        recentActivity.push({
          message: 'Scanning now done',
          timestamp: ts,
        });
      } else {
        const status = p.status;
        recentActivity.push({
          message: `Documentation "${p.type}" status: ${status}`,
          timestamp: ts,
        });
      }
    });

    // Sort by timestamp (newest first)
    recentActivity.sort(
      (a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
    const totalActivity = recentActivity.length;
    const pagedActivity = recentActivity.slice(offset, offset + limit);

    // Compute per-repository chat numbering by createdAt asc
    const chatsByCreatedAsc = [...repository.chats].sort(
      (a, b) => a.createdAt.getTime() - b.createdAt.getTime()
    );
    const chatIndexMap = new Map<string, number>();
    chatsByCreatedAsc.forEach((c, idx) => chatIndexMap.set(c.id, idx + 1));

    const details = {
      totalSize: repository.size || fileStats.totalSize,
      totalFiles: fileStats.fileCount,
      totalBranches: 1, // Default for now, can be enhanced later
      recentActivity: pagedActivity,
      recentActivityTotal: totalActivity,
      chats: repository.chats.map((chat) => ({
        id: chat.id,
        title:
          chat.title && chat.title !== 'New Chat'
            ? chat.title
            : `${repository.name} - Chat #${chatIndexMap.get(chat.id) || 1}`,
        createdAt: chat.createdAt.toISOString(),
        messagesCount: chat._count.messages,
      })),
    };

    return res.json({
      success: true,
      data: details,
    });
  })
);

// POST /api/repositories - Create a new repository
router.post(
  '/',
  requireAuth,
  upload.single('file'),
  asyncHandler(async (req: Request, res: Response) => {
    const { name, description, type, language } = req.body;
    // documentationTypes may arrive as JSON string when using multipart/form-data
    let documentationTypes: any = undefined;
    try {
      const raw = (req.body as any).documentationTypes;
      if (raw) {
        documentationTypes = typeof raw === 'string' ? JSON.parse(raw) : raw;
      }
    } catch {
      documentationTypes = undefined;
    }
    const uploadedFile = req.file;

    // Validation
    if (!name || typeof name !== 'string' || name.trim().length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Repository name is required and must be a non-empty string',
      });
    }

    if (name.length > 255) {
      return res.status(400).json({
        success: false,
        error: 'Repository name must be less than 255 characters',
      });
    }

    if (description && typeof description !== 'string') {
      return res.status(400).json({
        success: false,
        error: 'Description must be a string',
      });
    }

    if (description && description.length > 1000) {
      return res.status(400).json({
        success: false,
        error: 'Description must be less than 1000 characters',
      });
    }

    if (type && !['github', 'bitbucket', 'local'].includes(type)) {
      return res.status(400).json({
        success: false,
        error: 'Type must be one of: github, bitbucket, local',
      });
    }

    if (language && typeof language !== 'string') {
      return res.status(400).json({
        success: false,
        error: 'Language must be a string',
      });
    }

    // For local repositories, file upload is required
    if (type === 'local' && !uploadedFile) {
      return res.status(400).json({
        success: false,
        error: 'ZIP file is required for local repositories',
      });
    }

    // For GitHub/Bitbucket, show coming soon message
    if (type === 'github' || type === 'bitbucket') {
      return res.status(400).json({
        success: false,
        error: `${type === 'github' ? 'GitHub' : 'Bitbucket'} integration is not yet available`,
      });
    }

    // Check if repository with same name already exists
    const existingRepository = await prisma.repository.findFirst({
      where: {
        name: name.trim(),
        isActive: true,
      },
    });

    if (existingRepository) {
      // Clean up uploaded file if repository name conflicts
      if (uploadedFile) {
        await fileService.deleteUploadedFile(uploadedFile.path);
      }
      return res.status(409).json({
        success: false,
        error: 'A repository with this name already exists',
      });
    }

    try {
      // Prepare selected documentation types
      const selectedDocTypes = documentationTypes
        ? Object.entries(documentationTypes)
            .filter(([_, selected]) => selected)
            .map(([type, _]) => type)
        : ['release-notes', 'application-overview']; // Default types

      // Create the repository first
      const repository = await prisma.repository.create({
        data: {
          name: name.trim(),
          description: description?.trim() || null,
          type: type || 'local',
          language: language?.trim() || null,
          size: uploadedFile?.size || null,
          lastSync: new Date(),
          // Set initial status based on whether file upload is involved
          status: uploadedFile ? 'scanning' : 'ready',
          // Store selected documentation types in metadata
          metadata: {
            documentationTypes: selectedDocTypes,
            createdAt: new Date().toISOString(),
          },
        },
      });

      // Note: Documentation generation will be automatically queued after malware scanning completes
      console.log(
        `📋 Selected documentation types: ${JSON.stringify(documentationTypes)} (will be queued after scanning)`
      );

      // If it's a local repository with file, scan for malware then extract
      let extractedInfo = null;
      if (uploadedFile && type === 'local') {
        try {
          console.log(
            `🔍 Starting malware scan for repository: ${repository.name}`
          );

          // Create File record for tracking
          const fileBuffer = await fs.promises.readFile(uploadedFile.path);
          const fileHash = crypto
            .createHash('sha256')
            .update(fileBuffer)
            .digest('hex');

          const fileRecord = await prisma.file.create({
            data: {
              originalName: uploadedFile.originalname,
              filename: uploadedFile.filename,
              path: uploadedFile.path,
              size: uploadedFile.size,
              mimetype: uploadedFile.mimetype,
              hash: fileHash,
              userId: req.user!.id,
              repositoryId: repository.id,
              malwareStatus: 'pending',
            },
          });

          // 🔒 SECURITY: Queue malware scan - extraction happens only after scan passes
          console.log(
            `🔒 Queuing security scan for repository: ${repository.name} - extraction will occur after verification`
          );

          // Queue malware scan (async) - but extraction waits for this to complete
          malwareScanService
            .queueScanWithExtraction(
              fileRecord.id,
              repository.id,
              uploadedFile.path
            )
            .catch((error) => {
              console.error(
                `Failed to queue malware scan with extraction for repository ${repository.id}:`,
                error
              );
            });

          // Note: Repository size will be updated after successful extraction
          // File cleanup will happen after scan completes (in malware service)

          console.log(
            `📦 Repository ${repository.name} created - awaiting security verification and extraction`
          );
        } catch (createError: any) {
          console.error(
            'Failed to create repository or queue malware scan:',
            createError
          );

          // Delete the repository if creation failed
          await prisma.repository.delete({ where: { id: repository.id } });

          // Clean up uploaded file
          if (uploadedFile) {
            await fileService.deleteUploadedFile(uploadedFile.path);
          }

          return res.status(400).json({
            success: false,
            error: `Failed to create repository: ${createError?.message || 'Unknown error'}`,
          });
        }
      }

      // Send notification for successful repository upload
      try {
        const userId = req.user!.id;
        await require('../services/notificationService').NotificationService.notifyRepositoryUploaded(
          userId,
          repository.id
        );
      } catch (notificationError) {
        console.error(
          'Failed to send repository upload notification:',
          notificationError
        );
      }

      return res.status(201).json({
        success: true,
        data: {
          ...repository,
          status: 'created',
          message: uploadedFile
            ? 'Repository created. Security scan in progress - you will be notified when extraction completes.'
            : 'Repository created successfully.',
        },
      });
    } catch (error) {
      console.error('Error creating repository:', error);

      // Clean up uploaded file on error
      if (uploadedFile) {
        await fileService.deleteUploadedFile(uploadedFile.path);
      }

      return res.status(500).json({
        success: false,
        error: 'Failed to create repository',
      });
    }
  })
);

// DELETE /api/repositories/:id - Delete a repository and all related data
router.delete(
  '/:id',
  asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        success: false,
        error: 'Repository ID is required',
      });
    }

    // Check if repository exists
    const repository = await prisma.repository.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            chats: true,
          },
        },
      },
    });

    if (!repository) {
      return res.status(404).json({
        success: false,
        error: 'Repository not found',
      });
    }

    // Delete repository and cascade delete related chats and messages
    // Using a transaction to ensure data consistency
    await prisma.$transaction(async (prisma) => {
      // First delete all messages from chats related to this repository
      const chatIds = await prisma.chat.findMany({
        where: { repositoryId: id },
        select: { id: true },
      });

      if (chatIds.length > 0) {
        // Delete all messages from these chats
        await prisma.message.deleteMany({
          where: {
            chatId: {
              in: chatIds.map((chat) => chat.id),
            },
          },
        });

        // Delete all chats related to this repository
        await prisma.chat.deleteMany({
          where: { repositoryId: id },
        });
      }

      // Delete all pending documentation for this repository
      await prisma.pendingDocumentation.deleteMany({
        where: { repositoryId: id },
      });

      // Delete all documentation for this repository
      await prisma.documentation.deleteMany({
        where: { repositoryId: id },
      });

      // Finally delete the repository
      await prisma.repository.delete({
        where: { id },
      });
    });

    // Clean up extracted files for local repositories
    if (repository.type === 'local') {
      await fileService.deleteExtractedFiles(id);
    }

    return res.json({
      success: true,
      data: {
        message: `Repository "${repository.name}" and all related data deleted successfully`,
        deletedChats: repository._count.chats,
      },
    });
  })
);

// PUT /api/repositories/:id/update - Update a local repository (re-upload ZIP) and enqueue doc updates
router.put(
  '/:id/update',
  requireAuth,
  upload.single('file'),
  asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    const uploadedFile = req.file;
    if (!id) {
      return res
        .status(400)
        .json({ success: false, error: 'Repository ID is required' });
    }
    const repository = await prisma.repository.findUnique({ where: { id } });
    if (!repository) {
      return res
        .status(404)
        .json({ success: false, error: 'Repository not found' });
    }
    if (repository.type !== 'local') {
      return res.status(400).json({
        success: false,
        error: 'Only local repositories can be updated via upload',
      });
    }
    if (!uploadedFile) {
      return res
        .status(400)
        .json({ success: false, error: 'ZIP file is required' });
    }

    try {
      console.log(
        `🔍 Starting malware scan for repository update: ${repository.name}`
      );

      // Create File record for tracking
      const fileBuffer = await fs.promises.readFile(uploadedFile.path);
      const fileHash = crypto
        .createHash('sha256')
        .update(fileBuffer)
        .digest('hex');

      const fileRecord = await prisma.file.create({
        data: {
          originalName: uploadedFile.originalname,
          filename: uploadedFile.filename,
          path: uploadedFile.path,
          size: uploadedFile.size,
          mimetype: uploadedFile.mimetype,
          hash: fileHash,
          userId: req.user!.id,
          repositoryId: repository.id,
          malwareStatus: 'pending',
        },
      });

      // 🔒 SECURITY: Queue malware scan with async update - immediate response to user
      console.log(
        `🔒 Queuing security scan for repository update: ${repository.name} - processing will occur after verification`
      );

      // Queue malware scan with update comparison (async) - user gets immediate response
      malwareScanService
        .queueScanWithUpdate(fileRecord.id, repository.id, uploadedFile.path)
        .catch((error) => {
          console.error(
            `Failed to queue malware scan with update for repository ${repository.id}:`,
            error
          );
        });

      console.log(
        `📦 Repository update queued for ${repository.name} - awaiting security verification and processing`
      );

      return res.json({
        success: true,
        data: {
          message:
            'Repository update queued successfully. You will be notified when processing completes.',
          status: 'scanning',
        },
      });
    } catch (err: any) {
      console.error('Failed to update repository:', err);
      return res
        .status(500)
        .json({ success: false, error: 'Failed to update repository' });
    }
  })
);

// --- Documentation CRUD ---
// GET /api/repositories/:repoId/docs - List all documentation for a repository
router.get(
  '/:repoId/docs',
  asyncHandler(async (req: Request, res: Response) => {
    const repoId = req.params.repoId as string;
    if (!repoId)
      return res
        .status(400)
        .json({ success: false, error: 'Repository ID required' });
    const [docs, pending] = await Promise.all([
      prisma.documentation.findMany({
        where: { repositoryId: repoId },
        orderBy: { createdAt: 'asc' },
      }),
      prisma.pendingDocumentation.findMany({
        where: { repositoryId: repoId },
        orderBy: { createdAt: 'asc' },
      }),
    ]);
    return res.json({ success: true, data: { docs, pending } });
  })
);

// GET /api/repositories/:repoId/docs/:docId - Get a single documentation
router.get(
  '/:repoId/docs/:docId',
  asyncHandler(async (req: Request, res: Response) => {
    const docId = req.params.docId as string;
    if (!docId)
      return res.status(400).json({ success: false, error: 'Doc ID required' });
    const doc = await prisma.documentation.findUnique({ where: { id: docId } });
    if (!doc)
      return res.status(404).json({ success: false, error: 'Not found' });
    return res.json({ success: true, data: doc });
  })
);

// PUT /api/repositories/:repoId/docs/:docId - Update documentation
router.put(
  '/:repoId/docs/:docId',
  asyncHandler(async (req: Request, res: Response) => {
    const docId = req.params.docId as string;
    if (!docId)
      return res.status(400).json({ success: false, error: 'Doc ID required' });
    const { content, type } = req.body;
    const doc = await prisma.documentation.update({
      where: { id: docId },
      data: { content, ...(type && { type }) },
    });
    return res.json({ success: true, data: doc });
  })
);

// DELETE /api/repositories/:repoId/docs/:docId - Delete documentation
router.delete(
  '/:repoId/docs/:docId',
  asyncHandler(async (req: Request, res: Response) => {
    const docId = req.params.docId as string;
    if (!docId)
      return res.status(400).json({ success: false, error: 'Doc ID required' });
    await prisma.documentation.delete({ where: { id: docId } });
    return res.json({ success: true });
  })
);

// POST /api/repositories/:repoId/process-pending - Trigger processing for pending docs
router.post(
  '/:repoId/process-pending',
  asyncHandler(async (req: Request, res: Response) => {
    const repoId = req.params.repoId as string;
    if (!repoId)
      return res
        .status(400)
        .json({ success: false, error: 'Repository ID required' });

    console.log(
      `▶️  [API] Triggering pending docs processing for repo=${repoId}`
    );
    // Ensure repository exists
    const repo = await prisma.repository.findUnique({ where: { id: repoId } });
    if (!repo) {
      return res
        .status(404)
        .json({ success: false, error: 'Repository not found' });
    }

    // Get selected documentation types from repository metadata or use defaults
    let selectedDocTypes = ['release-notes', 'application-overview']; // Default fallback
    if (repo.metadata && typeof repo.metadata === 'object') {
      const metadata = repo.metadata as any;
      if (
        metadata.documentationTypes &&
        Array.isArray(metadata.documentationTypes)
      ) {
        selectedDocTypes = metadata.documentationTypes;
      }
    }

    // If nothing pending, enqueue selected types that don't already exist as docs or pending
    const [pendingItems, existingDocs] = await Promise.all([
      prisma.pendingDocumentation.findMany({ where: { repositoryId: repoId } }),
      prisma.documentation.findMany({
        where: { repositoryId: repoId },
        select: { type: true },
      }),
    ]);
    const existingDocTypes = new Set(existingDocs.map((d) => d.type));
    const existingPendingTypes = new Set(pendingItems.map((p) => p.type));

    if (pendingItems.length === 0) {
      const toCreate = selectedDocTypes.filter(
        (t) => !existingDocTypes.has(t) && !existingPendingTypes.has(t)
      );
      if (toCreate.length > 0) {
        console.log(
          `📝 [API] No pending found; enqueueing selected types for repo=${repoId}: ${toCreate.join(', ')}`
        );
        for (const t of toCreate) {
          await prisma.pendingDocumentation.create({
            data: { repositoryId: repoId, type: t, status: 'pending' },
          });
        }
      } else {
        console.log(
          `ℹ️ [API] All selected doc types already present (docs/pending) for repo=${repoId}`
        );
      }
    }

    documentationService
      .processPendingForRepository(repoId)
      .catch((err) => console.error('Failed to process pending docs:', err));

    return res.json({ success: true, message: 'Processing started' });
  })
);

// Legacy export endpoint - Redirects to new export service
router.get(
  '/:repoId/docs/:docId/export/:format',
  asyncHandler(async (req: Request, res: Response) => {
    const docId = req.params.docId as string;
    const format = req.params.format as string;

    return res.status(301).json({
      success: false,
      error:
        'This endpoint has been moved. Please use /api/exports/markdown/:docId or /api/exports/pdf/:docId',
      newEndpoints: {
        markdown: `/api/exports/markdown/${docId}`,
        pdf: `/api/exports/pdf/${docId}`,
      },
    });
  })
);

export default router;
