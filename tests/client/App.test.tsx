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
});
