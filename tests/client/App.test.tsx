/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import App from '../../src/client/src/App.js';

describe('App Shell & Navigation', () => {
  beforeEach(() => {
    // Mock global fetch for initial data load
    global.fetch = vi.fn().mockImplementation((url: string) => {
      if (url.includes('/api/auth/status')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            setupNeeded: false,
            user: { id: 1, username: 'vicio', displayName: 'Vincenzo', mfaEnabled: false }
          })
        });
      }
      if (url.includes('/api/items')) {
        return Promise.resolve({
          ok: true,
          json: async () => []
        });
      }
      if (url.includes('/api/settings')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({ default_low_stock_threshold: '1' })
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

  it('renders application brand title and navigation links', async () => {
    await act(async () => {
      render(<App />);
    });
    expect(screen.getByText(/Pantry Hub/i)).toBeDefined();
    expect(screen.getAllByRole('button', { name: /Dashboard/i }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('button', { name: /What to Cook/i }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('button', { name: /Settings/i }).length).toBeGreaterThan(0);
  });

  it('switches tabs on click', async () => {
    await act(async () => {
      render(<App />);
    });
    const whatToCookBtn = screen.getAllByRole('button', { name: /What to Cook/i })[0];
    await act(async () => {
      fireEvent.click(whatToCookBtn);
    });

    expect(screen.getByText(/Your Pantry is Empty|What Can I Cook/i)).toBeDefined();
  });

  it('opens add modal, enters item and saves it via POST', async () => {
    let postBody: any = null;
    global.fetch = vi.fn().mockImplementation((url: string, opts?: any) => {
      if (url.includes('/api/auth/status')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            setupNeeded: false,
            user: { id: 1, username: 'vicio', displayName: 'Vincenzo', mfaEnabled: false }
          })
        });
      }
      if (opts?.method === 'POST' && url.includes('/api/items')) {
        postBody = JSON.parse(opts.body);
        return Promise.resolve({
          ok: true,
          json: async () => ({ id: 1, ...postBody, created_at: '', updated_at: '' })
        });
      }
      if (url.includes('/api/items')) {
        return Promise.resolve({ ok: true, json: async () => [] });
      }
      if (url.includes('/api/settings')) {
        return Promise.resolve({ ok: true, json: async () => ({ default_low_stock_threshold: '1' }) });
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

    await act(async () => {
      render(<App />);
    });

    const addBtn = screen.getAllByRole('button', { name: /Add \/ Scan Item/i })[0];
    await act(async () => {
      fireEvent.click(addBtn);
    });

    const nameInput = screen.getByLabelText(/Product Name/i);
    await act(async () => {
      fireEvent.change(nameInput, { target: { value: 'Organic Eggs' } });
    });

    const saveBtn = screen.getByRole('button', { name: /Save to Pantry/i });
    await act(async () => {
      fireEvent.click(saveBtn);
    });

    expect(postBody).not.toBeNull();
    expect(postBody.name).toBe('Organic Eggs');
  });

  it('correctly creates new item via POST when editingItem has id 0 (e.g. from barcode scan)', async () => {
    let methodCalled = '';
    let postBody: any = null;

    global.fetch = vi.fn().mockImplementation((url: string, opts?: any) => {
      if (url.includes('/api/auth/status')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            setupNeeded: false,
            user: { id: 1, username: 'vicio', displayName: 'Vincenzo', mfaEnabled: false }
          })
        });
      }
      if (url.includes('/api/items') && opts?.method === 'POST') {
        methodCalled = 'POST';
        postBody = JSON.parse(opts.body);
        return Promise.resolve({
          ok: true,
          json: async () => ({ id: 2, ...postBody, created_at: '', updated_at: '' })
        });
      }
      if (url.includes('/api/items/0') && opts?.method === 'PUT') {
        methodCalled = 'PUT_0';
        return Promise.resolve({
          ok: false,
          status: 404,
          json: async () => ({ error: 'Not found' })
        });
      }
      if (url.includes('/api/items')) {
        return Promise.resolve({ ok: true, json: async () => [] });
      }
      if (url.includes('/api/settings')) {
        return Promise.resolve({ ok: true, json: async () => ({ default_low_stock_threshold: '1' }) });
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
      if (url.includes('/api/products/lookup/5000128000000')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            found: true,
            barcode: '5000128000000',
            name: 'Scanned Baked Beans',
            suggested_quantity: 1,
            suggested_unit: 'cans'
          })
        });
      }
      return Promise.resolve({ ok: true, json: async () => ({}) });
    });

    await act(async () => {
      render(<App />);
    });

    // Click Add / Scan Item button
    const addBtn = screen.getAllByRole('button', { name: /Add \/ Scan Item/i })[0];
    await act(async () => {
      fireEvent.click(addBtn);
    });

    // Click Scan button inside the ItemFormModal
    const scanBtn = screen.getByRole('button', { name: /Scan Barcode Camera/i });
    await act(async () => {
      fireEvent.click(scanBtn);
    });

    // Enter barcode manually in the scanner modal
    const barcodeInput = screen.getByPlaceholderText(/e\.g\. 5000128000000/i);
    await act(async () => {
      fireEvent.change(barcodeInput, { target: { value: '5000128000000' } });
    });

    const submitBarcodeBtn = screen.getByRole('button', { name: /Submit/i });
    await act(async () => {
      fireEvent.click(submitBarcodeBtn);
    });

    // Now ItemFormModal should open with "Scanned Baked Beans" and id: 0
    const saveBtn = await screen.findByRole('button', { name: /Save to Pantry/i });
    await act(async () => {
      fireEvent.click(saveBtn);
    });

    expect(methodCalled).toBe('POST');
    expect(postBody.name).toBe('Scanned Baked Beans');
  });

  it('renders setup wizard when setup is needed (0 users in db)', async () => {
    global.fetch = vi.fn().mockImplementation((url: string) => {
      if (url.includes('/api/auth/status')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({ setupNeeded: true, user: null })
        });
      }
      return Promise.resolve({ ok: true, json: async () => ({}) });
    });

    await act(async () => {
      render(<App />);
    });

    expect(screen.getByText(/Initial Security Setup/i)).toBeDefined();
    expect(screen.getByRole('button', { name: /Save Credentials & Get Started/i })).toBeDefined();
  });

  it('renders login screen when unauthenticated', async () => {
    global.fetch = vi.fn().mockImplementation((url: string) => {
      if (url.includes('/api/auth/status')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({ setupNeeded: false, user: null })
        });
      }
      return Promise.resolve({ ok: true, json: async () => ({}) });
    });

    await act(async () => {
      render(<App />);
    });

    expect(screen.getByText(/Restricted Pantry Access/i)).toBeDefined();
    expect(screen.getByRole('button', { name: /Sign In/i })).toBeDefined();
  });

  it('adds item to shopping list and prevents duplicates with toast feedback', async () => {
    let shoppingPostCount = 0;
    const mockPantryItems = [
      {
        id: 1,
        name: 'Olive Oil',
        brand: 'Bertolli',
        category: 'Oils & Condiments',
        location: 'Dispensa',
        quantity: 0,
        unit: 'l',
        expiry_date: null,
        created_at: '2026-09-01',
        updated_at: '2026-09-01'
      }
    ];

    global.fetch = vi.fn().mockImplementation((url: string, opts?: any) => {
      if (url.includes('/api/auth/status')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({ setupNeeded: false, user: { id: 1, username: 'vicio', displayName: 'Vincenzo' } })
        });
      }
      if (url.includes('/api/items')) {
        return Promise.resolve({ ok: true, json: async () => mockPantryItems });
      }
      if (url.includes('/api/settings')) {
        return Promise.resolve({ ok: true, json: async () => ({}) });
      }
      if (url.includes('/api/shopping-list')) {
        if (opts?.method === 'POST') {
          shoppingPostCount++;
          return Promise.resolve({
            ok: true,
            json: async () => ({ id: 101, name: 'Olive Oil', quantity: 1, unit: 'l', is_checked: 0 })
          });
        }
        return Promise.resolve({ ok: true, json: async () => [] });
      }
      if (url.includes('/api/waste/stats')) {
        return Promise.resolve({ ok: true, json: async () => null });
      }
      return Promise.resolve({ ok: true, json: async () => ({}) });
    });

    await act(async () => {
      render(<App />);
    });

    // Find the Grocery button on Olive Oil card
    const groceryBtn = await screen.findByRole('button', { name: /grocery/i });
    await act(async () => {
      fireEvent.click(groceryBtn);
    });

    expect(shoppingPostCount).toBe(1);
    expect(screen.getByText(/Added "Olive Oil" to shopping list/i)).toBeDefined();

    // Second click on Grocery button should prevent duplicate
    await act(async () => {
      fireEvent.click(groceryBtn);
    });

    expect(shoppingPostCount).toBe(1);
    expect(screen.getByText(/"Olive Oil" is already in your shopping list/i)).toBeDefined();
  });
});
