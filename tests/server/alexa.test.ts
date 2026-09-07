import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/server/app.js';
import { getDatabase } from '../../src/server/db/index.js';
import { getAlexaApiKey, setSetting } from '../../src/server/db/settings.js';
import { getShoppingList } from '../../src/server/db/shoppingList.js';

describe('Alexa Shopping List Endpoint (POST /api/alexa/shopping-list)', () => {
  const app = createApp();

  beforeEach(() => {
    const db = getDatabase(':memory:');
    db.prepare('DELETE FROM shopping_list').run();
    db.prepare('DELETE FROM settings').run();
    setSetting('alexa_enabled', 'true');
  });

  it('rejects requests when Alexa integration is disabled (403)', async () => {
    setSetting('alexa_enabled', 'false');
    const validKey = getAlexaApiKey();

    const res = await request(app)
      .post('/api/alexa/shopping-list')
      .set('x-api-key', validKey)
      .send({ item: 'Latte' });

    expect(res.status).toBe(403);
    expect(res.body.error).toMatch(/non abilitata/i);
  });

  it('rejects requests with missing or invalid API key (401)', async () => {
    const resNoKey = await request(app)
      .post('/api/alexa/shopping-list')
      .send({ item: 'Latte' });

    expect(resNoKey.status).toBe(401);

    const resBadKey = await request(app)
      .post('/api/alexa/shopping-list')
      .set('x-api-key', 'wrong-key')
      .send({ item: 'Latte' });

    expect(resBadKey.status).toBe(401);
  });

  it('rejects requests with empty item name (400)', async () => {
    const validKey = getAlexaApiKey();

    const res = await request(app)
      .post('/api/alexa/shopping-list')
      .set('x-api-key', validKey)
      .send({ item: '   ' });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/nome/i);
  });

  it('adds item with auto-inferred category and returns friendly speech message (200)', async () => {
    const validKey = getAlexaApiKey();

    const res = await request(app)
      .post('/api/alexa/shopping-list')
      .set('x-api-key', validKey)
      .send({ item: 'Latte parzialmente scremato' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.message).toContain('Latte parzialmente scremato');
    expect(res.body.item.category).toBe('Dairy & Eggs');

    const list = getShoppingList();
    expect(list.length).toBe(1);
    expect(list[0].name).toBe('Latte parzialmente scremato');
    expect(list[0].category).toBe('Dairy & Eggs');
  });

  it('accepts API key via Bearer authorization header or query param', async () => {
    const validKey = getAlexaApiKey();

    const resBearer = await request(app)
      .post('/api/alexa/shopping-list')
      .set('Authorization', `Bearer ${validKey}`)
      .send({ item: 'Mele' });

    expect(resBearer.status).toBe(200);

    const resQuery = await request(app)
      .post(`/api/alexa/shopping-list?api_key=${validKey}`)
      .send({ item: 'Banane' });

    expect(resQuery.status).toBe(200);

    const list = getShoppingList();
    expect(list.length).toBe(2);
  });
});
