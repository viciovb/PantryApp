import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/server/app.js';
import { getDatabase, closeDatabase } from '../../src/server/db/index.js';

describe('End-to-End System Flow', () => {
  let app: any;

  beforeEach(() => {
    getDatabase(':memory:');
    app = createApp();
  });

  afterEach(() => {
    closeDatabase();
  });

  it('verifies complete lifecycle: add items, check alerts, export, wipe, restore', async () => {
    // 1. Add expiring item
    const today = new Date().toISOString().split('T')[0];
    const item1Res = await request(app).post('/api/items').send({
      name: 'Greek Yogurt',
      brand: 'Fage',
      category: 'Dairy',
      quantity: 1,
      unit: 'pcs',
      expiry_date: today,
      low_stock_threshold: 2
    });
    expect(item1Res.status).toBe(201);

    // 2. Add normal item
    const nextYear = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    const item2Res = await request(app).post('/api/items').send({
      name: 'Basmati Rice',
      brand: 'Tilda',
      category: 'Grains',
      quantity: 5,
      unit: 'kg',
      expiry_date: nextYear,
      low_stock_threshold: 1
    });
    expect(item2Res.status).toBe(201);

    // 3. Query expiring
    const expiringRes = await request(app).get('/api/items?filter=expiring');
    expect(expiringRes.status).toBe(200);
    expect(expiringRes.body.length).toBe(1);
    expect(expiringRes.body[0].name).toBe('Greek Yogurt');

    // 4. Query low stock (Greek yogurt has qty 1 <= threshold 2)
    const lowStockRes = await request(app).get('/api/items?filter=low_stock');
    expect(lowStockRes.status).toBe(200);
    expect(lowStockRes.body.length).toBe(1);
    expect(lowStockRes.body[0].name).toBe('Greek Yogurt');

    // 5. Update settings
    await request(app).put('/api/settings').send({ default_low_stock_threshold: '10' });

    // 6. Export backup
    const backupRes = await request(app).get('/api/backup/export');
    expect(backupRes.status).toBe(200);
    expect(backupRes.body.items.length).toBe(2);
    expect(backupRes.body.settings.default_low_stock_threshold).toBe('10');

    // 7. Reset DB
    getDatabase(':memory:');
    const wipedRes = await request(app).get('/api/items');
    expect(wipedRes.body.length).toBe(0);

    // 8. Restore backup
    const restoreRes = await request(app)
      .post('/api/backup/import')
      .send({ backup: backupRes.body, mode: 'replace' });
    expect(restoreRes.status).toBe(200);
    expect(restoreRes.body.restored_items).toBe(2);

    // 9. Verify restored
    const finalItemsRes = await request(app).get('/api/items');
    expect(finalItemsRes.status).toBe(200);
    expect(finalItemsRes.body.length).toBe(2);

    const finalSettingsRes = await request(app).get('/api/settings');
    expect(finalSettingsRes.body.default_low_stock_threshold).toBe('10');
  });
});
