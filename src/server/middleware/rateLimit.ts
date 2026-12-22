import crypto from 'crypto';
import { Request, Response, NextFunction } from 'express';
import { prisma } from '../../db/prisma';

interface RateLimitOptions {
  bucket: string;
  windowMs: number;
  maxRequests: number;
  message?: string;
}

interface LocalWindowEntry {
  count: number;
  resetAt: number;
}

// Fast local cache avoids hammering Firestore twice per request while Firestore coordinates across instances
const memoryWindows = new Map<string, LocalWindowEntry>();

function hashKey(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex').slice(0, 32);
}

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

export function createDistributedRateLimiter(options: RateLimitOptions) {
  const {
    bucket,
    windowMs,
    maxRequests,
    message = 'Too many attempts. Please wait a few minutes and try again.',
  } = options;

  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const ip = getClientIp(req);
      const docId = `rl_${bucket}_${hashKey(ip)}`;
      const now = Date.now();
      const windowBucket = Math.floor(now / windowMs);
      const windowEnd = (windowBucket + 1) * windowMs;

      // Fast local check first
      const memKey = `${docId}_${windowBucket}`;
      const memExisting = memoryWindows.get(memKey);
      if (memExisting && memExisting.count >= maxRequests && memExisting.resetAt > now) {
        const retryAfterSec = Math.max(1, Math.ceil((memExisting.resetAt - now) / 1000));
        res.setHeader('Retry-After', String(retryAfterSec));
        return res.status(429).json({
          success: false,
          code: 'RATE_LIMITED',
          message,
        });
      }

      // Clean occasional expired memory keys
      if (memoryWindows.size > 500) {
        for (const [k, v] of memoryWindows.entries()) {
          if (v.resetAt <= now) memoryWindows.delete(k);
        }
      }

      let currentCount = 1;
      try {
        const record = await prisma.rateLimit.findUnique({ where: { id: docId } });
        if (record && Number(record.windowBucket) === windowBucket) {
          currentCount = (Number(record.count) || 0) + 1;
          await prisma.rateLimit.update({
            where: { id: docId },
            data: {
              count: currentCount,
              expiresAt: new Date(windowEnd).toISOString(),
            },
          });
        } else {
          currentCount = 1;
          await prisma.rateLimit.upsert({
            where: { id: docId },
            update: {
              bucket,
              windowBucket,
              count: 1,
              expiresAt: new Date(windowEnd).toISOString(),
            },
            create: {
              id: docId,
              bucket,
              windowBucket,
              count: 1,
              expiresAt: new Date(windowEnd).toISOString(),
            },
          });
        }
      } catch {
        // Resilient fallback to in-memory counter if rate-limit store transiently errors
        currentCount = (memExisting?.count || 0) + 1;
      }

      memoryWindows.set(memKey, { count: currentCount, resetAt: windowEnd });

      res.setHeader('X-RateLimit-Limit', String(maxRequests));
      res.setHeader('X-RateLimit-Remaining', String(Math.max(0, maxRequests - currentCount)));

      if (currentCount > maxRequests) {
        const retryAfterSec = Math.max(1, Math.ceil((windowEnd - now) / 1000));
        res.setHeader('Retry-After', String(retryAfterSec));
        return res.status(429).json({
          success: false,
          code: 'RATE_LIMITED',
          message,
        });
      }

      next();
    } catch {
      next();
    }
  };
}
