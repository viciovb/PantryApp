import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { getDatabase, closeDatabase } from '../../src/server/db/index.js';
import {
  createItem,
  getItems,
  getItemById,
  updateItem,
  deleteItem,
  getExpiringItems,
  getLowStockItems
} from '../../src/server/db/items.js';
import { getSetting, setSetting, getAllSettings } from '../../src/server/db/settings.js';

describe('Database Layer', () => {
  beforeEach(() => {
    getDatabase(':memory:');
  });

  afterEach(() => {
    closeDatabase();
  });

  it('should insert and retrieve a pantry item', () => {
    const item = createItem({
      barcode: '5000128000000',
      name: 'Baked Beans in Tomato Sauce',
      brand: 'Heinz',
      category: 'Canned Goods',
      image_url: 'https://example.com/beans.jpg',
      quantity: 4,
      unit: 'cans',
      expiry_date: '2026-12-31',
      low_stock_threshold: 2,
      notes: 'British staple'
    });

    expect(item.id).toBeDefined();
    expect(item.name).toBe('Baked Beans in Tomato Sauce');
    expect(item.quantity).toBe(4);
    expect(item.unit).toBe('cans');

    const found = getItemById(item.id);
    expect(found).not.toBeNull();
    expect(found?.brand).toBe('Heinz');

    const all = getItems();
    expect(all.length).toBe(1);
    expect(all[0].name).toBe('Baked Beans in Tomato Sauce');
  });

  it('should update an item', () => {
    const item = createItem({
      name: 'Whole Milk',
      quantity: 2,
      unit: 'l'
    });

    const updated = updateItem(item.id, {
      quantity: 1,
      notes: 'Almost half empty'
    });

    expect(updated?.quantity).toBe(1);
    expect(updated?.notes).toBe('Almost half empty');
    expect(updated?.name).toBe('Whole Milk');
  });

  it('should delete an item', () => {
    const item = createItem({
      name: 'To be deleted',
      quantity: 1,
      unit: 'pcs'
    });

    const success = deleteItem(item.id);
    expect(success).toBe(true);

    const check = getItemById(item.id);
    expect(check).toBeNull();
  });

  it('should filter items expiring within 2 days or already expired', () => {
    const today = new Date().toISOString().split('T')[0];
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    const inTwoDays = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    const inNextWeek = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

    createItem({ name: 'Expired Item', expiry_date: '2020-01-01', quantity: 1, unit: 'pcs' });
    createItem({ name: 'Expiring Tomorrow', expiry_date: tomorrow, quantity: 1, unit: 'pcs' });
    createItem({ name: 'Expiring in Two Days', expiry_date: inTwoDays, quantity: 1, unit: 'pcs' });
    createItem({ name: 'Safe Item', expiry_date: inNextWeek, quantity: 1, unit: 'pcs' });

    const expiring = getExpiringItems();
    const names = expiring.map(i => i.name);
    expect(names).toContain('Expired Item');
    expect(names).toContain('Expiring Tomorrow');
    expect(names).toContain('Expiring in Two Days');
    expect(names).not.toContain('Safe Item');
  });

  it('should filter low stock items using per-item threshold and fallback to global threshold', () => {
    setSetting('default_low_stock_threshold', '2');

    // Item 1: quantity 1, threshold undefined -> uses global 2 -> LOW STOCK
    createItem({ name: 'Item using default threshold', quantity: 1, unit: 'pcs' });

    // Item 2: quantity 3, threshold undefined -> uses global 2 -> OK
    createItem({ name: 'Item above default threshold', quantity: 3, unit: 'pcs' });

    // Item 3: quantity 4, custom threshold 5 -> LOW STOCK
    createItem({ name: 'Item with custom high threshold', quantity: 4, unit: 'pcs', low_stock_threshold: 5 });

    // Item 4: quantity 1, custom threshold 0.5 -> OK
    createItem({ name: 'Item with custom low threshold', quantity: 1, unit: 'pcs', low_stock_threshold: 0.5 });

    const lowStock = getLowStockItems();
    const names = lowStock.map(i => i.name);
    expect(names).toContain('Item using default threshold');
    expect(names).toContain('Item with custom high threshold');
    expect(names).not.toContain('Item above default threshold');
    expect(names).not.toContain('Item with custom low threshold');
  });

  it('should manage settings', () => {
    setSetting('default_low_stock_threshold', '2.5');
    setSetting('gemini_api_key', 'test_key_123');

    expect(getSetting('default_low_stock_threshold')).toBe('2.5');
    expect(getSetting('gemini_api_key')).toBe('test_key_123');

    const all = getAllSettings();
    expect(all.default_low_stock_threshold).toBe('2.5');
    expect(all.gemini_api_key).toBe('test_key_123');
  });

  it('enforces foreign keys pragma in sqlite connection', () => {
    const db = getDatabase();
    const result = db.prepare('PRAGMA foreign_keys;').get() as { foreign_keys: number };
    expect(result.foreign_keys).toBe(1);
  });
});
