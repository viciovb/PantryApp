/**
 * @vitest-environment jsdom
 */
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { WasteLogModal } from '../../src/client/src/components/WasteLogModal.js';
import { PantryItem } from '../../src/client/src/types.js';

describe('WasteLogModal Component', () => {
  const sampleItem: PantryItem = {
    id: 10,
    barcode: null,
    name: 'Fresh Strawberries',
    brand: null,
    category: 'Produce & Fresh',
    location: 'Frigo',
    image_url: null,
    quantity: 2,
    unit: 'packs',
    expiry_date: '2026-09-08',
    low_stock_threshold: 1,
    notes: null,
    created_at: '',
    updated_at: ''
  };

  it('renders modal with target item name, quantity, and actions', () => {
    render(
      <WasteLogModal
        isOpen={true}
        item={sampleItem}
        onClose={vi.fn()}
        onConfirm={vi.fn()}
      />
    );

    expect(screen.getByText('Registro Consumo & Spreco')).toBeDefined();
    expect(screen.getByText('Fresh Strawberries')).toBeDefined();
    expect(screen.getByText('2 packs')).toBeDefined();
    expect(screen.getAllByText(/Consumato/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Spreco/i).length).toBeGreaterThanOrEqual(1);
  });

  it('submits consumed log on confirm', () => {
    const onConfirm = vi.fn();
    render(
      <WasteLogModal
        isOpen={true}
        item={sampleItem}
        onClose={vi.fn()}
        onConfirm={onConfirm}
      />
    );

    const submitBtn = screen.getByRole('button', { name: /Registra Consumo e Rimuovi/i });
    fireEvent.click(submitBtn);

    expect(onConfirm).toHaveBeenCalledWith(expect.objectContaining({
      item_id: 10,
      name: 'Fresh Strawberries',
      action: 'consumed',
      quantity: 2
    }));
  });

  it('submits wasted log with reason when switching to waste', () => {
    const onConfirm = vi.fn();
    render(
      <WasteLogModal
        isOpen={true}
        item={sampleItem}
        onClose={vi.fn()}
        onConfirm={onConfirm}
      />
    );

    const wasteOptionBtn = screen.getByRole('button', { name: /Spreco/i });
    fireEvent.click(wasteOptionBtn);

    const submitBtn = screen.getByRole('button', { name: /Registra Spreco e Rimuovi/i });
    fireEvent.click(submitBtn);

    expect(onConfirm).toHaveBeenCalledWith(expect.objectContaining({
      item_id: 10,
      name: 'Fresh Strawberries',
      action: 'wasted',
      reason: 'Scaduto'
    }));
  });

  it('allows removing item without recording statistics', () => {
    const onConfirm = vi.fn();
    render(
      <WasteLogModal
        isOpen={true}
        item={sampleItem}
        onClose={vi.fn()}
        onConfirm={onConfirm}
      />
    );

    const skipBtn = screen.getByRole('button', { name: /Elimina senza registrare statistiche/i });
    fireEvent.click(skipBtn);

    expect(onConfirm).toHaveBeenCalledWith(null);
  });
});
