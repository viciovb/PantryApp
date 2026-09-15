/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { Dashboard } from '../../src/client/src/components/Dashboard.js';
import { PantryItem } from '../../src/client/src/types.js';

describe('Dashboard Interactive KPI Panels', () => {
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0];

  const testItems: PantryItem[] = [
    {
      id: 1,
      name: 'Organic Milk',
      brand: 'Cravendale',
      category: 'Dairy',
      location: 'Frigo',
      image_url: null,
      quantity: 1,
      unit: 'bottles',
      expiry_date: tomorrow,
      low_stock_threshold: null,
      notes: null,
      created_at: '2026-09-01',
      updated_at: '2026-09-01'
    },
    {
      id: 2,
      name: 'Spaghetti Pasta',
      brand: 'De Cecco',
      category: 'Grains & Pasta',
      location: 'Dispensa',
      image_url: null,
      quantity: 0, // Low!
      unit: 'packs',
      expiry_date: '2028-01-01',
      low_stock_threshold: null,
      notes: null,
      created_at: '2026-09-01',
      updated_at: '2026-09-01'
    },
    {
      id: 3,
      name: 'Basmati Rice',
      brand: 'Tilda',
      category: 'Grains & Pasta',
      location: 'Dispensa',
      image_url: null,
      quantity: 5,
      unit: 'kg',
      expiry_date: '2028-01-01',
      low_stock_threshold: null,
      notes: null,
      created_at: '2026-09-01',
      updated_at: '2026-09-01'
    }
  ];

  it('reveals Expiring Soon panel on click with Grocery button', async () => {
    const handleAddToShopping = vi.fn();
    render(
      <Dashboard
        items={testItems}
        onUpdateQuantity={vi.fn()}
        onEditItem={vi.fn()}
        onDeleteItem={vi.fn()}
        onCookWithItem={vi.fn()}
        onOpenAddModal={vi.fn()}
        onAddToShoppingList={handleAddToShopping}
      />
    );

    // Initially neither dedicated panel is active
    expect(screen.queryByText('Expiring Soon Items')).toBeNull();
    expect(screen.queryByText('Low Stock Items')).toBeNull();

    // Click Expiring Soon KPI card
    const expiringCard = screen.getByRole('button', { name: /kpi-expiring/i });
    await act(async () => {
      fireEvent.click(expiringCard);
    });

    // Panel is now visible
    expect(screen.getByText('Expiring Soon Items')).toBeDefined();

    // Grocery button is present on the expiring item
    const groceryButtons = screen.getAllByRole('button', { name: /grocery/i });
    expect(groceryButtons.length).toBeGreaterThan(0);

    // Clicking Grocery button adds item to shopping list
    await act(async () => {
      fireEvent.click(groceryButtons[0]);
    });
    expect(handleAddToShopping).toHaveBeenCalledWith(expect.objectContaining({ name: 'Organic Milk' }));
  });

  it('reveals Low Stock panel on click with Grocery button', async () => {
    const handleAddToShopping = vi.fn();
    render(
      <Dashboard
        items={testItems}
        onUpdateQuantity={vi.fn()}
        onEditItem={vi.fn()}
        onDeleteItem={vi.fn()}
        onCookWithItem={vi.fn()}
        onOpenAddModal={vi.fn()}
        onAddToShoppingList={handleAddToShopping}
      />
    );

    // Click Low KPI card
    const lowCard = screen.getByRole('button', { name: /kpi-low/i });
    await act(async () => {
      fireEvent.click(lowCard);
    });

    // Low stock panel is now visible
    expect(screen.getByText('Low Stock Items')).toBeDefined();

    // Grocery button is present
    const groceryButtons = screen.getAllByRole('button', { name: /grocery/i });
    expect(groceryButtons.length).toBeGreaterThan(0);

    await act(async () => {
      fireEvent.click(groceryButtons[0]);
    });
    expect(handleAddToShopping).toHaveBeenCalledWith(expect.objectContaining({ name: 'Spaghetti Pasta' }));
  });
});
