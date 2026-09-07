import { Request, Response, NextFunction } from 'express';

interface RateLimitRecord {
  count: number;
  resetTime: number;
}

export interface RateLimitOptions {
  windowMs: number;
  max: number;
  message?: string;
  keyGenerator?: (req: Request) => string;
  enforceInTest?: boolean;
}

const allLimiters: Array<Map<string, RateLimitRecord>> = [];

export function resetRateLimits(): void {
  for (const limiterMap of allLimiters) {
    limiterMap.clear();
  }
}

export function createRateLimiter(options: RateLimitOptions) {
  const {
    windowMs,
    max,
    message = 'Too many requests, please try again later.',
    enforceInTest = false,
    keyGenerator = (req: Request) => {
      const forwarded = req.headers['x-forwarded-for'];
      if (typeof forwarded === 'string') {
        return forwarded.split(',')[0].trim();
      }
      return req.ip || req.socket.remoteAddress || 'unknown';
    }
  } = options;

  const hits = new Map<string, RateLimitRecord>();
  allLimiters.push(hits);

  // Periodically sweep expired records to prevent unbounded memory growth
  const cleanupInterval = setInterval(() => {
    const now = Date.now();
    for (const [key, record] of hits.entries()) {
      if (record.resetTime <= now) {
        hits.delete(key);
      }
    }
  }, Math.max(windowMs, 60_000));
  cleanupInterval.unref();

  return (req: Request, res: Response, next: NextFunction): void => {
    // In test environment, allow skipping unless explicitly enforced
    if (process.env.NODE_ENV === 'test' && !enforceInTest && req.headers['x-enforce-rate-limit'] !== 'true') {
      return next();
    }

    const now = Date.now();
    const key = keyGenerator(req);
    const existing = hits.get(key);

    if (!existing || existing.resetTime <= now) {
      hits.set(key, { count: 1, resetTime: now + windowMs });
      res.setHeader('X-RateLimit-Limit', max);
      res.setHeader('X-RateLimit-Remaining', max - 1);
      res.setHeader('X-RateLimit-Reset', Math.ceil((now + windowMs) / 1000));
      return next();
    }

    if (existing.count >= max) {
      const retryAfterSec = Math.max(1, Math.ceil((existing.resetTime - now) / 1000));
      res.setHeader('Retry-After', retryAfterSec);
      res.setHeader('X-RateLimit-Limit', max);
      res.setHeader('X-RateLimit-Remaining', 0);
      res.setHeader('X-RateLimit-Reset', Math.ceil(existing.resetTime / 1000));
      res.status(429).json({ error: message, retryAfter: retryAfterSec });
      return;
    }

    existing.count += 1;
    res.setHeader('X-RateLimit-Limit', max);
    res.setHeader('X-RateLimit-Remaining', Math.max(0, max - existing.count));
    res.setHeader('X-RateLimit-Reset', Math.ceil(existing.resetTime / 1000));
    next();
  };
}

// 1. Login & MFA rate limiter: 10 attempts per minute per IP
export const authRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 10,
  message: 'Too many authentication attempts. Please wait 1 minute before trying again.'
});

// 2. Password reset request limiter: 5 requests per 15 minutes per IP
export const forgotPasswordRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: 'Too many password reset requests. Please wait 15 minutes before requesting another link.'
});
