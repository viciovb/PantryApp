/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { ItemCard } from '../../src/client/src/components/ItemCard.js';
import { PantryItem } from '../../src/client/src/types.js';

describe('ItemCard Quantities Support', () => {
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

  it('hides +/- and unit when trackQuantities is false', () => {
    const handleToggleLow = vi.fn();
    render(
      <ItemCard
        item={sampleItem}
        defaultThreshold={1}
        trackQuantities={false}
        onUpdateQuantity={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        onToggleLow={handleToggleLow}
        onAddToShoppingList={vi.fn()}
      />
    );

    // No + or - buttons
    expect(screen.queryByTitle(/Increase quantity by 1/i)).toBeNull();
    expect(screen.queryByTitle(/Decrease quantity by 1/i)).toBeNull();
    expect(screen.queryByText('packs')).toBeNull();

    // Has Low button and Grocery button
    const lowBtn = screen.getByRole('button', { name: /low/i });
    expect(lowBtn).toBeDefined();
    expect(screen.getByRole('button', { name: /grocery/i })).toBeDefined();

    // Clicking Low button invokes onToggleLow
    fireEvent.click(lowBtn);
    expect(handleToggleLow).toHaveBeenCalledWith(sampleItem);
  });

  it('calls onToggleLow when provided even when trackQuantities is true', () => {
    const handleToggleLow = vi.fn();
    render(
      <ItemCard
        item={sampleItem}
        defaultThreshold={1}
        trackQuantities={true}
        onUpdateQuantity={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        onToggleLow={handleToggleLow}
      />
    );

    expect(screen.getByTitle(/Increase quantity by 1/i)).toBeDefined();
    expect(screen.getByText('packs')).toBeDefined();

    const lowBtn = screen.getByRole('button', { name: /low/i });
    fireEvent.click(lowBtn);
    expect(handleToggleLow).toHaveBeenCalledWith(sampleItem);
  });
});
