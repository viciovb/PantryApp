/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { InventoryView } from '../../src/client/src/components/InventoryView.js';
import { PantryItem } from '../../src/client/src/types.js';

describe('InventoryView Component', () => {
  const mockItems: PantryItem[] = [
    {
      id: 1,
      name: 'Organic Milk',
      brand: 'Arla',
      category: 'Dairy & Eggs',
      image_url: null,
      quantity: 2,
      unit: 'l',
      expiry_date: '2026-09-12',
      low_stock_threshold: 1,
      notes: null,
      created_at: '2026-09-01T00:00:00Z',
      updated_at: '2026-09-01T00:00:00Z'
    },
    {
      id: 2,
      name: 'Bananas',
      brand: 'Chiquita',
      category: 'Produce',
      image_url: null,
      quantity: 5,
      unit: 'pcs',
      expiry_date: '2026-09-08',
      low_stock_threshold: 2,
      notes: null,
      created_at: '2026-09-02T00:00:00Z',
      updated_at: '2026-09-02T00:00:00Z'
    },
    {
      id: 3,
      name: 'Sourdough Bread',
      brand: 'Bakery',
      category: 'Bakery',
      image_url: null,
      quantity: 1,
      unit: 'loaves',
      expiry_date: '2026-09-07',
      low_stock_threshold: 1,
      notes: null,
      created_at: '2026-09-03T00:00:00Z',
      updated_at: '2026-09-03T00:00:00Z'
    }
  ];

  it('renders Categories Overview section and category cards', () => {
    render(
      <InventoryView
        items={mockItems}
        defaultThreshold={1}
        onUpdateQuantity={vi.fn()}
        onEditItem={vi.fn()}
        onDeleteItem={vi.fn()}
        onCookWithItem={vi.fn()}
        onOpenAddModal={vi.fn()}
      />
    );

    expect(screen.getByText(/Categories Overview/i)).toBeDefined();
    expect(screen.getAllByText(/All Items/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Produce/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Dairy & Eggs/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Bakery/i).length).toBeGreaterThan(0);
  });

  it('filters items when a category card is clicked', async () => {
    render(
      <InventoryView
        items={mockItems}
        defaultThreshold={1}
        onUpdateQuantity={vi.fn()}
        onEditItem={vi.fn()}
        onDeleteItem={vi.fn()}
        onCookWithItem={vi.fn()}
        onOpenAddModal={vi.fn()}
      />
    );

    // Initial view has all items
    expect(screen.getByText(/Organic Milk/i)).toBeDefined();
    expect(screen.getByText(/Bananas/i)).toBeDefined();
    expect(screen.getByText(/Sourdough Bread/i)).toBeDefined();

    // Click on Produce category button in showcase
    const produceCard = screen.getAllByRole('button').find(btn => btn.textContent?.includes('Produce'));
    expect(produceCard).toBeDefined();

    await act(async () => {
      fireEvent.click(produceCard!);
    });

    // Bananas should still be present
    expect(screen.getByText(/Bananas/i)).toBeDefined();
    // Organic Milk should not be in the filtered list
    expect(screen.queryByText(/Organic Milk/i)).toBeNull();
  });

  it('allows changing sort field and toggling sort direction', async () => {
    render(
      <InventoryView
        items={mockItems}
        defaultThreshold={1}
        onUpdateQuantity={vi.fn()}
        onEditItem={vi.fn()}
        onDeleteItem={vi.fn()}
        onCookWithItem={vi.fn()}
        onOpenAddModal={vi.fn()}
      />
    );

    const sortSelect = screen.getByLabelText(/Sort by/i) as HTMLSelectElement;
    expect(sortSelect).toBeDefined();

    await act(async () => {
      fireEvent.change(sortSelect, { target: { value: 'quantity' } });
    });
    expect(sortSelect.value).toBe('quantity');

    // Toggle direction
    const sortDirBtn = screen.getByTitle(/Sorting:/i);
    await act(async () => {
      fireEvent.click(sortDirBtn);
    });
    expect(screen.getByText(/Desc/i)).toBeDefined();
  });

  it('allows toggling between Grouped by Category and Grid view', async () => {
    render(
      <InventoryView
        items={mockItems}
        defaultThreshold={1}
        onUpdateQuantity={vi.fn()}
        onEditItem={vi.fn()}
        onDeleteItem={vi.fn()}
        onCookWithItem={vi.fn()}
        onOpenAddModal={vi.fn()}
      />
    );

    const gridBtn = screen.getByTitle(/Flat Grid View/i);
    await act(async () => {
      fireEvent.click(gridBtn);
    });

    // All 3 items rendered
    expect(screen.getByText(/Organic Milk/i)).toBeDefined();
    expect(screen.getByText(/Bananas/i)).toBeDefined();
    expect(screen.getByText(/Sourdough Bread/i)).toBeDefined();
  });
});
