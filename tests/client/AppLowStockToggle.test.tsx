/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import App from '../../src/client/src/App.js';

describe('App Low Stock Toggle & Zero Quantity Handling', () => {
  let currentQuantity = 2;
  const initialItem = {
    id: 1,
    barcode: '1234567890123',
    name: 'Extra Virgin Olive Oil',
    brand: 'Monini',
    category: 'Oils & Vinegars',
    location: 'Dispensa',
    quantity: 2,
    unit: 'bottles',
    expiry_date: '2028-12-31',
    low_stock_threshold: null,
    notes: 'For salads',
    image_url: null,
    created_at: '2026-09-01',
    updated_at: '2026-09-01'
  };

  beforeEach(() => {
    currentQuantity = 2;
    global.fetch = vi.fn().mockImplementation((url: string, options?: any) => {
      if (url.includes('/api/auth/status')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            setupNeeded: false,
            user: { id: 1, username: 'vicio', displayName: 'Vincenzo', mfaEnabled: false }
          })
        });
      }
      if (url.includes('/api/items/1') && options?.method === 'PUT') {
        const body = JSON.parse(options.body);
        currentQuantity = body.quantity;
        return Promise.resolve({
          ok: true,
          json: async () => ({
            ...initialItem,
            quantity: currentQuantity
          })
        });
      }
      if (url.includes('/api/items') && (!options?.method || options.method === 'GET')) {
        return Promise.resolve({
          ok: true,
          json: async () => [{ ...initialItem, quantity: currentQuantity }]
        });
      }
      if (url.includes('/api/settings')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({ default_low_stock_threshold: '1', track_quantities: 'true' })
        });
      }
      if (url.includes('/api/shopping-list')) {
        return Promise.resolve({ ok: true, json: async () => [] });
      }
      if (url.includes('/api/waste/stats')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            totalLogged: 0,
            consumedCount: 0,
            wastedCount: 0,
            wasteRate: 0,
            savedRate: 100,
            reasonsBreakdown: [],
            categoriesBreakdown: [],
            recentLogs: []
          })
        });
      }
      return Promise.resolve({ ok: true, json: async () => ({}) });
    });
  });

  it('sets quantity to 0 on Low button click without deleting the item', async () => {
    await act(async () => {
      render(<App />);
    });

    // Check item is rendered
    expect(screen.getByText('Extra Virgin Olive Oil')).toBeDefined();

    // Check Low KPI count is initially 0
    const lowKpi = screen.getByLabelText('kpi-low');
    expect(lowKpi.textContent).toContain('0');

    // Click Low button on the item card
    const lowBtn = screen.getByTitle(/Mark as Low/i);
    await act(async () => {
      fireEvent.click(lowBtn);
    });

    // Verify PUT was called with quantity: 0
    const putCalls = (global.fetch as any).mock.calls.filter(
      (call: any[]) => call[0].includes('/api/items/1') && call[1]?.method === 'PUT'
    );
    expect(putCalls.length).toBeGreaterThan(0);
    const lastPutBody = JSON.parse(putCalls[putCalls.length - 1][1].body);
    expect(lastPutBody.quantity).toBe(0);

    // Verify DELETE was NEVER called
    const deleteCalls = (global.fetch as any).mock.calls.filter(
      (call: any[]) => call[1]?.method === 'DELETE'
    );
    expect(deleteCalls.length).toBe(0);

    // Verify Low KPI counter incremented to 1
    expect(lowKpi.textContent).toContain('1');
  });
});
