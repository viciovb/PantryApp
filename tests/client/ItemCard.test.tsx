/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { ItemCard } from '../../src/client/src/components/ItemCard.js';
import { PantryItem } from '../../src/client/src/types.js';

describe('ItemCard Component', () => {
  const sampleItem: PantryItem = {
    id: 10,
    name: 'Pasta Spaghetti',
    brand: 'Barilla',
    category: 'Grains & Pasta',
    location: 'Dispensa',
    quantity: 3,
    unit: 'packs',
    expiry_date: '2027-12-31',
    low_stock_threshold: null,
    notes: 'Dinner favorite',
    image_url: null,
    created_at: '2026-09-01',
    updated_at: '2026-09-01'
  };

  it('renders item details, quantity, and actions', () => {
    render(
      <ItemCard
        item={sampleItem}
        defaultThreshold={1}
        onUpdateQuantity={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        onAddToShoppingList={vi.fn()}
      />
    );

    expect(screen.getByText('Pasta Spaghetti')).toBeDefined();
    expect(screen.getByText('3')).toBeDefined();
    expect(screen.getByText('packs')).toBeDefined();
    expect(screen.getByRole('button', { name: /low/i })).toBeDefined();
    expect(screen.getByRole('button', { name: /grocery/i })).toBeDefined();
  });

  it('calls onUpdateQuantity with delta to zero when Low button is clicked', () => {
    const handleUpdateQuantity = vi.fn();
    render(
      <ItemCard
        item={sampleItem}
        defaultThreshold={1}
        onUpdateQuantity={handleUpdateQuantity}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />
    );

    const lowBtn = screen.getByRole('button', { name: /low/i });
    fireEvent.click(lowBtn);

    // Delta should be -3 so that 3 + (-3) = 0
    expect(handleUpdateQuantity).toHaveBeenCalledWith(10, -3);
  });

  it('calls onAddToShoppingList when Grocery button is clicked', () => {
    const handleAddToShoppingList = vi.fn();
    render(
      <ItemCard
        item={sampleItem}
        defaultThreshold={1}
        onUpdateQuantity={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        onAddToShoppingList={handleAddToShoppingList}
      />
    );

    const groceryBtn = screen.getByRole('button', { name: /grocery/i });
    fireEvent.click(groceryBtn);

    expect(handleAddToShoppingList).toHaveBeenCalledWith(sampleItem);
  });

  it('displays Low badge when quantity is 0', () => {
    const zeroItem: PantryItem = { ...sampleItem, quantity: 0 };
    render(
      <ItemCard
        item={zeroItem}
        defaultThreshold={1}
        onUpdateQuantity={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />
    );

    expect(screen.getAllByText(/low/i).length).toBeGreaterThan(0);
    expect(screen.queryByText(/min:/i)).toBeNull();
  });
});
