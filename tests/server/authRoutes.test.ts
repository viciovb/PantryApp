import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/server/app.js';
import { getDatabase, closeDatabase } from '../../src/server/db/index.js';
import { generateTotpCode } from '../../src/server/services/crypto.js';

describe('Auth Routes & Route Protection', () => {
  let app: any;

  beforeEach(() => {
    getDatabase(':memory:');
    app = createApp();
  });

  afterEach(() => {
    closeDatabase();
  });

  it('handles initial setup, login, route protection, and logout', async () => {
    // 1. Status with 0 users
    const status1 = await request(app).get('/api/auth/status');
    expect(status1.status).toBe(200);
    expect(status1.body.setupNeeded).toBe(true);
    expect(status1.body.user).toBeNull();

    // 2. Perform initial setup with 2 users (Vincenzo and wife)
    const setupRes = await request(app)
      .post('/api/auth/setup-initial')
      .send({
        primaryUser: {
          username: 'vicio',
          displayName: 'Vincenzo',
          password: 'Password123!'
        },
        secondaryUser: {
          username: 'moglie',
          displayName: 'Moglie',
          password: 'Password456!'
        }
      });

    expect(setupRes.status).toBe(201);
    expect(setupRes.body.success).toBe(true);
    expect(setupRes.body.token).toBeDefined();
    expect(setupRes.body.user.username).toBe('vicio');

    const validToken = setupRes.body.token;

    // 3. Setup again should fail
    const setupAgain = await request(app)
      .post('/api/auth/setup-initial')
      .send({
        primaryUser: { username: 'intruder', displayName: 'Intruder', password: '123' }
      });
    expect(setupAgain.status).toBe(400);

    // 4. Protected route without auth should return 401
    const unauthItems = await request(app).get('/api/items');
    expect(unauthItems.status).toBe(401);

    // 5. Protected route with invalid token should return 401
    const invalidItems = await request(app)
      .get('/api/items')
      .set('Authorization', 'Bearer bogus_token_123');
    expect(invalidItems.status).toBe(401);

    // 6. Protected route with valid token should return 200
    const authItems = await request(app)
      .get('/api/items')
      .set('Authorization', `Bearer ${validToken}`);
    expect(authItems.status).toBe(200);

    // 7. Login with wrong password should fail
    const wrongLogin = await request(app)
      .post('/api/auth/login')
      .send({ username: 'vicio', password: 'WrongPassword' });
    expect(wrongLogin.status).toBe(401);

    // 8. Login wife with correct password
    const wifeLogin = await request(app)
      .post('/api/auth/login')
      .send({ username: 'moglie', password: 'Password456!' });
    expect(wifeLogin.status).toBe(200);
    expect(wifeLogin.body.mfaRequired).toBe(false);
    expect(wifeLogin.body.user.username).toBe('moglie');

    // 9. Logout
    const logoutRes = await request(app)
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${validToken}`);
    expect(logoutRes.status).toBe(200);

    // After logout, token is invalid
    const postLogout = await request(app)
      .get('/api/items')
      .set('Authorization', `Bearer ${validToken}`);
    expect(postLogout.status).toBe(401);
  });

  it('handles MFA (2FA) setup, challenge, and verification flow', async () => {
    // Initial setup
    const setupRes = await request(app)
      .post('/api/auth/setup-initial')
      .send({
        primaryUser: { username: 'vicio', displayName: 'Vincenzo', password: 'Password123!' }
      });
    const token = setupRes.body.token;

    // Request MFA setup details
    const mfaSetupRes = await request(app)
      .get('/api/auth/mfa/setup')
      .set('Authorization', `Bearer ${token}`);

    expect(mfaSetupRes.status).toBe(200);
    expect(mfaSetupRes.body.secret).toBeDefined();
    expect(mfaSetupRes.body.qrCodeDataUrl).toMatch(/^data:image\/png;base64,/);

    const secret = mfaSetupRes.body.secret;

    // Enable MFA with invalid code should fail
    const failEnable = await request(app)
      .post('/api/auth/mfa/enable')
      .set('Authorization', `Bearer ${token}`)
      .send({ secret, code: '000000' });
    expect(failEnable.status).toBe(400);

    // Enable MFA with valid code
    const validCode = generateTotpCode(secret);
    const successEnable = await request(app)
      .post('/api/auth/mfa/enable')
      .set('Authorization', `Bearer ${token}`)
      .send({ secret, code: validCode });
    expect(successEnable.status).toBe(200);
    expect(successEnable.body.success).toBe(true);

    // Now logging in requires MFA challenge
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ username: 'vicio', password: 'Password123!' });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.mfaRequired).toBe(true);
    expect(loginRes.body.challengeToken).toBeDefined();
    const challengeToken = loginRes.body.challengeToken;

    // Verify MFA with wrong code
    const verifyFail = await request(app)
      .post('/api/auth/verify-mfa')
      .send({ challengeToken, code: '111111' });
    expect(verifyFail.status).toBe(401);

    // Verify MFA with correct code
    const currentMfaCode = generateTotpCode(secret);
    const verifySuccess = await request(app)
      .post('/api/auth/verify-mfa')
      .send({ challengeToken, code: currentMfaCode });

    expect(verifySuccess.status).toBe(200);
    expect(verifySuccess.body.token).toBeDefined();
    expect(verifySuccess.body.user.username).toBe('vicio');

    // Alexa endpoint is exempted from user auth and still works with x-api-key
    const { setSetting, getAlexaApiKey } = await import('../../src/server/db/settings.js');
    setSetting('alexa_enabled', 'true');
    const alexaKey = getAlexaApiKey();

    const alexaRes = await request(app)
      .post('/api/alexa/shopping-list')
      .set('x-api-key', alexaKey)
      .send({ item: 'pane' });
    expect(alexaRes.status).toBe(200);
  });
});
