import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/server/app.js';
import { getDatabase, closeDatabase } from '../../src/server/db/index.js';
import { setSetting } from '../../src/server/db/settings.js';

vi.mock('../../src/server/services/receiptScanner.js', () => {
  return {
    scanReceiptImage: vi.fn().mockImplementation(async (image: string) => {
      if (!image) throw new Error('Image data (base64 string) is required');
      return {
        store: 'Coop',
        date: '2026-09-07',
        items: [
          { name: 'Mele Golden', quantity: 1, unit: 'kg', category: 'Produce', location: 'Dispensa' },
          { name: 'Yogurt Greco', quantity: 2, unit: 'pcs', category: 'Dairy & Eggs', location: 'Frigo' }
        ]
      };
    })
  };
});

describe('Receipt & Batch Endpoints', () => {
  let app: any;

  beforeEach(() => {
    getDatabase(':memory:');
    app = createApp();
  });

  afterEach(() => {
    closeDatabase();
    vi.clearAllMocks();
  });

  describe('POST /api/products/scan-receipt', () => {
    it('returns 400 when image is missing', async () => {
      const res = await request(app)
        .post('/api/products/scan-receipt')
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/Image data.*required/i);
    });

    it('returns scanned receipt items and store metadata', async () => {
      const res = await request(app)
        .post('/api/products/scan-receipt')
        .send({
          image: 'data:image/jpeg;base64,mockReceiptData',
          mimeType: 'image/jpeg'
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.store).toBe('Coop');
      expect(res.body.items).toHaveLength(2);
      expect(res.body.items[0].name).toBe('Mele Golden');
      expect(res.body.items[1].name).toBe('Yogurt Greco');
      expect(res.body.items[1].location).toBe('Frigo');
    });
  });

  describe('POST /api/items/batch', () => {
    it('returns 400 if items array is missing or empty', async () => {
      const res = await request(app)
        .post('/api/items/batch')
        .send({ items: [] });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/Items array.*required/i);
    });

    it('creates multiple items in batch and returns them', async () => {
      const res = await request(app)
        .post('/api/items/batch')
        .send({
          items: [
            { name: 'Uova Fresche', quantity: 6, unit: 'pcs', category: 'Dairy & Eggs', location: 'Frigo' },
            { name: 'Caffè 100% Arabica', quantity: 2, unit: 'packs', category: 'Pantry Staples', location: 'Dispensa' }
          ]
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.count).toBe(2);
      expect(res.body.items).toHaveLength(2);
      expect(res.body.items[0].name).toBe('Uova Fresche');
      expect(res.body.items[0].id).toBeGreaterThan(0);
      expect(res.body.items[1].name).toBe('Caffè 100% Arabica');
    });
  });
});
