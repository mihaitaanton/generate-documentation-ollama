import { prisma } from '../config/database';
import { documentationService } from '../services/documentationService';
import { getIO } from '../services/socketService';

let isRunning = false;
const attemptCounts = new Map<string, number>();
const nextReadyAt = new Map<string, number>();

const MAX_ATTEMPTS = Number(process.env.DOC_WORKER_RETRY_MAX || 3);
const BASE_DELAY_MS = Number(process.env.DOC_WORKER_RETRY_DELAY_MS || 5000);

export async function startDocWorker(intervalMs = 5000) {
  if (isRunning) return;
  isRunning = true;

  async function tick() {
    try {
      // Find next pending item
      const next = await prisma.pendingDocumentation.findFirst({
        where: { status: 'pending' },
        orderBy: { createdAt: 'asc' },
      });
      if (next) {
        const notReadyUntil = nextReadyAt.get(next.id) || 0;
        const now = Date.now();
        if (now < notReadyUntil) {
          // Skip until backoff passes
          return;
        }

        console.log(
          `🕒 [DocWorker] Picked pendingId=${next.id} type=${next.type} repo=${next.repositoryId}`
        );
        try {
          getIO().emit('docs:picked', {
            pendingId: next.id,
            repositoryId: next.repositoryId,
            type: next.type,
            time: new Date().toISOString(),
          });
        } catch {}

        try {
          await documentationService.processSingle(next.id);
          attemptCounts.delete(next.id);
          nextReadyAt.delete(next.id);
        } catch (err) {
          const prev = attemptCounts.get(next.id) || 0;
          const attempt = prev + 1;
          attemptCounts.set(next.id, attempt);
          if (attempt < MAX_ATTEMPTS) {
            const delay = BASE_DELAY_MS * Math.pow(2, attempt - 1);
            nextReadyAt.set(next.id, Date.now() + delay);
            console.warn(
              `↩️  [DocWorker] Retry scheduled for pendingId=${next.id} in ${delay}ms (attempt ${attempt}/${MAX_ATTEMPTS - 1})`
            );
            // Reset status to pending to retry later
            await prisma.pendingDocumentation.update({
              where: { id: next.id },
              data: { status: 'pending' },
            });
          } else {
            console.error(
              `🛑 [DocWorker] Max attempts reached for pendingId=${next.id}. Marking failed.`
            );
            await prisma.pendingDocumentation.update({
              where: { id: next.id },
              data: { status: 'failed' },
            });
            try {
              getIO().emit('docs:status', {
                pendingId: next.id,
                repositoryId: next.repositoryId,
                type: next.type,
                status: 'failed',
                attempts: attempt,
                time: new Date().toISOString(),
              });
            } catch {}
          }
        }
      } else {
        // Uncomment if you want more verbose logs
        // console.log('🕒 [DocWorker] No pending items');
      }
    } catch (err) {
      // Log and continue
      console.error('DocWorker error:', err);
    } finally {
      setTimeout(tick, intervalMs);
    }
  }

  tick();
}
