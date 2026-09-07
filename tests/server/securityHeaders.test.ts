import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/server/app.js';
import { getDatabase, closeDatabase } from '../../src/server/db/index.js';

describe('Security Headers and CORS Configuration', () => {
  beforeEach(() => {
    getDatabase(':memory:');
  });

  afterEach(() => {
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

  it('allows requests with origin when ALLOWED_ORIGINS is not set (homelab default)', async () => {
    const app = createApp();
    const res = await request(app)
      .get('/api/health')
      .set('Origin', 'http://192.168.1.50:3000');

    expect(res.status).toBe(200);
    expect(res.header['access-control-allow-origin']).toBe('http://192.168.1.50:3000');
  });
});
