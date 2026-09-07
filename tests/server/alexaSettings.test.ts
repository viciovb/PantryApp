import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/server/app.js';
import { getDatabase } from '../../src/server/db/index.js';
import { getAlexaApiKey, regenerateAlexaApiKey, isAlexaEnabled } from '../../src/server/db/settings.js';

describe('Alexa Settings & API Key Management', () => {
  const app = createApp();

  beforeEach(() => {
    const db = getDatabase(':memory:');
    db.prepare('DELETE FROM settings').run();
  });

  it('generates an alexa_api_key automatically if not present', () => {
    const key = getAlexaApiKey();
    expect(key).toBeTruthy();
    expect(typeof key).toBe('string');
    expect(key.length).toBeGreaterThanOrEqual(16);

    // Calling it again returns the same key
    expect(getAlexaApiKey()).toBe(key);
  });

  it('regenerates a new alexa_api_key upon request', () => {
    const key1 = getAlexaApiKey();
    const key2 = regenerateAlexaApiKey();
    expect(key2).toBeTruthy();
    expect(key2).not.toBe(key1);
    expect(getAlexaApiKey()).toBe(key2);
  });

  it('correctly tracks alexa_enabled state', () => {
    expect(isAlexaEnabled()).toBe(false);
    const db = getDatabase();
    db.prepare("INSERT INTO settings (key, value) VALUES ('alexa_enabled', 'true')").run();
    expect(isAlexaEnabled()).toBe(true);
  });

  it('provides alexa_api_key in GET /api/settings', async () => {
    const res = await request(app).get('/api/settings');
    expect(res.status).toBe(200);
    expect(res.body.alexa_api_key).toBeTruthy();
  });

  it('supports regenerating alexa key via POST /api/settings/regenerate-alexa-key', async () => {
    const res1 = await request(app).get('/api/settings');
    const oldKey = res1.body.alexa_api_key;

    const res2 = await request(app).post('/api/settings/regenerate-alexa-key');
    expect(res2.status).toBe(200);
    expect(res2.body.alexa_api_key).toBeTruthy();
    expect(res2.body.alexa_api_key).not.toBe(oldKey);
  });
});
