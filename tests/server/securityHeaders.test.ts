import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/server/app.js';
import { getDatabase, closeDatabase } from '../../src/server/db/index.js';

describe('Security Headers and CORS Configuration', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
    getDatabase(':memory:');
  });

  afterEach(() => {
    process.env = originalEnv;
    closeDatabase();
  });

  it('includes standard security headers in HTTP responses', async () => {
    const app = createApp();
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.header['x-content-type-options']).toBe('nosniff');
    expect(res.header['x-frame-options']).toBe('SAMEORIGIN');
    expect(res.header['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(res.header['x-xss-protection']).toBe('0');
  });

  it('rejects untrusted external origin when not in allowed list', async () => {
    process.env.ALLOWED_ORIGINS = 'http://localhost:3000,https://my-pantry.home';
    const app = createApp();
    const res = await request(app)
      .get('/api/health')
      .set('Origin', 'https://evil-attacker.com');

    expect(res.status).toBe(200);
    expect(res.header['access-control-allow-origin']).toBeUndefined();
  });

  it('allows explicitly configured origin with credentials in allowed list', async () => {
    process.env.ALLOWED_ORIGINS = 'http://localhost:3000,https://my-pantry.home';
    const app = createApp();
    const res = await request(app)
      .get('/api/health')
      .set('Origin', 'https://my-pantry.home');

    expect(res.status).toBe(200);
    expect(res.header['access-control-allow-origin']).toBe('https://my-pantry.home');
    expect(res.header['access-control-allow-credentials']).toBe('true');
  });
});
