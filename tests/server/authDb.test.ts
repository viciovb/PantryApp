import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { getDatabase, closeDatabase } from '../../src/server/db/index.js';
import {
  getUserCount,
  createUser,
  getUserByUsername,
  getUserById,
  updateUserMfa,
  updateUserPassword,
  getAllUsers,
  createSession,
  getSession,
  deleteSession,
  deleteExpiredSessions,
  getUserByEmail,
  createResetToken,
  getResetToken,
  markResetTokenUsed
} from '../../src/server/db/users.js';

describe('Auth DB Layer (Users & Sessions)', () => {
  beforeEach(() => {
    getDatabase(':memory:');
  });

  afterEach(() => {
    closeDatabase();
  });

  it('manages users lifecycle in database', () => {
    expect(getUserCount()).toBe(0);

    const user = createUser({
      username: 'vicio',
      displayName: 'Vincenzo',
      passwordHash: 'hash123',
      salt: 'salt123'
    });

    expect(user.id).toBeDefined();
    expect(user.username).toBe('vicio');
    expect(user.display_name).toBe('Vincenzo');
    expect(user.mfa_enabled).toBe(0);
    expect(getUserCount()).toBe(1);

    // Case-insensitive lookup
    const found = getUserByUsername('ViCiO');
    expect(found).not.toBeNull();
    expect(found?.id).toBe(user.id);
    expect(found?.salt).toBe('salt123');

    // Update MFA
    updateUserMfa(user.id, 'BASE32SECRET', true);
    const updatedUser = getUserById(user.id);
    expect(updatedUser?.mfa_enabled).toBe(1);
    expect(updatedUser?.mfa_secret).toBe('BASE32SECRET');

    // Update Password
    updateUserPassword(user.id, 'newhash', 'newsalt');
    const passUpdated = getUserById(user.id);
    expect(passUpdated?.password_hash).toBe('newhash');
    expect(passUpdated?.salt).toBe('newsalt');

    // Add spouse
    createUser({
      username: 'moglie',
      displayName: 'Moglie',
      passwordHash: 'hash456',
      salt: 'salt456'
    });
    expect(getUserCount()).toBe(2);

    const all = getAllUsers();
    expect(all.length).toBe(2);
    expect(all[0]).not.toHaveProperty('password_hash');
    expect(all[0]).not.toHaveProperty('salt');
  });

  it('manages sessions and expiration', () => {
    const user = createUser({
      username: 'vicio',
      displayName: 'Vincenzo',
      passwordHash: 'hash123',
      salt: 'salt123'
    });

    const session = createSession(user.id, 'token_abc_123', 30);
    expect(session.token).toBe('token_abc_123');
    expect(session.user_id).toBe(user.id);

    // Verify token is hashed in DB, never plaintext
    const db = getDatabase();
    const rawDbRow = db.prepare('SELECT token FROM sessions WHERE user_id = ?').get(user.id) as { token: string };
    expect(rawDbRow.token).not.toBe('token_abc_123');
    expect(rawDbRow.token).toMatch(/^[a-f0-9]{64}$/);

    const foundSession = getSession('token_abc_123');
    expect(foundSession).not.toBeNull();
    expect(foundSession?.username).toBe('vicio');
    expect(foundSession?.display_name).toBe('Vincenzo');

    // Delete session (logout)
    deleteSession('token_abc_123');
    expect(getSession('token_abc_123')).toBeNull();

    // Expired session handling
    createSession(user.id, 'expired_token', -1); // already expired yesterday
    expect(getSession('expired_token')).toBeNull();
  });

  it('manages user emails and password reset tokens', () => {
    const user = createUser({
      username: 'vicio',
      displayName: 'Vincenzo',
      email: 'viciovb@gmail.com',
      passwordHash: 'hash123',
      salt: 'salt123'
    });

    expect(user.email).toBe('viciovb@gmail.com');

    // Query by email (case-insensitive)
    const found = getUserByEmail('ViCiOvB@gmail.com');
    expect(found).not.toBeNull();
    expect(found?.id).toBe(user.id);
    expect(found?.username).toBe('vicio');

    // Create password reset token
    const token = 'test_reset_token_64chars';
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    const createdToken = createResetToken(user.id, token, expiresAt);
    expect(createdToken.token).toBe(token);
    expect(createdToken.used).toBe(0);

    // Retrieve token
    const retrieved = getResetToken(token);
    expect(retrieved).not.toBeNull();
    expect(retrieved?.user_id).toBe(user.id);
    expect(retrieved?.used).toBe(0);

    // Mark as used
    markResetTokenUsed(token);
    const updated = getResetToken(token);
    expect(updated?.used).toBe(1);
  });
});
