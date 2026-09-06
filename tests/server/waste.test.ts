import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/server/app.js';
import { getDatabase, closeDatabase } from '../../src/server/db/index.js';
import { createWasteLog, getWasteLogs, getWasteStats } from '../../src/server/db/waste.js';

describe('Food Waste & Consumption Tracking', () => {
  let app: any;

  beforeEach(() => {
    getDatabase(':memory:');
    app = createApp();
  });

  afterEach(() => {
    closeDatabase();
  });

  it('creates consumption and waste logs in DB and computes accurate statistics', () => {
    // 3 consumed items
    createWasteLog({
      name: 'Organic Apples',
      category: 'Fruit & Veg',
      location: 'Frigo',
      quantity: 4,
      unit: 'pcs',
      action: 'consumed',
      reason: 'Snack'
    });

    createWasteLog({
      name: 'Barilla Spaghetti',
      category: 'Pantry Staples',
      location: 'Dispensa',
      quantity: 500,
      unit: 'g',
      action: 'consumed',
      reason: 'Dinner'
    });

    createWasteLog({
      name: 'Whole Milk',
      category: 'Dairy',
      location: 'Frigo',
      quantity: 1,
      unit: 'l',
      action: 'consumed'
    });

    // 1 wasted item
    createWasteLog({
      name: 'Greek Yogurt',
      category: 'Dairy',
      location: 'Frigo',
      quantity: 1,
      unit: 'pcs',
      action: 'wasted',
      reason: 'Scaduto'
    });

    const logs = getWasteLogs();
    expect(logs.length).toBe(4);

    const consumedLogs = getWasteLogs({ action: 'consumed' });
    expect(consumedLogs.length).toBe(3);

    const stats = getWasteStats();
    expect(stats.totalLogged).toBe(4);
    expect(stats.consumedCount).toBe(3);
    expect(stats.wastedCount).toBe(1);
    expect(stats.savedRate).toBe(75);
    expect(stats.wasteRate).toBe(25);
    expect(stats.reasonsBreakdown).toEqual([{ reason: 'Scaduto', count: 1 }]);
    expect(stats.categoriesBreakdown).toEqual([{ category: 'Dairy', count: 1 }]);
  });

  it('POST /api/waste logs item and validates fields', async () => {
    const invalidRes = await request(app)
      .post('/api/waste')
      .send({ name: 'Milk', action: 'invalid_action' });
    expect(invalidRes.status).toBe(400);

    const missingNameRes = await request(app)
      .post('/api/waste')
      .send({ action: 'consumed' });
    expect(missingNameRes.status).toBe(400);

    const validRes = await request(app)
      .post('/api/waste')
      .send({
        name: 'Avocado',
        category: 'Produce',
        location: 'Dispensa',
        quantity: 2,
        unit: 'pcs',
        action: 'wasted',
        reason: 'Ammuffito'
      });

    expect(validRes.status).toBe(201);
    expect(validRes.body.id).toBeDefined();
    expect(validRes.body.name).toBe('Avocado');
    expect(validRes.body.action).toBe('wasted');
    expect(validRes.body.reason).toBe('Ammuffito');
  });

  it('GET /api/waste/stats returns structured statistics JSON', async () => {
    await request(app).post('/api/waste').send({
      name: 'Fresh Bread',
      quantity: 1,
      unit: 'loaf',
      action: 'consumed'
    });

    const statsRes = await request(app).get('/api/waste/stats');
    expect(statsRes.status).toBe(200);
    expect(statsRes.body.totalLogged).toBe(1);
    expect(statsRes.body.consumedCount).toBe(1);
    expect(statsRes.body.wastedCount).toBe(0);
    expect(statsRes.body.savedRate).toBe(100);
  });

  it('PUT /api/waste/:id updates a waste log and recalculates stats', async () => {
    const postRes = await request(app).post('/api/waste').send({
      name: 'Tomatoes',
      quantity: 3,
      unit: 'pcs',
      action: 'wasted',
      reason: 'Expired'
    });
    const logId = postRes.body.id;

    // Update to consumed
    const putRes = await request(app)
      .put(`/api/waste/${logId}`)
      .send({
        quantity: 2,
        action: 'consumed',
        reason: 'Salad'
      });

    expect(putRes.status).toBe(200);
    expect(putRes.body.quantity).toBe(2);
    expect(putRes.body.action).toBe('consumed');
    expect(putRes.body.reason).toBe('Salad');

    const statsRes = await request(app).get('/api/waste/stats');
    expect(statsRes.body.wastedCount).toBe(0);
    expect(statsRes.body.consumedCount).toBe(1);
  });

  it('DELETE /api/waste/:id deletes a waste log and removes from stats', async () => {
    const postRes = await request(app).post('/api/waste').send({
      name: 'Milk',
      quantity: 1,
      unit: 'l',
      action: 'wasted',
      reason: 'Spoiled'
    });
    const logId = postRes.body.id;

    const delRes = await request(app).delete(`/api/waste/${logId}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.success).toBe(true);

    const statsRes = await request(app).get('/api/waste/stats');
    expect(statsRes.body.totalLogged).toBe(0);

    const delAgainRes = await request(app).delete(`/api/waste/${logId}`);
    expect(delAgainRes.status).toBe(404);
  });
});
