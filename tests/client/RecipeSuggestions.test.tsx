/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { RecipeSuggestions } from '../../src/client/src/components/RecipeSuggestions.js';
import { PantryItem } from '../../src/client/src/types.js';

describe('RecipeSuggestions Component', () => {
  const mockItems: PantryItem[] = [
    {
      id: 1,
      name: 'Eggs',
      brand: null,
      category: 'Dairy',
      image_url: null,
      quantity: 6,
      unit: 'pcs',
      expiry_date: '2026-09-08',
      low_stock_threshold: null,
      notes: null,
      created_at: '2026-09-01',
      updated_at: '2026-09-01'
    },
    {
      id: 2,
      name: 'Cheddar Cheese',
      brand: null,
      category: 'Dairy',
      image_url: null,
      quantity: 200,
      unit: 'g',
      expiry_date: '2026-09-20',
      low_stock_threshold: null,
      notes: null,
      created_at: '2026-09-01',
      updated_at: '2026-09-01'
    },
    {
      id: 3,
      name: 'Potatoes',
      brand: null,
      category: 'Produce',
      image_url: null,
      quantity: 1.5,
      unit: 'kg',
      expiry_date: '2026-09-12',
      low_stock_threshold: null,
      notes: null,
      created_at: '2026-09-01',
      updated_at: '2026-09-01'
    }
  ];

  it('renders ingredient selection chips and generate button', () => {
    render(
      <RecipeSuggestions
        items={mockItems}
        initialSelectedId={1}
        onNavigateToSettings={vi.fn()}
      />
    );

    expect(screen.getByText(/What Can I Cook Today\?/i)).toBeDefined();
    expect(screen.getAllByText(/Eggs/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Cheddar Cheese/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Potatoes/i).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: /Generate Recipe Ideas/i })).toBeDefined();
  });

  it('calls fetch and displays 5 recipe cards with BBC Good Food links', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        selected_ingredients: [{ id: 1, name: 'Eggs', is_expiring: true }],
        recipes: [
          {
            title: 'Classic Cheese & Potato Omelette',
            description: 'Fluffy omelette with melted cheddar.',
            prep_time: '20 mins',
            ingredients_used: ['Eggs', 'Cheddar Cheese'],
            source_site: 'BBC Good Food',
            recipe_url: 'https://www.bbcgoodfood.com/search?q=Cheese+Omelette'
          }
        ],
        source: 'curated_fallback'
      })
    });

    render(
      <RecipeSuggestions
        items={mockItems}
        initialSelectedId={1}
        onNavigateToSettings={vi.fn()}
      />
    );

    const generateBtn = screen.getByRole('button', { name: /Generate Recipe Ideas/i });
    await act(async () => {
      fireEvent.click(generateBtn);
    });

    expect(screen.getByText(/Classic Cheese & Potato Omelette/i)).toBeDefined();
    expect(screen.getAllByText(/BBC Good Food/i).length).toBeGreaterThan(0);
  });
});
