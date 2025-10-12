import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import { prisma } from '../config/database';
import { requireAuth } from '../middleware/auth';
import { asyncHandler } from './requestHandler';
import { NotificationService } from '../services/notificationService';
import bcrypt from 'bcryptjs';

const router = Router();

// Avatar upload setup
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadsDir = path.resolve(process.cwd(), '../user-uploads');
    cb(null, uploadsDir);
  },
  filename: (_req, file, cb) => {
    const timestamp = Date.now();
    const sanitizedName = file.originalname.replace(/[^a-zA-Z0-9.-]/g, '_');
    cb(null, `${timestamp}_${sanitizedName}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (/^image\/(png|jpe?g|gif|webp)$/.test(file.mimetype)) cb(null, true);
    else cb(new Error('Invalid file type'));
  },
});

// Get current user profile
router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!user)
      return res.status(404).json({ success: false, error: 'Not found' });
    return res.json({
      success: true,
      data: {
        id: user.id,
        email: user.email,
        name: user.name,
        avatarUrl: user.avatarUrl,
        maxUploadSize: user.maxUploadSize,
      },
    });
  })
);

// Update profile
router.put(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { name, email } = req.body || {};
    const data: any = {};
    if (typeof name !== 'undefined') data.name = name;
    if (typeof email !== 'undefined') data.email = email;
    const updated = await prisma.user.update({
      where: { id: req.user!.id },
      data,
    });

    // Send notifications for profile updates
    try {
      const userId = req.user!.id;
      if (typeof name !== 'undefined') {
        await NotificationService.notifyProfileUpdated(userId, 'name');
      }
      if (typeof email !== 'undefined') {
        await NotificationService.notifyProfileUpdated(userId, 'email');
      }
    } catch (notificationError) {
      console.error(
        'Failed to send profile update notification:',
        notificationError
      );
    }

    return res.json({
      success: true,
      data: {
        id: updated.id,
        email: updated.email,
        name: updated.name,
        avatarUrl: updated.avatarUrl,
      },
    });
  })
);

// Upload avatar
router.post(
  '/me/avatar',
  requireAuth,
  upload.single('avatar'),
  asyncHandler(async (req, res) => {
    const file = req.file;
    if (!file)
      return res.status(400).json({ success: false, error: 'No file' });
    const relative = `/static/uploads/${path.basename(file.path)}`;
    const updated = await prisma.user.update({
      where: { id: req.user!.id },
      data: { avatarUrl: relative },
    });
    return res.json({
      success: true,
      data: {
        id: updated.id,
        email: updated.email,
        name: updated.name,
        avatarUrl: updated.avatarUrl,
      },
    });
  })
);

// Change password
router.post(
  '/me/password',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = req.body || {};
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ success: false, error: 'Missing fields' });
    }
    const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!user)
      return res.status(404).json({ success: false, error: 'Not found' });
    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid)
      return res
        .status(400)
        .json({ success: false, error: 'Current password is incorrect' });
    const hash = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: hash },
    });

    // Send notification for password change
    try {
      await NotificationService.notifyProfileUpdated(user.id, 'password');
    } catch (notificationError) {
      console.error(
        'Failed to send password change notification:',
        notificationError
      );
    }

    return res.json({ success: true, data: { changed: true } });
  })
);

// Get upload limits (public endpoint for displaying to users)
router.get(
  '/upload-limits',
  asyncHandler(async (req, res) => {
    const defaultLimit = 10 * 1024 * 1024; // 10MB default
    const maxLimit = 100 * 1024 * 1024; // 100MB max for unauthenticated users

    return res.json({
      success: true,
      data: {
        defaultLimitBytes: defaultLimit,
        defaultLimitMB: Math.round((defaultLimit / (1024 * 1024)) * 100) / 100,
        maxLimitBytes: maxLimit,
        maxLimitMB: Math.round((maxLimit / (1024 * 1024)) * 100) / 100,
      },
    });
  })
);

export default router;
