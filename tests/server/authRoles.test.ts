import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/server/app.js';
import { getDatabase, closeDatabase } from '../../src/server/db/index.js';
import { createUser, createSession, UserRow } from '../../src/server/db/users.js';
import { hashPassword, generateSalt } from '../../src/server/services/crypto.js';

describe('User Roles & Permissions (Admin vs Member)', () => {
  let app: any;
  let adminUser: UserRow;
  let memberUser: UserRow;
  let adminToken: string;
  let memberToken: string;

  beforeEach(async () => {
    getDatabase(':memory:');
    app = createApp();

    // Create admin user (vicio)
    const adminSalt = generateSalt();
    const adminHash = await hashPassword('adminpass123', adminSalt);
    adminUser = createUser({
      username: 'vicio',
      displayName: 'Vincenzo',
      email: 'viciovb@gmail.com',
      role: 'admin',
      passwordHash: adminHash,
      salt: adminSalt
    });

    // Create member user (alessia)
    const memberSalt = generateSalt();
    const memberHash = await hashPassword('memberpass123', memberSalt);
    memberUser = createUser({
      username: 'alessia',
      displayName: 'Alessia',
      email: 'alecip88@gmail.com',
      role: 'member',
      passwordHash: memberHash,
      salt: memberSalt
    });

    adminToken = 'admin-test-token-123';
    createSession(adminUser.id, adminToken);

    memberToken = 'member-test-token-456';
    createSession(memberUser.id, memberToken);
  });

  afterEach(() => {
    closeDatabase();
  });

  it('reports correct role on /api/auth/status', async () => {
    const resAdmin = await request(app)
      .get('/api/auth/status')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(resAdmin.status).toBe(200);
    expect(resAdmin.body.user.role).toBe('admin');
    expect(resAdmin.body.user.username).toBe('vicio');

    const resMember = await request(app)
      .get('/api/auth/status')
      .set('Authorization', `Bearer ${memberToken}`);

    expect(resMember.status).toBe(200);
    expect(resMember.body.user.role).toBe('member');
    expect(resMember.body.user.username).toBe('alessia');
  });

  it('allows admin to create and delete a member user', async () => {
    // Admin creates new user
    const createRes = await request(app)
      .post('/api/auth/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        username: 'nonna',
        displayName: 'Nonna',
        password: 'password123',
        role: 'member'
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.user.username).toBe('nonna');
    expect(createRes.body.user.role).toBe('member');
    const newUserId = createRes.body.user.id;

    // Member attempts to delete user -> 403 Forbidden
    const forbiddenRes = await request(app)
      .delete(`/api/auth/users/${newUserId}`)
      .set('Authorization', `Bearer ${memberToken}`);

    expect(forbiddenRes.status).toBe(403);

    // Admin deletes user -> 200 OK
    const deleteRes = await request(app)
      .delete(`/api/auth/users/${newUserId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body.success).toBe(true);
  });

  it('forbids an admin from deleting self', async () => {
    const res = await request(app)
      .delete(`/api/auth/users/${adminUser.id}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/Cannot delete your own account/i);
  });

  it('forbids deleting the only administrator', async () => {
    // Attempting to delete admin by another session or target
    // Create second admin
    const salt2 = generateSalt();
    const hash2 = await hashPassword('pass2', salt2);
    const admin2 = createUser({
      username: 'admin2',
      displayName: 'Admin 2',
      role: 'admin',
      passwordHash: hash2,
      salt: salt2
    });
    const token2 = 'admin2-token';
    createSession(admin2.id, token2);

    // admin2 can delete admin1 since there are 2 admins
    const del1 = await request(app)
      .delete(`/api/auth/users/${adminUser.id}`)
      .set('Authorization', `Bearer ${token2}`);
    expect(del1.status).toBe(200);

    // Now admin2 is the only admin, cannot be deleted
    // (and cannot delete self anyway, but if tested directly)
    const del2 = await request(app)
      .delete(`/api/auth/users/${admin2.id}`)
      .set('Authorization', `Bearer ${token2}`);
    expect(del2.status).toBe(400);
  });

  it('restricts non-admin to only modify default_low_stock_threshold in PUT /api/settings', async () => {
    // Member tries to update threshold AND telegram_bot_token
    const res = await request(app)
      .put('/api/settings')
      .set('Authorization', `Bearer ${memberToken}`)
      .send({
        default_low_stock_threshold: '4',
        telegram_bot_token: 'malicious_token'
      });

    expect(res.status).toBe(200);
    expect(res.body.default_low_stock_threshold).toBe('4');
    expect(res.body.telegram_bot_token).toBeUndefined();

    // Verify in database that telegram_bot_token was NOT changed
    const db = getDatabase();
    const row = db.prepare('SELECT value FROM settings WHERE key = ?').get('telegram_bot_token');
    expect(row).toBeUndefined();
  });

  it('forbids non-admin from exporting backup or triggering test email', async () => {
    const backupRes = await request(app)
      .get('/api/backup/export')
      .set('Authorization', `Bearer ${memberToken}`);
    expect(backupRes.status).toBe(403);

    const emailRes = await request(app)
      .post('/api/settings/test-email')
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ to: 'test@example.com' });
    expect(emailRes.status).toBe(403);
  });
});
