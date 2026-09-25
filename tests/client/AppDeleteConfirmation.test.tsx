// @vitest-environment jsdom
import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import App from '../../src/client/src/App.js';

vi.mock('../../src/client/src/context/AuthContext.js', () => ({
  AuthProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useAuth: () => ({
    user: { id: 1, username: 'admin', displayName: 'Admin', role: 'admin' },
    isAuthenticated: true,
    setupNeeded: false,
    loading: false
  })
}));

const mockItems = [
  {
    id: 1,
    name: 'Pasta Penne',
    quantity: 2,
    unit: 'pz',
    category: 'Pantry',
    location: 'Dispensa',
    expiry_date: '2026-12-31'
  }
];

describe('App Delete Confirmation Flow', () => {
  let shoppingCalls: any[] = [];
  let deleteCalls: number[] = [];

  beforeEach(() => {
    vi.clearAllMocks();
    shoppingCalls = [];
    deleteCalls = [];

    vi.spyOn(global, 'fetch').mockImplementation((url: any, opts: any) => {
      const urlStr = String(url);
      if (urlStr.includes('/api/items') && opts?.method === 'DELETE') {
        const id = parseInt(urlStr.split('/').pop() || '0');
        deleteCalls.push(id);
        return Promise.resolve({ ok: true, json: async () => ({ success: true }) } as Response);
      }
      if (urlStr.includes('/api/items')) {
        return Promise.resolve({ ok: true, json: async () => mockItems } as Response);
      }
      if (urlStr.includes('/api/settings')) {
        return Promise.resolve({ ok: true, json: async () => ({ default_low_stock_threshold: '1' }) } as Response);
      }
      if (urlStr.includes('/api/shopping-list')) {
        if (opts?.method === 'POST') {
          const body = JSON.parse(opts.body);
          shoppingCalls.push(body);
          return Promise.resolve({
            ok: true,
            json: async () => ({ id: 101, ...body, is_checked: 0 })
          } as Response);
        }
        return Promise.resolve({ ok: true, json: async () => [] } as Response);
      }
      return Promise.resolve({ ok: true, json: async () => ({}) } as Response);
    });
  });

  it('opens DeleteConfirmModal when trash button is clicked and cancels correctly', async () => {
    await act(async () => {
      render(<App />);
    });

    expect(await screen.findByText('Pasta Penne')).toBeDefined();

    // Click delete button
    const deleteBtn = screen.getByRole('button', { name: 'Delete' });
    await act(async () => {
      fireEvent.click(deleteBtn);
    });

    // Modal appears
    expect(screen.getByText('Elimina Prodotto')).toBeDefined();
    expect(screen.getByText(/Vuoi inserire/i)).toBeDefined();

    // Click cancel
    const cancelBtn = screen.getByRole('button', { name: 'Annulla' });
    await act(async () => {
      fireEvent.click(cancelBtn);
    });

    // Modal disappears and no delete happened
    expect(screen.queryByText('Elimina Prodotto')).toBeNull();
    expect(deleteCalls.length).toBe(0);
    expect(shoppingCalls.length).toBe(0);
    expect(screen.getByText('Pasta Penne')).toBeDefined();
  });

  it('deletes item and adds to shopping list when choosing "Aggiungi alla Spesa ed Elimina"', async () => {
    await act(async () => {
      render(<App />);
    });

    expect(await screen.findByText('Pasta Penne')).toBeDefined();

    const deleteBtn = screen.getByRole('button', { name: 'Delete' });
    await act(async () => {
      fireEvent.click(deleteBtn);
    });

    const addAndDelBtn = screen.getByRole('button', { name: /Aggiungi alla Spesa ed Elimina/i });
    await act(async () => {
      fireEvent.click(addAndDelBtn);
    });

    await waitFor(() => {
      expect(deleteCalls).toContain(1);
    });

    expect(shoppingCalls.length).toBe(1);
    expect(shoppingCalls[0].name).toBe('Pasta Penne');
    expect(shoppingCalls[0].category).toBe('Pantry');

    // Item is removed from the view
    expect(screen.queryByText('Pasta Penne')).toBeNull();
  });

  it('deletes item without adding to shopping list when choosing "Elimina soltanto"', async () => {
    await act(async () => {
      render(<App />);
    });

    expect(await screen.findByText('Pasta Penne')).toBeDefined();

    const deleteBtn = screen.getByRole('button', { name: 'Delete' });
    await act(async () => {
      fireEvent.click(deleteBtn);
    });

    const delOnlyBtn = screen.getByRole('button', { name: /Elimina soltanto/i });
    await act(async () => {
      fireEvent.click(delOnlyBtn);
    });

    await waitFor(() => {
      expect(deleteCalls).toContain(1);
    });

    expect(shoppingCalls.length).toBe(0);
    expect(screen.queryByText('Pasta Penne')).toBeNull();
  });
});
