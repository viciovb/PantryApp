/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react';
import App from '../../src/client/src/App.js';

describe('App Duplicate Item Quantity Increment', () => {
  let putItemCalled = false;
  let putItemBody: any = null;
  let postItemCalled = false;

  const initialItem = {
    id: 1,
    barcode: '111222333',
    name: 'Rigatoni',
    brand: null,
    category: 'Pantry',
    location: 'Dispensa',
    quantity: 2,
    unit: 'pcs',
    expiry_date: null,
    low_stock_threshold: null,
    notes: null,
    image_url: null,
    created_at: '2026-10-12',
    updated_at: '2026-10-12'
  };

  beforeEach(() => {
    putItemCalled = false;
    putItemBody = null;
    postItemCalled = false;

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
        putItemCalled = true;
        putItemBody = JSON.parse(options.body);
        return Promise.resolve({
          ok: true,
          json: async () => ({
            ...initialItem,
            ...putItemBody
          })
        });
      }
      if (url.includes('/api/items') && options?.method === 'POST') {
        postItemCalled = true;
        const body = JSON.parse(options.body);
        return Promise.resolve({
          ok: true,
          json: async () => ({
            id: 2,
            ...body
          })
        });
      }
      if (url.includes('/api/items') && (!options?.method || options.method === 'GET')) {
        return Promise.resolve({
          ok: true,
          json: async () => [initialItem]
        });
      }
      if (url.includes('/api/settings')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({ track_quantities: 'true' })
        });
      }
      if (url.includes('/api/shopping-list')) {
        return Promise.resolve({
          ok: true,
          json: async () => []
        });
      }
      return Promise.resolve({
        ok: true,
        json: async () => ({})
      });
    });
  });

  it('increments existing item quantity instead of creating duplicate when track_quantities is true', async () => {
    render(<App />);

    // Wait for initial items to load
    await waitFor(() => {
      expect(screen.getByText('Rigatoni')).toBeDefined();
    });

    // Click "Add Item" button
    const addBtn = screen.getByRole('button', { name: /Add Item/i });
    await act(async () => {
      fireEvent.click(addBtn);
    });

    // Fill in product name as "rigatoni" (case-insensitive duplicate)
    const nameInput = screen.getByLabelText(/Product Name/i);
    await act(async () => {
      fireEvent.change(nameInput, { target: { value: 'rigatoni' } });
    });

    // Set quantity to 3
    const qtyInput = screen.getByLabelText(/Quantity/i);
    await act(async () => {
      fireEvent.change(qtyInput, { target: { value: '3' } });
    });

    // Submit form
    const submitBtn = screen.getByRole('button', { name: /Save to Pantry/i });
    await act(async () => {
      fireEvent.click(submitBtn);
    });

    await waitFor(() => {
      expect(putItemCalled).toBe(true);
      expect(putItemBody.quantity).toBe(5); // 2 existing + 3 added = 5
      expect(postItemCalled).toBe(false); // Did NOT create a duplicate item row
    });
  });

  it('creates new item instead of incrementing when track_quantities is false', async () => {
    // Override settings to false
    (global.fetch as any).mockImplementation((url: string, options?: any) => {
      if (url.includes('/api/auth/status')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            setupNeeded: false,
            user: { id: 1, username: 'vicio', displayName: 'Vincenzo', mfaEnabled: false }
          })
        });
      }
      if (url.includes('/api/items') && options?.method === 'POST') {
        postItemCalled = true;
        const body = JSON.parse(options.body);
        return Promise.resolve({
          ok: true,
          json: async () => ({ id: 2, ...body })
        });
      }
      if (url.includes('/api/items') && (!options?.method || options.method === 'GET')) {
        return Promise.resolve({
          ok: true,
          json: async () => [initialItem]
        });
      }
      if (url.includes('/api/settings')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({ track_quantities: 'false' })
        });
      }
      if (url.includes('/api/shopping-list')) {
        return Promise.resolve({ ok: true, json: async () => [] });
      }
      return Promise.resolve({ ok: true, json: async () => ({}) });
    });

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('Rigatoni')).toBeDefined();
    });

    const addBtn = screen.getByRole('button', { name: /Add Item/i });
    await act(async () => {
      fireEvent.click(addBtn);
    });

    const nameInput = screen.getByLabelText(/Product Name/i);
    await act(async () => {
      fireEvent.change(nameInput, { target: { value: 'rigatoni' } });
    });

    // Check that warning banner appears
    expect(screen.getByText(/already in your pantry/i)).toBeDefined();

    const submitBtn = screen.getByRole('button', { name: /Save to Pantry/i });
    await act(async () => {
      fireEvent.click(submitBtn);
    });

    await waitFor(() => {
      expect(postItemCalled).toBe(true);
      expect(putItemCalled).toBe(false);
    });
  });
});
