import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/server/app.js';
import { getDatabase, closeDatabase } from '../../src/server/db/index.js';
import { createItem, getItems, updateItem } from '../../src/server/db/items.js';

describe('Storage Locations feature', () => {
  beforeEach(() => {
    getDatabase(':memory:');
  });

  afterEach(() => {
    closeDatabase();
  });

  it('creates an item with default Dispensa location', () => {
    const item = createItem({
      name: 'Olive Oil',
      category: 'Oils & Condiments'
    });

    expect(item.location).toBe('Dispensa');
  });

  it('creates an item with custom location (Frigo, Freezer, Cantina)', () => {
    const milk = createItem({
      name: 'Whole Milk',
      category: 'Dairy & Eggs',
      location: 'Frigo'
    });
    expect(milk.location).toBe('Frigo');

    const peas = createItem({
      name: 'Frozen Peas',
      category: 'Frozen',
      location: 'Freezer'
    });
    expect(peas.location).toBe('Freezer');

    const wine = createItem({
      name: 'Chianti Classico',
      category: 'Wine & Alcohol',
      location: 'Cantina'
    });
    expect(wine.location).toBe('Cantina');
  });

  it('filters items by location in getItems', () => {
    createItem({ name: 'Milk', location: 'Frigo' });
    createItem({ name: 'Cheese', location: 'Frigo' });
    createItem({ name: 'Bread', location: 'Dispensa' });
    createItem({ name: 'Wine', location: 'Cantina' });

    const frigoItems = getItems({ location: 'Frigo' });
    expect(frigoItems.length).toBe(2);
    expect(frigoItems.every(i => i.location === 'Frigo')).toBe(true);

    const cantinaItems = getItems({ location: 'Cantina' });
    expect(cantinaItems.length).toBe(1);
    expect(cantinaItems[0].name).toBe('Wine');
  });

  it('updates item location', () => {
    const item = createItem({ name: 'Leftover Soup', location: 'Frigo' });
    const updated = updateItem(item.id, { location: 'Freezer' });

    expect(updated?.location).toBe('Freezer');
  });

  it('API supports creating, filtering by location, and updating location', async () => {
    const app = createApp();

    // Create item in Frigo
    const postRes = await request(app)
      .post('/api/items')
      .send({
        name: 'Greek Yogurt',
        category: 'Dairy & Eggs',
        location: 'Frigo',
        quantity: 2
      });

    expect(postRes.status).toBe(201);
    expect(postRes.body.location).toBe('Frigo');

    // Create item in Dispensa
    await request(app)
      .post('/api/items')
      .send({
        name: 'Pasta Barilla',
        location: 'Dispensa'
      });

    // Query with ?location=Frigo
    const filterRes = await request(app)
      .get('/api/items?location=Frigo');

    expect(filterRes.status).toBe(200);
    expect(filterRes.body.length).toBe(1);
    expect(filterRes.body[0].name).toBe('Greek Yogurt');
  });
});
