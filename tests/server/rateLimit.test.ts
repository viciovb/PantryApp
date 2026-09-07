import { describe, it, expect, beforeEach } from 'vitest';
import express from 'express';
import request from 'supertest';
import { createRateLimiter, resetRateLimits } from '../../src/server/middleware/rateLimit.js';

describe('Rate Limiting Middleware', () => {
  beforeEach(() => {
    resetRateLimits();
  });

  it('allows requests within limit and blocks requests exceeding limit with 429 when enforced', async () => {
    const app = express();
    const limiter = createRateLimiter({
      windowMs: 60 * 1000,
      max: 3,
      message: 'Rate limit exceeded for test',
      enforceInTest: true,
      keyGenerator: () => 'test-client-ip'
    });

    app.get('/test-limit', limiter, (_req, res) => {
      res.json({ ok: true });
    });

    // Request 1: OK
    const res1 = await request(app).get('/test-limit');
    expect(res1.status).toBe(200);
    expect(res1.header['x-ratelimit-remaining']).toBe('2');

    // Request 2: OK
    const res2 = await request(app).get('/test-limit');
    expect(res2.status).toBe(200);
    expect(res2.header['x-ratelimit-remaining']).toBe('1');

    // Request 3: OK
    const res3 = await request(app).get('/test-limit');
    expect(res3.status).toBe(200);
    expect(res3.header['x-ratelimit-remaining']).toBe('0');

    // Request 4: Blocked with 429
    const res4 = await request(app).get('/test-limit');
    expect(res4.status).toBe(429);
    expect(res4.body.error).toBe('Rate limit exceeded for test');
    expect(res4.header['retry-after']).toBeDefined();

    // After resetRateLimits(), it should allow requests again
    resetRateLimits();
    const res5 = await request(app).get('/test-limit');
    expect(res5.status).toBe(200);
  });

  it('skips rate limiter by default in test environment unless enforceInTest or x-enforce-rate-limit is true', async () => {
    const app = express();
    const limiter = createRateLimiter({
      windowMs: 60 * 1000,
      max: 1,
      enforceInTest: false,
      keyGenerator: () => 'test-client-default-skip'
    });

    app.get('/test-skip', limiter, (_req, res) => {
      res.json({ ok: true });
    });

    // Without enforceInTest, multiple requests succeed in test mode
    const res1 = await request(app).get('/test-skip');
    expect(res1.status).toBe(200);

    const res2 = await request(app).get('/test-skip');
    expect(res2.status).toBe(200);

    // With x-enforce-rate-limit: true, it enforces the limit
    const res3 = await request(app)
      .get('/test-skip')
      .set('x-enforce-rate-limit', 'true');
    expect(res3.status).toBe(200);

    const res4 = await request(app)
      .get('/test-skip')
      .set('x-enforce-rate-limit', 'true');
    expect(res4.status).toBe(429);
  });
});
