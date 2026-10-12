/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { ItemFormModal, findDuplicateItem } from '../../src/client/src/components/ItemFormModal.js';
import { PantryItem } from '../../src/client/src/types.js';

describe('ItemFormModal Duplicate Warning & Detection', () => {
  const existingItems: PantryItem[] = [
    {
      id: 1,
      barcode: '1234567890',
      name: 'Rigatoni',
      brand: null,
      category: 'Pantry',
      location: 'Dispensa',
      image_url: null,
      quantity: 1,
      unit: 'pcs',
      expiry_date: null,
      low_stock_threshold: null,
      notes: null,
      created_at: '2026-10-12',
      updated_at: '2026-10-12'
    },
    {
      id: 2,
      barcode: null,
      name: 'French Fries',
      brand: null,
      category: 'Frozen',
      location: 'Freezer',
      image_url: null,
      quantity: 2,
      unit: 'bags',
      expiry_date: null,
      low_stock_threshold: null,
      notes: null,
      created_at: '2026-10-12',
      updated_at: '2026-10-12'
    }
  ];

  it('detects duplicate by name case-insensitively and by barcode', () => {
    // Matching name
    const matchName = findDuplicateItem('rigatoni ', null, existingItems);
    expect(matchName).not.toBeNull();
    expect(matchName?.id).toBe(1);

    // Matching barcode
    const matchBarcode = findDuplicateItem('Other Item', '1234567890', existingItems);
    expect(matchBarcode).not.toBeNull();
    expect(matchBarcode?.id).toBe(1);

    // Non-matching
    const noMatch = findDuplicateItem('Spaghetti', null, existingItems);
    expect(noMatch).toBeNull();

    // Ignoring self when editing
    const ignoreSelf = findDuplicateItem('Rigatoni', null, existingItems, 1);
    expect(ignoreSelf).toBeNull();
  });

  it('renders amber warning banner when trackQuantities is false and duplicate name is entered', () => {
    render(
      <ItemFormModal
        isOpen={true}
        onClose={vi.fn()}
        onSave={vi.fn()}
        trackQuantities={false}
        existingItems={existingItems}
      />
    );

    const nameInput = screen.getByLabelText(/Product Name/i);
    fireEvent.change(nameInput, { target: { value: 'rigatoni' } });

    // Warning banner should appear
    expect(screen.getByText(/is already in your pantry/i)).toBeDefined();
    expect(screen.getByText(/"Rigatoni"/i)).toBeDefined();
  });

  it('does NOT render duplicate warning banner when trackQuantities is true', () => {
    render(
      <ItemFormModal
        isOpen={true}
        onClose={vi.fn()}
        onSave={vi.fn()}
        trackQuantities={true}
        existingItems={existingItems}
      />
    );

    const nameInput = screen.getByLabelText(/Product Name/i);
    fireEvent.change(nameInput, { target: { value: 'rigatoni' } });

    expect(screen.queryByText(/is already in your pantry/i)).toBeNull();
  });
});
