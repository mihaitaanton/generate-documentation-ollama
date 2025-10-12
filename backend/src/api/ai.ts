import { Router, Request, Response } from 'express';
import { asyncHandler } from './requestHandler';

const router = Router();

// GET /api/ai/health - Check connectivity to AI provider (Ollama)
router.get(
  '/health',
  asyncHandler(async (req: Request, res: Response) => {
    const baseUrl = (
      process.env.OLLAMA_BASE_URL || 'http://localhost:11434'
    ).replace(/\/$/, '');
    const url = `${baseUrl}/api/tags`;

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 4000);
      const resp = await fetch(url, {
        method: 'GET',
        signal: controller.signal,
      }).catch((e: any) => {
        throw e;
      });
      clearTimeout(timeout);

      if (!resp || !resp.ok) {
        return res
          .status(503)
          .json({
            success: false,
            data: { status: 'UNAVAILABLE' },
            error: 'AI service not responding',
          });
      }

      return res.json({ success: true, data: { status: 'OK' } });
    } catch (err: any) {
      return res
        .status(503)
        .json({
          success: false,
          data: { status: 'UNAVAILABLE' },
          error: err?.message || 'AI health check failed',
        });
    }
  })
);

export default router;
