import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { getDatabase, closeDatabase } from '../../src/server/db/index.js';
import { createItemsBatch, getItems } from '../../src/server/db/items.js';

describe('createItemsBatch', () => {
  beforeEach(() => {
    getDatabase(':memory:');
  });

  afterEach(() => {
    closeDatabase();
  });

  it('inserts multiple items atomically in a single transaction', () => {
    const itemsToInsert = [
      { name: 'Latte Intero', quantity: 2, unit: 'l', category: 'Dairy & Eggs', location: 'Frigo' },
      { name: 'Pasta Barilla', quantity: 1, unit: 'pcs', category: 'Pantry Staples', location: 'Dispensa' },
      { name: 'Gelato alla Crema', quantity: 1, unit: 'packs', category: 'Frozen', location: 'Freezer' }
    ];

    const inserted = createItemsBatch(itemsToInsert);

    expect(inserted).toHaveLength(3);
    expect(inserted[0].name).toBe('Latte Intero');
    expect(inserted[0].location).toBe('Frigo');
    expect(inserted[1].name).toBe('Pasta Barilla');
    expect(inserted[2].name).toBe('Gelato alla Crema');

    const all = getItems();
    expect(all).toHaveLength(3);
  });

  it('returns empty array when given empty input', () => {
    const inserted = createItemsBatch([]);
    expect(inserted).toEqual([]);
  });

  it('skips items without valid names', () => {
    const itemsToInsert = [
      { name: '   ', quantity: 1 },
      { name: 'Caffè Lavazza', quantity: 1, location: 'Dispensa' }
    ];
    const inserted = createItemsBatch(itemsToInsert as any);
    expect(inserted).toHaveLength(1);
    expect(inserted[0].name).toBe('Caffè Lavazza');
  });
});
