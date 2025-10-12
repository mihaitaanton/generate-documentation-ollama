import express from 'express';
import multer from 'multer';
import path from 'path';
import crypto from 'crypto';
import { prisma } from '../config/database';
import { fileService } from '../services/fileService';
import { malwareScanService } from '../services/malwareScanService';
import { NotificationService } from '../services/notificationService';
import { requireAuth } from '../middleware/auth';
import fs from 'fs/promises';

const router = express.Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: async (req, file, cb) => {
    const uploadDir = path.resolve(process.cwd(), '../user-uploads');
    try {
      await fs.mkdir(uploadDir, { recursive: true });
      cb(null, uploadDir);
    } catch (error) {
      cb(error instanceof Error ? error : new Error(String(error)), uploadDir);
    }
  },
  filename: (req, file, cb) => {
    // Generate unique filename with timestamp and random string
    const timestamp = Date.now();
    const randomString = crypto.randomBytes(8).toString('hex');
    const extension = path.extname(file.originalname);
    const filename = `${timestamp}-${randomString}${extension}`;
    cb(null, filename);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: 100 * 1024 * 1024, // 100MB default limit
    files: 10, // Maximum 10 files per request
  },
  fileFilter: (req, file, cb) => {
    // Allow common file types
    const allowedTypes = [
      'application/zip',
      'application/x-zip-compressed',
      'text/plain',
      'text/markdown',
      'application/pdf',
      'image/jpeg',
      'image/jpg',
      'image/png',
      'image/gif',
      'application/json',
      'text/javascript',
      'application/javascript',
      'text/typescript',
      'text/css',
      'text/html',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ];

    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      // Also check by file extension as fallback
      const extension = path.extname(file.originalname).toLowerCase();
      const allowedExtensions = [
        '.zip',
        '.txt',
        '.md',
        '.markdown',
        '.pdf',
        '.jpg',
        '.jpeg',
        '.png',
        '.gif',
        '.json',
        '.js',
        '.jsx',
        '.ts',
        '.tsx',
        '.css',
        '.html',
        '.doc',
        '.docx',
        '.xls',
        '.xlsx',
        '.py',
        '.java',
        '.cpp',
        '.c',
        '.h',
        '.xml',
        '.yml',
        '.yaml',
      ];

      if (allowedExtensions.includes(extension)) {
        cb(null, true);
      } else {
        cb(new Error(`File type not supported: ${file.mimetype}`));
      }
    }
  },
});

// Calculate file hash
async function calculateFileHash(filePath: string): Promise<string> {
  const data = await fs.readFile(filePath);
  return crypto.createHash('sha256').update(data).digest('hex');
}

