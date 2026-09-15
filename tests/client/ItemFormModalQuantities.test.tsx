/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { ItemFormModal } from '../../src/client/src/components/ItemFormModal.js';

describe('ItemFormModal Quantities Support', () => {
  it('hides quantity and unit fields when trackQuantities is false, defaults on save to 1 pcs', async () => {
    const handleSave = vi.fn();
    render(
      <ItemFormModal
        isOpen={true}
        trackQuantities={false}
        onClose={vi.fn()}
        onSave={handleSave}
      />
    );

    // Quantity and Unit inputs must NOT be present
    expect(screen.queryByLabelText(/Quantity/i)).toBeNull();
    expect(screen.queryByLabelText(/Unit/i)).toBeNull();

    // Fill product name
    const nameInput = screen.getByLabelText(/Product Name/i);
    await act(async () => {
      fireEvent.change(nameInput, { target: { value: 'Olive Oil' } });
    });

    const submitBtn = screen.getByRole('button', { name: /Save to Pantry/i });
    await act(async () => {
      fireEvent.click(submitBtn);
    });

    expect(handleSave).toHaveBeenCalledWith(expect.objectContaining({
      name: 'Olive Oil',
      quantity: 1,
      unit: 'pcs'
    }));
  });

  it('renders quantity and unit fields when trackQuantities is true', () => {
    render(
      <ItemFormModal
        isOpen={true}
        trackQuantities={true}
        onClose={vi.fn()}
        onSave={vi.fn()}
      />
    );

    expect(screen.getByLabelText(/Quantity/i)).toBeDefined();
    expect(screen.getByLabelText(/Unit/i)).toBeDefined();
  });
});
