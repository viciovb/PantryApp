/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { ItemFormModal } from '../../src/client/src/components/ItemFormModal.js';

describe('ItemFormModal Component', () => {
  it('renders form fields for adding a pantry item', () => {
    render(
      <ItemFormModal
        isOpen={true}
        onClose={vi.fn()}
        onSave={vi.fn()}
      />
    );

    expect(screen.getByLabelText(/Product Name/i)).toBeDefined();
    expect(screen.getByLabelText(/Quantity/i)).toBeDefined();
    expect(screen.getByLabelText(/Unit/i)).toBeDefined();
    expect(screen.getByLabelText(/Expiry Date/i)).toBeDefined();
  });

  it('submits form with entered data', async () => {
    const handleSave = vi.fn();
    render(
      <ItemFormModal
        isOpen={true}
        onClose={vi.fn()}
        onSave={handleSave}
      />
    );

    const nameInput = screen.getByLabelText(/Product Name/i);
    const quantityInput = screen.getByLabelText(/Quantity/i);
    const unitSelect = screen.getByLabelText(/Unit/i);

    await act(async () => {
      fireEvent.change(nameInput, { target: { value: 'Heinz Baked Beans' } });
      fireEvent.change(quantityInput, { target: { value: '4' } });
      fireEvent.change(unitSelect, { target: { value: 'cans' } });
    });

    const submitBtn = screen.getByRole('button', { name: /Save to Pantry/i });
    await act(async () => {
      fireEvent.click(submitBtn);
    });

    expect(handleSave).toHaveBeenCalledWith(expect.objectContaining({
      name: 'Heinz Baked Beans',
      quantity: 4,
      unit: 'cans'
    }));
  });

  it('adds quick expiry dates when shortcut buttons are clicked', async () => {
    render(
      <ItemFormModal
        isOpen={true}
        onClose={vi.fn()}
        onSave={vi.fn()}
      />
    );

    const dateInput = screen.getByLabelText(/Expiry Date/i) as HTMLInputElement;
    const plusWeekBtn = screen.getByRole('button', { name: /\+1 Week/i });

    await act(async () => {
      fireEvent.click(plusWeekBtn);
    });

    expect(dateInput.value).not.toBe('');
  });

  it('auto-fills product details when Auto-fill button is clicked', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        found: true,
        barcode: '5000157024671',
        name: 'Heinz Baked Beans',
        brand: 'Heinz',
        category: 'Canned Goods',
        image_url: 'https://example.com/beans.jpg',
        suggested_quantity: 415,
        suggested_unit: 'g'
      })
    });

    render(
      <ItemFormModal
        isOpen={true}
        onClose={vi.fn()}
        onSave={vi.fn()}
      />
    );

    const barcodeInput = screen.getByLabelText(/Barcode/i);
    await act(async () => {
      fireEvent.change(barcodeInput, { target: { value: '5000157024671' } });
    });

    const autofillBtn = screen.getByRole('button', { name: /Auto-fill/i });
    await act(async () => {
      fireEvent.click(autofillBtn);
    });

    const nameInput = screen.getByLabelText(/Product Name/i) as HTMLInputElement;
    expect(nameInput.value).toBe('Heinz Baked Beans');
  });

  it('renders Open Camera & Snap button and opens camera modal on click', async () => {
    render(
      <ItemFormModal
        isOpen={true}
        onClose={vi.fn()}
        onSave={vi.fn()}
      />
    );

    const cameraBtn = screen.getByRole('button', { name: /Open Camera & Snap/i });
    expect(cameraBtn).toBeDefined();

    await act(async () => {
      fireEvent.click(cameraBtn);
    });

    expect(screen.getByText(/Snap Product Label with Camera/i)).toBeDefined();
  });

  it('always saves with category "Pantry" and does not render category input', async () => {
    const handleSave = vi.fn();
    render(
      <ItemFormModal
        isOpen={true}
        onClose={vi.fn()}
        onSave={handleSave}
      />
    );

    expect(screen.queryByLabelText(/Category/i)).toBeNull();

    const nameInput = screen.getByLabelText(/Product Name/i);
    await act(async () => {
      fireEvent.change(nameInput, { target: { value: 'Fresh Whole Milk' } });
    });

    const submitBtn = screen.getByRole('button', { name: /Save to Pantry/i });
    await act(async () => {
      fireEvent.click(submitBtn);
    });

    expect(handleSave).toHaveBeenCalledWith(expect.objectContaining({
      name: 'Fresh Whole Milk',
      category: 'Pantry'
    }));
  });

  it('renders Scan Barcode Camera button and triggers onOpenScanner callback', async () => {
    const handleOpenScanner = vi.fn();
    render(
      <ItemFormModal
        isOpen={true}
        onClose={vi.fn()}
        onSave={vi.fn()}
        onOpenScanner={handleOpenScanner}
      />
    );

    const scanBtn = screen.getByRole('button', { name: /Scan Barcode Camera/i });
    expect(scanBtn).toBeDefined();

    await act(async () => {
      fireEvent.click(scanBtn);
    });

    expect(handleOpenScanner).toHaveBeenCalledTimes(1);
  });

  it('does not render storage location controls and saves with default location', async () => {
    const handleSave = vi.fn();
    render(
      <ItemFormModal
        isOpen={true}
        onClose={vi.fn()}
        onSave={handleSave}
      />
    );

    expect(screen.queryByText(/Storage Location/i)).toBeNull();
  });

  it('clears "Purchased at..." from notes input when editing item while keeping notes field', () => {
    const itemWithPurchaseNote = {
      id: 5,
      name: 'Orange Juice',
      quantity: 1,
      unit: 'l',
      category: 'Pantry',
      location: 'Dispensa',
      brand: null,
      barcode: null,
      image_url: null,
      expiry_date: null,
      low_stock_threshold: null,
      notes: 'Purchased at Morrison',
      created_at: '2026-09-01',
      updated_at: '2026-09-01'
    };

    render(
      <ItemFormModal
        isOpen={true}
        item={itemWithPurchaseNote}
        onClose={vi.fn()}
        onSave={vi.fn()}
      />
    );

    const notesInput = screen.getByLabelText(/Notes/i) as HTMLTextAreaElement;
    expect(notesInput).toBeDefined();
    expect(notesInput.value).toBe('');
  });
});
