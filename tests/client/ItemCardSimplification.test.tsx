/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { ItemCard } from '../../src/client/src/components/ItemCard.js';
import { PantryItem } from '../../src/client/src/types.js';

describe('ItemCard Simplification', () => {
  const mockItem: PantryItem = {
    id: 10,
    name: 'Whole Milk',
    quantity: 2,
    unit: 'l',
    category: 'Dairy',
    brand: 'Tesco',
    location: 'Fridge',
    expiry_date: '2026-10-15',
    barcode: '1234567890123',
    notes: 'Fresh bottle',
    image_url: null,
    created_at: '2026-09-01',
    updated_at: '2026-09-01'
  };

  it('renders item name but does NOT render brand or category labels', () => {
    render(
      <ItemCard
        item={mockItem}
        onUpdateQuantity={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />
    );

    expect(screen.getByText('Whole Milk')).toBeDefined();
    // Brand should NOT be rendered
    expect(screen.queryByText('Tesco')).toBeNull();
    // Category should NOT be rendered
    expect(screen.queryByText('Dairy')).toBeNull();
  });

  it('renders ONLY Low and Delete buttons in actions (no +/- quantity, no grocery, no edit, no cook, no waste)', () => {
    render(
      <ItemCard
        item={mockItem}
        onUpdateQuantity={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        onToggleLow={vi.fn()}
        onAddToShoppingList={vi.fn()}
        onCookWithThis={vi.fn()}
        onLogWasteOrConsumption={vi.fn()}
      />
    );

    // Only Low and Delete
    expect(screen.getByRole('button', { name: /Low/i })).toBeDefined();
    expect(screen.getByRole('button', { name: /Delete/i })).toBeDefined();

    // No +/- quantity controls
    expect(screen.queryByRole('button', { name: /\+1/i })).toBeNull();
    expect(screen.queryByTitle(/Decrease quantity/i)).toBeNull();

    // No Grocery, Cook, Waste, or Edit buttons
    expect(screen.queryByRole('button', { name: /Grocery/i })).toBeNull();
    expect(screen.queryByTitle(/Find AI recipes/i)).toBeNull();
    expect(screen.queryByTitle(/Log Consumption/i)).toBeNull();
    expect(screen.queryByTitle(/^Edit Item$/i)).toBeNull();
    expect(screen.queryByRole('button', { name: /Edit Item/i })).toBeNull();
  });

  it('clicking the item card or title triggers onEdit', () => {
    const handleEdit = vi.fn();
    render(
      <ItemCard
        item={mockItem}
        onUpdateQuantity={vi.fn()}
        onEdit={handleEdit}
        onDelete={vi.fn()}
      />
    );

    fireEvent.click(screen.getByText('Whole Milk'));
    expect(handleEdit).toHaveBeenCalledWith(mockItem);
  });

  it('clicking Low triggers onToggleLow', () => {
    const handleToggleLow = vi.fn();
    render(
      <ItemCard
        item={mockItem}
        onUpdateQuantity={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        onToggleLow={handleToggleLow}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Low/i }));
    expect(handleToggleLow).toHaveBeenCalledWith(mockItem);
  });

  it('clicking Delete triggers onDelete', () => {
    const handleDelete = vi.fn();
    render(
      <ItemCard
        item={mockItem}
        onUpdateQuantity={vi.fn()}
        onEdit={vi.fn()}
        onDelete={handleDelete}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Delete/i }));
    expect(handleDelete).toHaveBeenCalledWith(10);
  });

  it('does NOT render notes starting with "Purchased at" or "Purchases at"', () => {
    const itemWithPurchaseNote = {
      ...mockItem,
      notes: 'Purchased at Tesco Superstore'
    };

    render(
      <ItemCard
        item={itemWithPurchaseNote}
        onUpdateQuantity={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />
    );

    expect(screen.queryByText(/Purchased at Tesco Superstore/i)).toBeNull();
  });
});
