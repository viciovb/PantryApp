import crypto from 'node:crypto';
import { getDatabase } from './index.js';

export function getSetting(key: string): string | null {
  const db = getDatabase();
  const stmt = db.prepare('SELECT value FROM settings WHERE key = ?');
  const row = stmt.get(key) as { value: string } | undefined;
  return row ? row.value : null;
}

export function setSetting(key: string, value: string): void {
  const db = getDatabase();
  const stmt = db.prepare(`
    INSERT INTO settings (key, value)
    VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `);
  stmt.run(key, value);
}

export function getAlexaApiKey(): string {
  const existing = getSetting('alexa_api_key');
  if (existing) {
    return existing;
  }
  const newKey = crypto.randomBytes(16).toString('hex');
  setSetting('alexa_api_key', newKey);
  return newKey;
}

export function regenerateAlexaApiKey(): string {
  const newKey = crypto.randomBytes(16).toString('hex');
  setSetting('alexa_api_key', newKey);
  return newKey;
}

export function isAlexaEnabled(): boolean {
  return getSetting('alexa_enabled') === 'true';
}

export function getAllSettings(): Record<string, string> {
  const db = getDatabase();
  const stmt = db.prepare('SELECT key, value FROM settings');
  const rows = stmt.all() as Array<{ key: string; value: string }>;
  const result: Record<string, string> = {};
  for (const row of rows) {
    result[row.key] = row.value;
  }
  if (!result['alexa_api_key']) {
    result['alexa_api_key'] = getAlexaApiKey();
  }
  if (!result['track_quantities']) {
    result['track_quantities'] = 'true';
  }
  return result;
}
