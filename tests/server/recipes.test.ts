import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/server/app.js';
import { getDatabase, closeDatabase } from '../../src/server/db/index.js';
import { createItem } from '../../src/server/db/items.js';
import { buildUkRecipeSearchUrl, suggestRecipes } from '../../src/server/services/recipeSuggester.js';

describe('AI Recipe Suggester', () => {
  let app: any;

  beforeEach(() => {
    getDatabase(':memory:');
    app = createApp();
  });

  afterEach(() => {
    closeDatabase();
  });

  it('builds UK recipe search URL targeting BBC Good Food', () => {
    const url = buildUkRecipeSearchUrl('Leek and Potato Soup');
    expect(url).toBe('https://www.bbcgoodfood.com/search?q=Leek+and+Potato+Soup');
  });

  it('suggests 5 recipes using pantry ingredients with curated fallback when no API key', async () => {
    const today = new Date().toISOString().split('T')[0];

    const i1 = createItem({ name: 'Potatoes', quantity: 2, unit: 'kg', expiry_date: today });
    const i2 = createItem({ name: 'Cheddar Cheese', quantity: 200, unit: 'g' });
    const i3 = createItem({ name: 'Eggs', quantity: 6, unit: 'pcs' });
    const i4 = createItem({ name: 'Onions', quantity: 3, unit: 'pcs' });

    const result = await suggestRecipes();
    expect(result.selected_ingredients.length).toBeGreaterThanOrEqual(3);
    expect(result.recipes.length).toBe(5);

    for (const recipe of result.recipes) {
      expect(recipe.title).toBeDefined();
      expect(recipe.description).toBeDefined();
      expect(recipe.recipe_url).toContain('bbcgoodfood.com');
      expect(recipe.ingredients_used.length).toBeGreaterThan(0);
    }
  });

  it('POST /api/recipes/suggest endpoint works', async () => {
    createItem({ name: 'Pasta', quantity: 500, unit: 'g' });
    createItem({ name: 'Canned Tomatoes', quantity: 2, unit: 'cans' });
    createItem({ name: 'Garlic', quantity: 1, unit: 'pcs' });

    const res = await request(app).post('/api/recipes/suggest').send({});
    expect(res.status).toBe(200);
    expect(res.body.recipes).toBeDefined();
    expect(res.body.recipes.length).toBe(5);
    expect(res.body.selected_ingredients).toBeDefined();
  });
});
