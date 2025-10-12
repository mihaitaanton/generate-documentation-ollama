import { Router, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import cookieParser from 'cookie-parser';
import { prisma } from '../config/database';
import { asyncHandler } from './requestHandler';

const router = Router();

// Attach cookie parser locally if not in app
router.use(cookieParser());

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
});

router.use(limiter);

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret';
const ACCESS_TOKEN_TTL_MIN = Number(process.env.ACCESS_TOKEN_TTL_MIN || 15);
const REFRESH_TOKEN_TTL_DAYS = Number(process.env.REFRESH_TOKEN_TTL_DAYS || 30);

function signAccessToken(user: { id: string; email: string; role: string }) {
  return jwt.sign(
    { sub: user.id, email: user.email, role: user.role },
    JWT_SECRET,
    { expiresIn: `${ACCESS_TOKEN_TTL_MIN}m` }
  );
}

function signRefreshToken() {
  return jwt.sign({ typ: 'refresh' }, JWT_SECRET, {
    expiresIn: `${REFRESH_TOKEN_TTL_DAYS}d`,
  });
}

// Helper to create session and refresh token
async function issueTokensAndSession(
  userId: string,
  email: string,
  role: string,
  req: Request
) {
  const accessToken = signAccessToken({ id: userId, email, role });
  const refreshToken = signRefreshToken();
  const refreshExpires = new Date();
  refreshExpires.setDate(refreshExpires.getDate() + REFRESH_TOKEN_TTL_DAYS);

  const sessionExpires = new Date();
  sessionExpires.setDate(sessionExpires.getDate() + REFRESH_TOKEN_TTL_DAYS);

  await prisma.$transaction([
    prisma.refreshToken.create({
      data: {
        userId,
        token: refreshToken,
        expiresAt: refreshExpires,
      },
    }),
    prisma.session.create({
      data: {
        userId,
        userAgent: req.headers['user-agent'] || null,
        ipAddress:
          (req.headers['x-forwarded-for'] as string) ||
          req.socket.remoteAddress ||
          null,
        expiresAt: sessionExpires,
      },
    }),
  ]);

  return { accessToken, refreshToken };
}

// Signup
router.post(
  '/signup',
  asyncHandler(async (req: Request, res: Response) => {
    const { email, password, name } = req.body || {};
    if (!email || !password)
      return res
        .status(400)
        .json({ success: false, error: 'Email and password required' });

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing)
      return res
        .status(409)
        .json({ success: false, error: 'Email already in use' });

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: { email, passwordHash, name },
    });

    const { accessToken, refreshToken } = await issueTokensAndSession(
      user.id,
      user.email,
      'user',
      req
    );

    res.cookie('refresh_token', refreshToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: !!process.env.PROD,
      maxAge: REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
      path: '/api/auth',
    });

    return res.status(201).json({
      success: true,
      data: {
        accessToken,
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          avatarUrl: user.avatarUrl,
        },
      },
    });
  })
);

// Login
router.post(
  '/login',
  asyncHandler(async (req: Request, res: Response) => {
    const { email, password } = req.body || {};
    if (!email || !password)
      return res
        .status(400)
        .json({ success: false, error: 'Email and password required' });

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user)
      return res
        .status(401)
        .json({ success: false, error: 'Invalid credentials' });

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid)
      return res
        .status(401)
        .json({ success: false, error: 'Invalid credentials' });

    const { accessToken, refreshToken } = await issueTokensAndSession(
      user.id,
      user.email,
      'user',
      req
    );

    res.cookie('refresh_token', refreshToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: !!process.env.PROD,
      maxAge: REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
      path: '/api/auth',
    });

    return res.json({
      success: true,
      data: {
        accessToken,
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          avatarUrl: user.avatarUrl,
        },
      },
    });
  })
);

// Refresh token
router.post(
  '/refresh',
  asyncHandler(async (req: Request, res: Response) => {
    const token = req.cookies?.refresh_token as string | undefined;
    if (!token)
      return res
        .status(401)
        .json({ success: false, error: 'No refresh token' });

    const stored = await prisma.refreshToken.findUnique({ where: { token } });
    if (!stored || stored.revoked || stored.expiresAt < new Date()) {
      return res.status(401).json({ success: false, error: 'Invalid token' });
    }

    try {
      jwt.verify(token, JWT_SECRET);
    } catch {
      return res.status(401).json({ success: false, error: 'Invalid token' });
    }

    const user = await prisma.user.findUnique({ where: { id: stored.userId } });
    if (!user)
      return res.status(401).json({ success: false, error: 'Invalid token' });

    const accessToken = signAccessToken({
      id: user.id,
      email: user.email,
      role: 'user',
    });

    return res.json({ success: true, data: { accessToken } });
  })
);

// Logout: revoke refresh cookie
router.post(
  '/logout',
  asyncHandler(async (req: Request, res: Response) => {
    const token = req.cookies?.refresh_token as string | undefined;
    if (token) {
      await prisma.refreshToken
        .update({
          where: { token },
          data: { revoked: true },
        })
        .catch(() => undefined);
    }
    res.clearCookie('refresh_token', { path: '/api/auth' });
    return res.json({ success: true, data: { message: 'Logged out' } });
  })
);

// Password reset request
router.post(
  '/password/request-reset',
  asyncHandler(async (req: Request, res: Response) => {
    const { email } = req.body || {};
    if (!email)
      return res
        .status(400)
        .json({ success: false, error: 'Email is required' });
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) return res.json({ success: true, data: { sent: true } });

    const token = signRefreshToken();
    const expiresAt = new Date(Date.now() + 1000 * 60 * 60); // 1h
    await prisma.passwordResetToken.create({
      data: { userId: user.id, token, expiresAt },
    });
    // TODO: send email via provider
    return res.json({ success: true, data: { sent: true } });
  })
);

// Password reset confirm
router.post(
  '/password/reset',
  asyncHandler(async (req: Request, res: Response) => {
    const { token, password } = req.body || {};
    if (!token || !password)
      return res
        .status(400)
        .json({ success: false, error: 'Token and password required' });

    const stored = await prisma.passwordResetToken.findUnique({
      where: { token },
    });
    if (!stored || stored.used || stored.expiresAt < new Date()) {
      return res.status(400).json({ success: false, error: 'Invalid token' });
    }
    const passwordHash = await bcrypt.hash(password, 10);
    await prisma.user.update({
      where: { id: stored.userId },
      data: { passwordHash },
    });
    await prisma.passwordResetToken.update({
      where: { token },
      data: { used: true },
    });

    // Send notification for password reset
    try {
      const {
        NotificationService,
      } = require('../services/notificationService');
      await NotificationService.notifyProfileUpdated(stored.userId, 'password');
    } catch (notificationError) {
      console.error(
        'Failed to send password reset notification:',
        notificationError
      );
    }

    return res.json({ success: true, data: { reset: true } });
  })
);

export default router;