// Upload single or multiple files
router.post(
  '/upload',
  requireAuth,
  upload.array('files', 10),
  async (req, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: 'Authentication required',
        });
      }

      const files = req.files as Express.Multer.File[];
      const userId = req.user.id;
      const repositoryId = req.body.repositoryId;

      if (!files || files.length === 0) {
        return res.status(400).json({
          success: false,
          error: 'No files provided',
        });
      }

      // Check user's upload limit
      const user = await prisma.user.findUnique({
        where: { id: userId },
      });

      if (!user) {
        return res.status(404).json({
          success: false,
          error: 'User not found',
        });
      }

      // Validate file sizes against user limit
      for (const file of files) {
        if (file.size > user.maxUploadSize) {
          // Clean up uploaded file
          await fs.unlink(file.path).catch(() => {});
          return res.status(400).json({
            success: false,
            error: `File "${file.originalname}" exceeds upload limit of ${Math.round(user.maxUploadSize / (1024 * 1024))}MB`,
          });
        }
      }

      // Process each file
      const uploadedFiles = [];

      for (const file of files) {
        try {
          // Calculate file hash
          const hash = await calculateFileHash(file.path);

          // Check for existing file with same hash (deduplication)
          const existingFile = await prisma.file.findFirst({
            where: {
              hash,
              userId,
            },
          });

          let dbFile;

          if (existingFile) {
            // Create new version of existing file
            dbFile = await prisma.file.create({
              data: {
                originalName: file.originalname,
                filename: file.filename,
                path: file.path,
                size: file.size,
                mimetype: file.mimetype,
                hash,
                version: existingFile.version + 1,
                parentFileId: existingFile.id,
                userId,
                repositoryId: repositoryId || null,
                malwareStatus: 'pending',
              },
            });

            // Update parent file to point to new version
            await prisma.file.update({
              where: { id: existingFile.id },
              data: { updatedAt: new Date() },
            });
          } else {
            // Create new file record
            dbFile = await prisma.file.create({
              data: {
                originalName: file.originalname,
                filename: file.filename,
                path: file.path,
                size: file.size,
                mimetype: file.mimetype,
                hash,
                version: 1,
                userId,
                repositoryId: repositoryId || null,
                malwareStatus: 'pending',
              },
            });
          }

          uploadedFiles.push({
            id: dbFile.id,
            originalName: dbFile.originalName,
            filename: dbFile.filename,
            size: dbFile.size,
            mimetype: dbFile.mimetype,
            version: dbFile.version,
            url: `/static/uploads/${dbFile.filename}`,
            malwareStatus: dbFile.malwareStatus,
            createdAt: dbFile.createdAt,
          });

          // Queue malware scan (async)
          malwareScanService.queueScan(dbFile.id).catch((error) => {
            console.error(
              `Failed to queue malware scan for file ${dbFile.id}:`,
              error
            );
          });

          // Create notification
          await NotificationService.createNotification({
            userId,
            type: 'FILE_UPLOADED',
            title: 'File Uploaded',
            message: `File "${file.originalname}" has been uploaded successfully`,
            repositoryId: repositoryId || undefined,
          });
        } catch (fileError) {
          console.error(
            `Failed to process file ${file.originalname}:`,
            fileError
          );
          // Clean up uploaded file
          await fs.unlink(file.path).catch(() => {});
          throw fileError;
        }
      }

      return res.status(201).json({
        success: true,
        data: {
          files: uploadedFiles,
          count: uploadedFiles.length,
        },
      });
    } catch (error) {
      console.error('File upload error:', error);

      // Clean up uploaded files on error
      if (req.files) {
        const files = req.files as Express.Multer.File[];
        for (const file of files) {
          await fs.unlink(file.path).catch(() => {});
        }
      }

      return res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : 'File upload failed',
      });
    }
  }
);

// Get user files
router.get('/', requireAuth, async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required',
      });
    }

    const userId = req.user.id;
    const { repositoryId, limit = 50, offset = 0 } = req.query;

    const whereClause: any = { userId };
    if (repositoryId) {
      whereClause.repositoryId = repositoryId as string;
    }

    const files = await prisma.file.findMany({
      where: whereClause,
      orderBy: { createdAt: 'desc' },
      take: parseInt(limit as string),
      skip: parseInt(offset as string),
      include: {
        repository: {
          select: { id: true, name: true },
        },
        versions: {
          select: { id: true, version: true, createdAt: true },
        },
      },
    });

    const formattedFiles = files.map((file) => ({
      id: file.id,
      originalName: file.originalName,
      filename: file.filename,
      size: file.size,
      mimetype: file.mimetype,
      version: file.version,
      url: `/static/uploads/${file.filename}`,
      malwareStatus: file.malwareStatus,
      repository: file.repository,
      versions: file.versions,
      createdAt: file.createdAt,
      updatedAt: file.updatedAt,
    }));

    return res.json({
      success: true,
      data: formattedFiles,
    });
  } catch (error) {
    console.error('Get files error:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to fetch files',
    });
  }
});

