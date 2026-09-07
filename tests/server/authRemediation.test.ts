import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/server/app.js';
import { getDatabase, closeDatabase } from '../../src/server/db/index.js';
import { setSetting, getSetting } from '../../src/server/db/settings.js';
import { sendPasswordResetEmail } from '../../src/server/services/emailService.js';
import nodemailer from 'nodemailer';

describe('Security Hardening & Remediation Verification', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
    getDatabase(':memory:');
    vi.restoreAllMocks();
  });

  afterEach(() => {
    process.env = originalEnv;
    closeDatabase();
  });

  it('enforces minimum 8-character password on /setup-initial and /users', async () => {
    const app = createApp();

    // 1. Weak primary password in setup-initial -> 400
    const weakPrimary = await request(app)
      .post('/api/auth/setup-initial')
      .send({
        primaryUser: {
          username: 'admin',
          password: '123' // too short
        }
      });
    expect(weakPrimary.status).toBe(400);
    expect(weakPrimary.body.error).toMatch(/password must be at least 8 characters/i);

    // 2. Weak secondary password in setup-initial -> 400
    const weakSec = await request(app)
      .post('/api/auth/setup-initial')
      .send({
        primaryUser: {
          username: 'admin',
          password: 'ValidPassword123!'
        },
        secondaryUser: {
          username: 'member',
          password: 'short'
        }
      });
    expect(weakSec.status).toBe(400);
    expect(weakSec.body.error).toMatch(/password must be at least 8 characters/i);

    // 3. Valid setup-initial -> 201 and sets httpOnly session cookie
    const validSetup = await request(app)
      .post('/api/auth/setup-initial')
      .send({
        primaryUser: {
          username: 'admin',
          password: 'ValidPassword123!'
        }
      });
    expect(validSetup.status).toBe(201);
    expect(validSetup.header['set-cookie']).toBeDefined();
    const cookieStr = validSetup.header['set-cookie'][0];
    expect(cookieStr).toContain('session_token=');
    expect(cookieStr).toContain('HttpOnly');
    expect(cookieStr).toContain('SameSite=Lax');

    const adminToken = validSetup.body.token;

    // 4. Admin creating user with weak password -> 400
    const weakNewUser = await request(app)
      .post('/api/auth/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        username: 'newbie',
        password: '123'
      });
    expect(weakNewUser.status).toBe(400);
    expect(weakNewUser.body.error).toMatch(/password must be at least 8 characters/i);
  });

  it('rejects access to protected routes in production when user count is 0', async () => {
    process.env.NODE_ENV = 'production';
    const app = createApp();

    const resItems = await request(app).get('/api/items');
    expect(resItems.status).toBe(401);
    expect(resItems.body.setupRequired).toBe(true);

    const resSettings = await request(app).get('/api/settings');
    expect(resSettings.status).toBe(401);
    expect(resSettings.body.setupRequired).toBe(true);
  });

  it('clears httpOnly cookie on logout', async () => {
    const app = createApp();
    const setupRes = await request(app)
      .post('/api/auth/setup-initial')
      .send({
        primaryUser: {
          username: 'admin',
          password: 'ValidPassword123!'
        }
      });
    const token = setupRes.body.token;

    const logoutRes = await request(app)
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${token}`);

    expect(logoutRes.status).toBe(200);
    const cookies = logoutRes.header['set-cookie'];
    expect(cookies).toBeDefined();
    expect(cookies[0]).toMatch(/session_token=;/);
  });

  it('masks sensitive secrets on GET /api/settings and ignores unknown keys on PUT', async () => {
    const app = createApp();
    const setupRes = await request(app)
      .post('/api/auth/setup-initial')
      .send({
        primaryUser: {
          username: 'admin',
          password: 'ValidPassword123!'
        }
      });
    const token = setupRes.body.token;

    // Set real secrets
    setSetting('smtp_pass', 'SuperSecretEmailPassword123');
    setSetting('telegram_bot_token', '123456789:ABCdefGHIjklMNOpqrsTUVwxyz');
    setSetting('gemini_api_key', 'AIzaSySecretGeminiKey45678');

    // GET /api/settings should mask them
    const getRes = await request(app)
      .get('/api/settings')
      .set('Authorization', `Bearer ${token}`);

    expect(getRes.status).toBe(200);
    expect(getRes.body.smtp_pass).toBe('••••••••');
    expect(getRes.body.telegram_bot_token).toContain('••••••••');
    expect(getRes.body.telegram_bot_token).not.toBe('123456789:ABCdefGHIjklMNOpqrsTUVwxyz');
    expect(getRes.body.gemini_api_key).toContain('••••••••');

    // PUT /api/settings: sending back masked secrets does not overwrite the real DB value
    const putRes = await request(app)
      .put('/api/settings')
      .set('Authorization', `Bearer ${token}`)
      .send({
        smtp_pass: '••••••••',
        unauthorized_key: 'hacked_val',
        default_low_stock_threshold: '3'
      });

    expect(putRes.status).toBe(200);
    expect(getSetting('smtp_pass')).toBe('SuperSecretEmailPassword123');
    expect(getSetting('unauthorized_key')).toBeNull();
    expect(getSetting('default_low_stock_threshold')).toBe('3');
  });

  it('escapes username in password reset email to prevent HTML injection', async () => {
    const mockSendMail = vi.fn().mockResolvedValue({ messageId: 'msg-escape-123' });
    vi.spyOn(nodemailer, 'createTransport').mockReturnValue({
      sendMail: mockSendMail
    } as any);

    const maliciousUsername = '<script>alert("xss")</script> & <b>admin</b>';
    await sendPasswordResetEmail({
      to: 'victim@example.com',
      username: maliciousUsername,
      resetUrl: 'https://pantry.home/?reset_token=abc'
    });

    expect(mockSendMail).toHaveBeenCalledTimes(1);
    const sentHtml = mockSendMail.mock.calls[0][0].html;
    expect(sentHtml).not.toContain('<script>');
    expect(sentHtml).toContain('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; &amp; &lt;b&gt;admin&lt;/b&gt;');
  });
});
