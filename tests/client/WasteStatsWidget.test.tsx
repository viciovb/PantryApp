/**
 * @vitest-environment jsdom
 */
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { WasteStatsWidget } from '../../src/client/src/components/WasteStatsWidget.js';
import { WasteStats } from '../../src/client/src/types.js';

describe('WasteStatsWidget Component', () => {
  it('renders encouraging empty state when totalLogged is 0', () => {
    const emptyStats: WasteStats = {
      totalLogged: 0,
      consumedCount: 0,
      wastedCount: 0,
      wasteRate: 0,
      savedRate: 100,
      reasonsBreakdown: [],
      categoriesBreakdown: [],
      recentLogs: []
    };

    render(<WasteStatsWidget stats={emptyStats} />);

    expect(screen.getByText(/Impatto & Anti-Spreco/i)).toBeDefined();
    expect(screen.getByText(/Nessun alimento registrato come consumato o sprecato/i)).toBeDefined();
  });

  it('renders metrics, rates, and breakdown when stats exist', () => {
    const filledStats: WasteStats = {
      totalLogged: 10,
      consumedCount: 8,
      wastedCount: 2,
      wasteRate: 20,
      savedRate: 80,
      reasonsBreakdown: [{ reason: 'Scaduto', count: 2 }],
      categoriesBreakdown: [{ category: 'Dairy', count: 2 }],
      recentLogs: [
        {
          id: 1,
          item_id: null,
          name: 'Greek Yogurt',
          category: 'Dairy',
          location: 'Frigo',
          quantity: 1,
          unit: 'pcs',
          action: 'wasted',
          reason: 'Scaduto',
          logged_at: '2026-09-06'
        }
      ]
    };

    render(<WasteStatsWidget stats={filledStats} />);

    expect(screen.getByText('8')).toBeDefined(); // Consumed count
    expect(screen.getAllByText('2').length).toBeGreaterThanOrEqual(1); // Wasted count & reason count
    expect(screen.getByText('80%')).toBeDefined(); // Saved rate
    expect(screen.getByText('Greek Yogurt')).toBeDefined();
    expect(screen.getAllByText('Scaduto').length).toBeGreaterThanOrEqual(1);
  });

  it('calls onEditLog and onDeleteLog when action buttons are clicked', () => {
    const handleEdit = vi.fn();
    const handleDelete = vi.fn();
    vi.spyOn(window, 'confirm').mockImplementation(() => true);

    const stats: WasteStats = {
      totalLogged: 1,
      consumedCount: 1,
      wastedCount: 0,
      wasteRate: 0,
      savedRate: 100,
      reasonsBreakdown: [],
      categoriesBreakdown: [],
      recentLogs: [
        {
          id: 42,
          item_id: null,
          name: 'Apples',
          category: 'Produce',
          location: 'Pantry',
          quantity: 2,
          unit: 'pcs',
          action: 'consumed',
          reason: 'Snack',
          logged_at: '2026-09-06'
        }
      ]
    };

    render(
      <WasteStatsWidget
        stats={stats}
        onEditLog={handleEdit}
        onDeleteLog={handleDelete}
      />
    );

    const editBtn = screen.getByRole('button', { name: /Edit entry/i });
    const deleteBtn = screen.getByRole('button', { name: /Delete entry/i });

    fireEvent.click(editBtn);
    expect(handleEdit).toHaveBeenCalledWith(expect.objectContaining({ id: 42, name: 'Apples' }));

    fireEvent.click(deleteBtn);
    expect(handleDelete).toHaveBeenCalledWith(42);
  });
});