// Get file by ID
router.get('/:id', requireAuth, async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required',
      });
    }

    const { id } = req.params;
    
    if (!id) {
      return res.status(400).json({
        success: false,
        error: 'File ID is required',
      });
    }
    
    const userId = req.user.id;

    const file = await prisma.file.findFirst({
      where: {
        id: id,
        userId: userId, // Ensure user can only access their own files
      },
      include: {
        repository: {
          select: { id: true, name: true },
        },
        parentFile: {
          select: { id: true, originalName: true, version: true },
        },
        versions: {
          select: { id: true, version: true, createdAt: true },
          orderBy: { version: 'desc' },
        },
      },
    });

    if (!file) {
      return res.status(404).json({
        success: false,
        error: 'File not found',
      });
    }

    return res.json({
      success: true,
      data: {
        id: file.id,
        originalName: file.originalName,
        filename: file.filename,
        size: file.size,
        mimetype: file.mimetype,
        version: file.version,
        url: `/static/uploads/${file.filename}`,
        malwareStatus: file.malwareStatus,
        malwareInfo: file.malwareInfo,
        repository: file.repository,
        parentFile: file.parentFile,
        versions: file.versions,
        createdAt: file.createdAt,
        updatedAt: file.updatedAt,
        expiresAt: file.expiresAt,
      },
    });
  } catch (error) {
    console.error('Get file error:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to fetch file',
    });
  }
});

// Delete file
router.delete('/:id', requireAuth, async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required',
      });
    }

    const { id } = req.params;
    
    if (!id) {
      return res.status(400).json({
        success: false,
        error: 'File ID is required',
      });
    }
    
    const userId = req.user.id;

    const file = await prisma.file.findFirst({
      where: {
        id: id,
        userId: userId, // Ensure user can only delete their own files
      },
    });

    if (!file) {
      return res.status(404).json({
        success: false,
        error: 'File not found',
      });
    }

    // Delete file from filesystem
    try {
      await fs.unlink(file.path);
    } catch (fsError) {
      console.error(
        `Failed to delete file from filesystem: ${file.path}`,
        fsError
      );
      // Continue with database deletion even if file deletion fails
    }

    // Delete from database
    await prisma.file.delete({
      where: { id: id },
    });

    // Create notification
    await NotificationService.createNotification({
      userId,
      type: 'FILE_CLEANUP_COMPLETED',
      title: 'File Deleted',
      message: `File "${file.originalName}" has been deleted`,
      ...(file.repositoryId && { repositoryId: file.repositoryId }),
    });

    return res.json({
      success: true,
      message: 'File deleted successfully',
    });
  } catch (error) {
    console.error('Delete file error:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to delete file',
    });
  }
});

// Get file versions
router.get('/:id/versions', requireAuth, async (req, res) => {
  try {
    const { id } = req.params;
    
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required',
      });
    }
    
    if (!id) {
      return res.status(400).json({
        success: false,
        error: 'File ID is required',
      });
    }

    const userId = req.user.id;

    // First verify the user owns this file
    const file = await prisma.file.findFirst({
      where: { 
        id: id,
        userId: userId 
      },
    });

    if (!file) {
      return res.status(404).json({
        success: false,
        error: 'File not found',
      });
    }

    // Get all versions (including this file and its versions)
    const versions = await prisma.file.findMany({
      where: {
        OR: [
          { id: file.id },
          { parentFileId: file.id },
          { parentFileId: file.parentFileId },
          ...(file.parentFileId ? [{ id: file.parentFileId }] : []),
        ],
      },
      orderBy: { version: 'desc' },
      include: {
        repository: {
          select: { id: true, name: true },
        },
      },
    });

    const formattedVersions = versions.map((version) => ({
      id: version.id,
      originalName: version.originalName,
      filename: version.filename,
      size: version.size,
      mimetype: version.mimetype,
      version: version.version,
      url: `/static/uploads/${version.filename}`,
      malwareStatus: version.malwareStatus,
      repository: version.repository,
      createdAt: version.createdAt,
      updatedAt: version.updatedAt,
    }));

    return res.json({
      success: true,
      data: formattedVersions,
    });
  } catch (error) {
    console.error('Get file versions error:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to fetch file versions',
    });
  }
});

export default router;
