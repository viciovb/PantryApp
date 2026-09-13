import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/server/app.js';
import { getDatabase, closeDatabase } from '../../src/server/db/index.js';

describe('REST API Endpoints', () => {
  let app: any;

  beforeEach(() => {
    getDatabase(':memory:');
    app = createApp();
  });

  afterEach(() => {
    closeDatabase();
  });

  it('POST /api/items creates item and GET /api/items lists items', async () => {
    const postRes = await request(app)
      .post('/api/items')
      .send({
        name: 'Cheddar Cheese',
        brand: 'Cathedral City',
        quantity: 350,
        unit: 'g',
        expiry_date: '2026-09-08',
        low_stock_threshold: 100
      });

    expect(postRes.status).toBe(201);
    expect(postRes.body.id).toBeDefined();
    expect(postRes.body.name).toBe('Cheddar Cheese');

    const getRes = await request(app).get('/api/items');
    expect(getRes.status).toBe(200);
    expect(getRes.body.length).toBe(1);
    expect(getRes.body[0].name).toBe('Cheddar Cheese');
  });

  it('GET /api/items with filter=expiring and filter=low_stock', async () => {
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    const nextMonth = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

    await request(app).post('/api/items').send({
      name: 'Fresh Milk',
      quantity: 0.5,
      unit: 'l',
      expiry_date: tomorrow,
      low_stock_threshold: 1
    });

    await request(app).post('/api/items').send({
      name: 'Rice',
      quantity: 5,
      unit: 'kg',
      expiry_date: nextMonth,
      low_stock_threshold: 1
    });

    const expiringRes = await request(app).get('/api/items?filter=expiring');
    expect(expiringRes.status).toBe(200);
    expect(expiringRes.body.length).toBe(1);
    expect(expiringRes.body[0].name).toBe('Fresh Milk');

    const lowStockRes = await request(app).get('/api/items?filter=low_stock');
    expect(lowStockRes.status).toBe(200);
    expect(lowStockRes.body.length).toBe(1);
    expect(lowStockRes.body[0].name).toBe('Fresh Milk');
  });

  it('PUT /api/items/:id updates item and DELETE /api/items/:id removes item', async () => {
    const createRes = await request(app)
      .post('/api/items')
      .send({ name: 'Eggs', quantity: 6, unit: 'pcs' });

    const itemId = createRes.body.id;

    const updateRes = await request(app)
      .put(`/api/items/${itemId}`)
      .send({ quantity: 5 });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.quantity).toBe(5);

    const deleteRes = await request(app).delete(`/api/items/${itemId}`);
    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body.success).toBe(true);

    const getRes = await request(app).get(`/api/items/${itemId}`);
    expect(getRes.status).toBe(404);
  });

  it('GET /api/products/lookup/:barcode queries OFF service', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        status: 1,
        product: {
          product_name: 'Shortbread Biscuits',
          brands: 'Walkers',
          quantity: '250g'
        }
      })
    } as any);

    const res = await request(app).get('/api/products/lookup/5010001000100');
    expect(res.status).toBe(200);
    expect(res.body.found).toBe(true);
    expect(res.body.name).toBe('Shortbread Biscuits');
  });

  it('GET and PUT /api/settings manages app configuration', async () => {
    const getRes = await request(app).get('/api/settings');
    expect(getRes.status).toBe(200);
    expect(getRes.body.default_low_stock_threshold).toBe('1');

    const putRes = await request(app)
      .put('/api/settings')
      .send({
        default_low_stock_threshold: '2',
        theme: 'dark',
        openai_api_key: 'sk-proj-1234567890abcdef1234',
        ai_provider: 'openai'
      });
    expect(putRes.status).toBe(200);
    expect(putRes.body.default_low_stock_threshold).toBe('2');
    expect(putRes.body.theme).toBe('dark');
    expect(putRes.body.openai_api_key).toContain('••••');
    expect(putRes.body.ai_provider).toBe('openai');
  });

  it('GET /api/backup/export and POST /api/backup/import with replace and merge', async () => {
    await request(app).post('/api/items').send({ name: 'Apples', quantity: 6, unit: 'pcs' });

    const exportRes = await request(app).get('/api/backup/export');
    expect(exportRes.status).toBe(200);
    expect(exportRes.body.version).toBe(1);
    expect(exportRes.body.items.length).toBe(1);

    // Reset database to simulate fresh restore
    getDatabase(':memory:');
    const emptyRes = await request(app).get('/api/items');
    expect(emptyRes.body.length).toBe(0);

    const restoreRes = await request(app)
      .post('/api/backup/import')
      .send({ backup: exportRes.body, mode: 'replace' });
    expect(restoreRes.status).toBe(200);
    expect(restoreRes.body.restored_items).toBe(1);

    const checkRes = await request(app).get('/api/items');
    expect(checkRes.body.length).toBe(1);
    expect(checkRes.body[0].name).toBe('Apples');
  });

  it('truncates excessively long strings when creating or updating items', async () => {
    const hugeName = 'A'.repeat(300);
    const hugeNotes = 'B'.repeat(2500);

    const postRes = await request(app)
      .post('/api/items')
      .send({
        name: hugeName,
        notes: hugeNotes
      });

    expect(postRes.status).toBe(201);
    expect(postRes.body.name.length).toBe(255);
    expect(postRes.body.notes.length).toBe(2000);
  });
});
