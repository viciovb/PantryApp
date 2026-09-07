import { createHash } from 'node:crypto';
import { getDatabase } from './index.js';

export function hashToken(token: string): string {
  return createHash('sha256').update(token.trim()).digest('hex');
}

export interface UserRow {
  id: number;
  username: string;
  display_name: string;
  email: string | null;
  role: 'admin' | 'member';
  password_hash: string;
  salt: string;
  mfa_secret: string | null;
  mfa_enabled: number;
  created_at: string;
  updated_at: string;
}

export type SafeUser = Omit<UserRow, 'password_hash' | 'salt' | 'mfa_secret'>;

export interface SessionRow {
  token: string;
  user_id: number;
  expires_at: string;
  created_at: string;
}

export interface SessionWithUser extends SessionRow {
  username: string;
  display_name: string;
  role: 'admin' | 'member';
  mfa_enabled: number;
}

export function getUserCount(): number {
  const db = getDatabase();
  const row = db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number };
  return row ? row.count : 0;
}

export function createUser(input: {
  username: string;
  displayName: string;
  email?: string | null;
  role?: 'admin' | 'member';
  passwordHash: string;
  salt: string;
  mfaSecret?: string | null;
  mfaEnabled?: boolean;
}): UserRow {
  const db = getDatabase();
  const now = new Date().toISOString();
  const role = input.role || 'member';
  const stmt = db.prepare(`
    INSERT INTO users (username, display_name, email, role, password_hash, salt, mfa_secret, mfa_enabled, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const result = stmt.run(
    input.username.trim().toLowerCase(),
    input.displayName.trim(),
    input.email ? input.email.trim().toLowerCase() : null,
    role,
    input.passwordHash,
    input.salt,
    input.mfaSecret || null,
    input.mfaEnabled ? 1 : 0,
    now,
    now
  );

  const id = Number(result.lastInsertRowid);
  return getUserById(id)!;
}

export function getUserByUsername(username: string): UserRow | null {
  const db = getDatabase();
  const row = db.prepare('SELECT * FROM users WHERE username = ? COLLATE NOCASE').get(username.trim().toLowerCase()) as UserRow | undefined;
  return row || null;
}

export function getUserByEmail(email: string): UserRow | null {
  const db = getDatabase();
  const row = db.prepare('SELECT * FROM users WHERE email = ? COLLATE NOCASE').get(email.trim().toLowerCase()) as UserRow | undefined;
  return row || null;
}

export function getUserById(id: number): UserRow | null {
  const db = getDatabase();
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as UserRow | undefined;
  return row || null;
}

export function updateUserMfa(id: number, secret: string | null, enabled: boolean): void {
  const db = getDatabase();
  const now = new Date().toISOString();
  db.prepare(`
    UPDATE users
    SET mfa_secret = ?, mfa_enabled = ?, updated_at = ?
    WHERE id = ?
  `).run(secret, enabled ? 1 : 0, now, id);
}

export function updateUserPassword(id: number, passwordHash: string, salt: string): void {
  const db = getDatabase();
  const now = new Date().toISOString();
  db.prepare(`
    UPDATE users
    SET password_hash = ?, salt = ?, updated_at = ?
    WHERE id = ?
  `).run(passwordHash, salt, now, id);
}

export function getAllUsers(): SafeUser[] {
  const db = getDatabase();
  return db.prepare(`
    SELECT id, username, display_name, email, role, mfa_enabled, created_at, updated_at
    FROM users
    ORDER BY id ASC
  `).all() as SafeUser[];
}

export function createSession(userId: number, token: string, daysValid: number = 30): SessionRow {
  const db = getDatabase();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + daysValid * 24 * 60 * 60 * 1000).toISOString();
  const createdAt = now.toISOString();
  const hashedToken = hashToken(token);

  db.prepare(`
    INSERT INTO sessions (token, user_id, expires_at, created_at)
    VALUES (?, ?, ?, ?)
  `).run(hashedToken, userId, expiresAt, createdAt);

  return {
    token,
    user_id: userId,
    expires_at: expiresAt,
    created_at: createdAt
  };
}

export function getSession(token: string): SessionWithUser | null {
  const db = getDatabase();
  const now = new Date().toISOString();
  const hashedToken = hashToken(token);

  const row = db.prepare(`
    SELECT s.token, s.user_id, s.expires_at, s.created_at,
           u.username, u.display_name, u.role, u.mfa_enabled
    FROM sessions s
    JOIN users u ON s.user_id = u.id
    WHERE s.token = ? AND s.expires_at > ?
  `).get(hashedToken, now) as SessionWithUser | undefined;

  if (!row) return null;

  return {
    ...row,
    token
  };
}

export function deleteSession(token: string): void {
  const db = getDatabase();
  db.prepare('DELETE FROM sessions WHERE token = ?').run(hashToken(token));
}

export function deleteExpiredSessions(): void {
  const db = getDatabase();
  const now = new Date().toISOString();
  db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now);
}

export interface ResetTokenRow {
  token: string;
  user_id: number;
  expires_at: string;
  used: number;
  created_at: string;
}

export function createResetToken(userId: number, token: string, expiresAt: string): ResetTokenRow {
  const db = getDatabase();
  const now = new Date().toISOString();
  const hashedToken = hashToken(token);
  db.prepare('DELETE FROM password_reset_tokens WHERE user_id = ?').run(userId);
  db.prepare(`
    INSERT INTO password_reset_tokens (token, user_id, expires_at, used, created_at)
    VALUES (?, ?, ?, 0, ?)
  `).run(hashedToken, userId, expiresAt, now);

  return {
    token,
    user_id: userId,
    expires_at: expiresAt,
    used: 0,
    created_at: now
  };
}

export function getResetToken(token: string): ResetTokenRow | null {
  const db = getDatabase();
  const hashedToken = hashToken(token);
  const row = db.prepare('SELECT * FROM password_reset_tokens WHERE token = ?').get(hashedToken) as ResetTokenRow | undefined;
  if (!row) return null;
  return {
    ...row,
    token
  };
}

export function markResetTokenUsed(token: string): void {
  const db = getDatabase();
  db.prepare('UPDATE password_reset_tokens SET used = 1 WHERE token = ?').run(hashToken(token));
}

export function deleteUserSessions(userId: number): void {
  const db = getDatabase();
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
}

export function deleteUser(id: number): boolean {
  const db = getDatabase();
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(id);
  db.prepare('DELETE FROM password_reset_tokens WHERE user_id = ?').run(id);
  const result = db.prepare('DELETE FROM users WHERE id = ?').run(id);
  return result.changes > 0;
}

