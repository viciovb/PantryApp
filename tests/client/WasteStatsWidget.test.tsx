/**
 * @vitest-environment jsdom
 */
import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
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
});
