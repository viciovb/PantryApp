/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { Dashboard } from '../../src/client/src/components/Dashboard.js';
import { PantryItem } from '../../src/client/src/types.js';

describe('Dashboard Component', () => {
  const mockItems: PantryItem[] = [
    {
      id: 1,
      name: 'Fresh Milk',
      brand: 'Tesco',
      category: 'Dairy',
      image_url: null,
      quantity: 0.5,
      unit: 'l',
      expiry_date: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0], // Tomorrow
      low_stock_threshold: 1,
      notes: null,
      created_at: '2026-09-01',
      updated_at: '2026-09-01'
    },
    {
      id: 2,
      name: 'Cornflakes',
      brand: "Kellogg's",
      category: 'Cereal',
      image_url: null,
      quantity: 500,
      unit: 'g',
      expiry_date: '2027-01-01',
      low_stock_threshold: 100,
      notes: null,
      created_at: '2026-09-01',
      updated_at: '2026-09-01'
    }
  ];

  it('renders KPI summary cards and alert sections', () => {
    render(
      <Dashboard
        items={mockItems}
        defaultThreshold={1}
        onUpdateQuantity={vi.fn()}
        onEditItem={vi.fn()}
        onDeleteItem={vi.fn()}
        onCookWithItem={vi.fn()}
        onOpenAddModal={vi.fn()}
      />
    );

    // KPI cards
    expect(screen.getByText(/Total Items/i)).toBeDefined();
    expect(screen.getAllByText(/Expiring Soon/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Low/i).length).toBeGreaterThan(0);

    // Expiring alerts & inventory items
    expect(screen.getAllByText(/Fresh Milk/i).length).toBeGreaterThan(0);

    // The dedicated Running low on Stock list section should be removed
    expect(screen.queryByText(/Running Low on Stock/i)).toBeNull();
  });

  it('calls onToggleLow when Low button is clicked', async () => {
    const handleToggleLow = vi.fn();
    render(
      <Dashboard
        items={mockItems}
        defaultThreshold={1}
        onUpdateQuantity={vi.fn()}
        onEditItem={vi.fn()}
        onDeleteItem={vi.fn()}
        onCookWithItem={vi.fn()}
        onOpenAddModal={vi.fn()}
        onToggleLow={handleToggleLow}
      />
    );

    const lowBtns = screen.getAllByRole('button', { name: 'Low' });
    await act(async () => {
      fireEvent.click(lowBtns[0]);
    });

    // Items are sorted by name by default: Cornflakes (mockItems[1]) is first
    expect(handleToggleLow).toHaveBeenCalledWith(mockItems[1]);
  });

  it('allows sorting and does not render category chips', async () => {
    render(
      <Dashboard
        items={mockItems}
        defaultThreshold={1}
        onUpdateQuantity={vi.fn()}
        onEditItem={vi.fn()}
        onDeleteItem={vi.fn()}
        onCookWithItem={vi.fn()}
        onOpenAddModal={vi.fn()}
      />
    );

    // Verify category chips do NOT exist
    expect(screen.queryByRole('button', { name: /Dairy/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Cereal/i })).toBeNull();

    // Verify sort controls
    const sortSelect = screen.getByLabelText(/Sort by/i) as HTMLSelectElement;
    expect(sortSelect).toBeDefined();

    await act(async () => {
      fireEvent.change(sortSelect, { target: { value: 'quantity' } });
    });
    expect(sortSelect.value).toBe('quantity');
  });

  it('filters items by Low status when clicking LOW KPI card', async () => {
    const itemsWithZero: PantryItem[] = [
      ...mockItems,
      {
        id: 3,
        name: 'Empty Sugar',
        brand: 'Silver Spoon',
        category: 'Baking',
        image_url: null,
        quantity: 0,
        unit: 'kg',
        expiry_date: null,
        low_stock_threshold: null,
        notes: null,
        created_at: '2026-09-01',
        updated_at: '2026-09-01'
      }
    ];

    render(
      <Dashboard
        items={itemsWithZero}
        onUpdateQuantity={vi.fn()}
        onEditItem={vi.fn()}
        onDeleteItem={vi.fn()}
        onCookWithItem={vi.fn()}
        onOpenAddModal={vi.fn()}
      />
    );

    // Click on Low KPI card button
    const lowKpiCard = screen.getByRole('button', { name: /kpi-low/i });
    await act(async () => {
      fireEvent.click(lowKpiCard);
    });

    expect(screen.getAllByText('Empty Sugar').length).toBeGreaterThan(0);
    expect(screen.queryByText('Cornflakes')).toBeNull();
  });
});
