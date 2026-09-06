import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/server/app.js';
import { getDatabase, closeDatabase } from '../../src/server/db/index.js';
import {
  createShoppingItem,
  getShoppingList,
  updateShoppingItem,
  deleteShoppingItem,
  clearCompletedShoppingItems,
  addLowStockToShoppingList,
  restockShoppingItemToPantry
} from '../../src/server/db/shoppingList.js';
import { createItem, getItems } from '../../src/server/db/items.js';

describe('Smart Shopping List Server Layer', () => {
  beforeEach(() => {
    getDatabase(':memory:');
  });

  afterEach(() => {
    closeDatabase();
  });

  it('creates and lists shopping items', () => {
    const item = createShoppingItem({
      name: 'Organic Milk',
      quantity: 2,
      unit: 'bottles',
      category: 'Dairy & Eggs',
      location: 'Frigo'
    });

    expect(item.id).toBeGreaterThan(0);
    expect(item.name).toBe('Organic Milk');
    expect(item.quantity).toBe(2);
    expect(item.location).toBe('Frigo');
    expect(item.is_checked).toBe(0);

    const list = getShoppingList();
    expect(list.length).toBe(1);
    expect(list[0].name).toBe('Organic Milk');
  });

  it('updates item check status and clears completed items', () => {
    const item1 = createShoppingItem({ name: 'Eggs' });
    const item2 = createShoppingItem({ name: 'Bread' });

    updateShoppingItem(item1.id, { is_checked: true });

    let list = getShoppingList();
    const checked = list.find(i => i.id === item1.id);
    expect(checked?.is_checked).toBe(1);

    const deleted = clearCompletedShoppingItems();
    expect(deleted).toBe(1);

    list = getShoppingList();
    expect(list.length).toBe(1);
    expect(list[0].name).toBe('Bread');
  });

  it('auto-adds low stock pantry items to shopping list without duplicates', () => {
    // Create a low-stock pantry item (qty 0 <= threshold 1)
    createItem({
      name: 'Butter',
      quantity: 0,
      unit: 'packs',
      category: 'Dairy & Eggs',
      location: 'Frigo',
      low_stock_threshold: 1
    });

    // Create a non-low-stock pantry item
    createItem({
      name: 'Rice',
      quantity: 5,
      unit: 'kg',
      low_stock_threshold: 1
    });

    const res1 = addLowStockToShoppingList();
    expect(res1.addedCount).toBe(1);
    expect(res1.itemsAdded[0].name).toBe('Butter');
    expect(res1.itemsAdded[0].location).toBe('Frigo');

    // Running again shouldn't duplicate Butter
    const res2 = addLowStockToShoppingList();
    expect(res2.addedCount).toBe(0);
  });

  it('restocks shopping item back to pantry', () => {
    // Initial pantry item with quantity 1
    const pantryItem = createItem({
      name: 'Coffee Beans',
      quantity: 1,
      unit: 'bags',
      location: 'Dispensa'
    });

    // Add 2 bags to shopping list
    const shopItem = createShoppingItem({
      name: 'Coffee Beans',
      quantity: 2,
      unit: 'bags',
      location: 'Dispensa'
    });

    const restockRes = restockShoppingItemToPantry(shopItem.id);
    expect(restockRes).not.toBeNull();
    expect(restockRes?.pantryItem.quantity).toBe(3); // 1 + 2 = 3
    expect(restockRes?.shoppingItem.is_checked).toBe(1);
  });

  it('REST API endpoints support full shopping workflow', async () => {
    const app = createApp();

    // 1. Add item
    const postRes = await request(app)
      .post('/api/shopping-list')
      .send({
        name: 'Dark Chocolate',
        quantity: 3,
        unit: 'bars'
      });
    expect(postRes.status).toBe(201);
    const id = postRes.body.id;

    // 2. Get list
    const getRes = await request(app).get('/api/shopping-list');
    expect(getRes.status).toBe(200);
    expect(getRes.body.length).toBe(1);

    // 3. Update (mark checked)
    const putRes = await request(app)
      .put(`/api/shopping-list/${id}`)
      .send({ is_checked: true });
    expect(putRes.status).toBe(200);
    expect(putRes.body.is_checked).toBe(1);

    // 4. Restock to pantry
    const restockRes = await request(app)
      .post(`/api/shopping-list/${id}/restock`);
    expect(restockRes.status).toBe(200);
    expect(restockRes.body.success).toBe(true);

    // 5. Clear completed
    const clearRes = await request(app)
      .delete('/api/shopping-list/completed');
    expect(clearRes.status).toBe(200);
    expect(clearRes.body.deletedCount).toBe(1);
  });
});
