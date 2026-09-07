import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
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

  it('handles forgot password, token verification, and reset flow', async () => {
    // 1. Initial setup with emails
    await request(app)
      .post('/api/auth/setup-initial')
      .send({
        primaryUser: {
          username: 'vicio',
          displayName: 'Vincenzo',
          email: 'viciovb@gmail.com',
          password: 'OldPassword123!'
        },
        secondaryUser: {
          username: 'alessia',
          displayName: 'Alessia',
          email: 'alecip88@gmail.com',
          password: 'WifePassword456!'
        }
      });

    // Mock nodemailer sendMail
    const nodemailer = (await import('nodemailer')).default;
    const sendMailSpy = vi.fn().mockResolvedValue({ messageId: 'reset-email-123' });
    vi.spyOn(nodemailer, 'createTransport').mockReturnValue({
      sendMail: sendMailSpy
    } as any);

    // 2. Request forgot password with invalid/non-existent email (should still return 200 without sending)
    const unknownRes = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'unknown@example.com' });
    expect(unknownRes.status).toBe(200);
    expect(unknownRes.body.success).toBe(true);
    expect(sendMailSpy).not.toHaveBeenCalled();

    // 3. Request forgot password with valid email
    const forgotRes = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'viciovb@gmail.com' });
    expect(forgotRes.status).toBe(200);
    expect(forgotRes.body.success).toBe(true);
    expect(sendMailSpy).toHaveBeenCalledTimes(1);

    const emailCall = sendMailSpy.mock.calls[0][0];
    expect(emailCall.to).toBe('viciovb@gmail.com');
    expect(emailCall.html).toContain('reset_token=');

    // Extract token from reset link
    const match = emailCall.html.match(/reset_token=([a-f0-9]+)/);
    expect(match).not.toBeNull();
    const token = match![1];

    // 4. Verify valid reset token
    const verifyRes = await request(app)
      .get(`/api/auth/verify-reset-token?token=${token}`);
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.valid).toBe(true);
    expect(verifyRes.body.username).toBe('vicio');
    expect(verifyRes.body.email).toBe('viciovb@gmail.com');
    expect(verifyRes.body.mfaRequired).toBe(false);

    // 5. Verify invalid token
    const invalidVerify = await request(app)
      .get('/api/auth/verify-reset-token?token=badtoken123');
    expect(invalidVerify.status).toBe(400);
    expect(invalidVerify.body.valid).toBe(false);

    // 6. Reset password
    const resetRes = await request(app)
      .post('/api/auth/reset-password')
      .send({
        token,
        newPassword: 'BrandNewPassword789!'
      });
    expect(resetRes.status).toBe(200);
    expect(resetRes.body.success).toBe(true);

    // 7. Reusing same token should fail
    const reuseVerify = await request(app)
      .get(`/api/auth/verify-reset-token?token=${token}`);
    expect(reuseVerify.status).toBe(400);

    const reuseReset = await request(app)
      .post('/api/auth/reset-password')
      .send({
        token,
        newPassword: 'AnotherPassword!'
      });
    expect(reuseReset.status).toBe(400);

    // 8. Old password fails
    const oldLogin = await request(app)
      .post('/api/auth/login')
      .send({ username: 'vicio', password: 'OldPassword123!' });
    expect(oldLogin.status).toBe(401);

    // 9. New password succeeds
    const newLogin = await request(app)
      .post('/api/auth/login')
      .send({ username: 'vicio', password: 'BrandNewPassword789!' });
    expect(newLogin.status).toBe(200);
    expect(newLogin.body.user.username).toBe('vicio');

    // Also supports logging in with email!
    const emailLogin = await request(app)
      .post('/api/auth/login')
      .send({ username: 'viciovb@gmail.com', password: 'BrandNewPassword789!' });
    expect(emailLogin.status).toBe(200);
    expect(emailLogin.body.user.username).toBe('vicio');
  });

  it('enforces MFA check during password reset if MFA is enabled', async () => {
    // 1. Setup user
    const setupRes = await request(app)
      .post('/api/auth/setup-initial')
      .send({
        primaryUser: {
          username: 'vicio',
          displayName: 'Vincenzo',
          email: 'viciovb@gmail.com',
          password: 'InitialPassword123!'
        }
      });
    const sessionToken = setupRes.body.token;

    // 2. Enable MFA
    const mfaSetup = await request(app)
      .get('/api/auth/mfa/setup')
      .set('Authorization', `Bearer ${sessionToken}`);
    const secret = mfaSetup.body.secret;
    const { generateTotpCode } = await import('../../src/server/services/crypto.js');
    const code = generateTotpCode(secret);

    await request(app)
      .post('/api/auth/mfa/enable')
      .set('Authorization', `Bearer ${sessionToken}`)
      .send({ secret, code });

    // Mock nodemailer sendMail
    const nodemailer = (await import('nodemailer')).default;
    const sendMailSpy = vi.fn().mockResolvedValue({ messageId: 'mfa-reset-123' });
    vi.spyOn(nodemailer, 'createTransport').mockReturnValue({
      sendMail: sendMailSpy
    } as any);

    // 3. Request reset
    await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'viciovb@gmail.com' });

    const emailCall = sendMailSpy.mock.calls[0][0];
    const match = emailCall.html.match(/reset_token=([a-f0-9]+)/);
    const token = match![1];

    // 4. Verify token indicates mfaRequired: true
    const verifyRes = await request(app)
      .get(`/api/auth/verify-reset-token?token=${token}`);
    expect(verifyRes.body.mfaRequired).toBe(true);

    // 5. Attempt reset without MFA code -> 400
    const noMfaRes = await request(app)
      .post('/api/auth/reset-password')
      .send({
        token,
        newPassword: 'SuperNewPassword123!'
      });
    expect(noMfaRes.status).toBe(400);
    expect(noMfaRes.body.mfaRequired).toBe(true);

    // 6. Attempt reset with wrong MFA code -> 401
    const wrongMfaRes = await request(app)
      .post('/api/auth/reset-password')
      .send({
        token,
        newPassword: 'SuperNewPassword123!',
        mfaCode: '000000'
      });
    expect(wrongMfaRes.status).toBe(401);

    // 7. Reset with correct MFA code -> 200
    const validMfaCode = generateTotpCode(secret);
    const successReset = await request(app)
      .post('/api/auth/reset-password')
      .send({
        token,
        newPassword: 'SuperNewPassword123!',
        mfaCode: validMfaCode
      });
    expect(successReset.status).toBe(200);
    expect(successReset.body.success).toBe(true);

    // 8. Log in with new password -> requires MFA challenge
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ username: 'vicio', password: 'SuperNewPassword123!' });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.mfaRequired).toBe(true);
  });
});
