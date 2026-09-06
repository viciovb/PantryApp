import { describe, it, expect } from 'vitest';
import { sortPantryItems } from '../../src/client/src/utils/sorting.js';
import { PantryItem } from '../../src/client/src/types.js';

describe('Pantry Sorting Utility', () => {
  const items: PantryItem[] = [
    {
      id: 1,
      name: 'Milk',
      brand: 'Arla',
      category: 'Dairy & Eggs',
      image_url: null,
      quantity: 2,
      unit: 'l',
      expiry_date: '2026-09-10',
      low_stock_threshold: 1,
      notes: null,
      created_at: '2026-09-01T10:00:00Z',
      updated_at: '2026-09-01T10:00:00Z'
    },
    {
      id: 2,
      name: 'Apples',
      brand: 'Pink Lady',
      category: 'Produce',
      image_url: null,
      quantity: 6,
      unit: 'pcs',
      expiry_date: '2026-09-08',
      low_stock_threshold: 2,
      notes: null,
      created_at: '2026-09-02T10:00:00Z',
      updated_at: '2026-09-02T10:00:00Z'
    },
    {
      id: 3,
      name: 'Bread',
      brand: 'Warburtons',
      category: 'Bakery',
      image_url: null,
      quantity: 1,
      unit: 'loaves',
      expiry_date: '2026-09-05',
      low_stock_threshold: 1,
      notes: null,
      created_at: '2026-09-03T10:00:00Z',
      updated_at: '2026-09-03T10:00:00Z'
    },
    {
      id: 4,
      name: 'Salt',
      brand: 'Saxa',
      category: null,
      image_url: null,
      quantity: 500,
      unit: 'g',
      expiry_date: null,
      low_stock_threshold: 100,
      notes: null,
      created_at: '2026-08-15T10:00:00Z',
      updated_at: '2026-08-15T10:00:00Z'
    }
  ];

  it('sorts by name ascending and descending', () => {
    const asc = sortPantryItems(items, 'name', 'asc');
    expect(asc.map(i => i.name)).toEqual(['Apples', 'Bread', 'Milk', 'Salt']);

    const desc = sortPantryItems(items, 'name', 'desc');
    expect(desc.map(i => i.name)).toEqual(['Salt', 'Milk', 'Bread', 'Apples']);
  });

  it('sorts by category ascending with nulls at the end', () => {
    const asc = sortPantryItems(items, 'category', 'asc');
    expect(asc.map(i => i.name)).toEqual(['Bread', 'Milk', 'Apples', 'Salt']);

    const desc = sortPantryItems(items, 'category', 'desc');
    expect(desc[0].name).toBe('Salt'); // null category was at the end in asc, in desc it reverses
  });

  it('sorts by expiry_date with soonest first and nulls at the end', () => {
    const asc = sortPantryItems(items, 'expiry_date', 'asc');
    expect(asc.map(i => i.name)).toEqual(['Bread', 'Apples', 'Milk', 'Salt']);

    const desc = sortPantryItems(items, 'expiry_date', 'desc');
    // Desc reverses, so Salt (null) at top or furthest date
    expect(desc.map(i => i.name)).toEqual(['Salt', 'Milk', 'Apples', 'Bread']);
  });

  it('sorts by quantity lowest first and highest first', () => {
    const asc = sortPantryItems(items, 'quantity', 'asc');
    expect(asc.map(i => i.name)).toEqual(['Bread', 'Milk', 'Apples', 'Salt']);

    const desc = sortPantryItems(items, 'quantity', 'desc');
    expect(desc.map(i => i.name)).toEqual(['Salt', 'Apples', 'Milk', 'Bread']);
  });

  it('sorts by created_at newest first (desc) and oldest first (asc)', () => {
    const newest = sortPantryItems(items, 'created_at', 'desc');
    expect(newest.map(i => i.name)).toEqual(['Bread', 'Apples', 'Milk', 'Salt']);

    const oldest = sortPantryItems(items, 'created_at', 'asc');
    expect(oldest.map(i => i.name)).toEqual(['Salt', 'Milk', 'Apples', 'Bread']);
  });
});
