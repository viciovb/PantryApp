/**
 * @vitest-environment jsdom
 */
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ShoppingListView } from '../../src/client/src/components/ShoppingListView.js';
import { ShoppingItem } from '../../src/client/src/types.js';

describe('ShoppingListView Component', () => {
  const sampleItems: ShoppingItem[] = [
    {
      id: 1,
      name: 'Fresh Strawberries from Local Organic Farm',
      quantity: 2,
      unit: 'packs',
      category: 'Produce & Fresh',
      location: 'Frigo',
      notes: null,
      is_checked: 0,
      created_at: '',
      updated_at: ''
    },
    {
      id: 2,
      name: 'Sparkling Mineral Water Extra Carbonated',
      quantity: 6,
      unit: 'bottles',
      category: 'Beverages',
      location: 'Dispensa',
      notes: null,
      is_checked: 1,
      created_at: '',
      updated_at: ''
    }
  ];

  it('renders shopping items in full and active/completed sections without quantities or restock buttons', () => {
    render(
      <ShoppingListView
        items={sampleItems}
        onAddItem={vi.fn()}
        onUpdateItem={vi.fn()}
        onDeleteItem={vi.fn()}
        onClearCompleted={vi.fn()}
        onAutoGenerate={vi.fn()}
      />
    );

    // Full names displayed
    expect(screen.getByText('Fresh Strawberries from Local Organic Farm')).toBeDefined();
    expect(screen.getByText('Sparkling Mineral Water Extra Carbonated')).toBeDefined();
    expect(screen.getByText(/To Buy/i)).toBeDefined();
    expect(screen.getByText(/Purchased \/ Completed/i)).toBeDefined();

    // No Restock buttons
    expect(screen.queryByRole('button', { name: /Restock/i })).toBeNull();
    expect(screen.queryByTitle(/Restock/i)).toBeNull();

    // No quantity controls (+/-, units)
    expect(screen.queryByRole('button', { name: /\+1/i })).toBeNull();
    expect(screen.queryByText(/6 bottles/i)).toBeNull();
    expect(screen.queryByText(/2 packs/i)).toBeNull();

    // Checkbox and delete buttons exist
    const checkboxes = screen.getAllByRole('button', { name: /Mark as bought|Uncheck/i });
    expect(checkboxes.length).toBe(2);

    const deleteButtons = screen.getAllByRole('button', { name: /Remove from list/i });
    expect(deleteButtons.length).toBe(2);
  });

  it('submits quick add form with name', () => {
    const onAddItem = vi.fn();
    render(
      <ShoppingListView
        items={[]}
        onAddItem={onAddItem}
        onUpdateItem={vi.fn()}
        onDeleteItem={vi.fn()}
        onClearCompleted={vi.fn()}
        onAutoGenerate={vi.fn()}
      />
    );

    const input = screen.getByPlaceholderText(/Add item/i);
    fireEvent.change(input, { target: { value: 'Parmigiano Reggiano' } });

    const addButton = screen.getByRole('button', { name: /^Add$/i });
    fireEvent.click(addButton);

    expect(onAddItem).toHaveBeenCalledTimes(1);
    expect(onAddItem).toHaveBeenCalledWith(expect.objectContaining({
      name: 'Parmigiano Reggiano'
    }));
  });

  it('calls onAutoGenerate when Auto-Add button is clicked', () => {
    const onAutoGenerate = vi.fn();
    render(
      <ShoppingListView
        items={[]}
        onAddItem={vi.fn()}
        onUpdateItem={vi.fn()}
        onDeleteItem={vi.fn()}
        onClearCompleted={vi.fn()}
        onAutoGenerate={onAutoGenerate}
      />
    );

    const autoBtn = screen.getByRole('button', { name: /Auto-Add Low Stock/i });
    fireEvent.click(autoBtn);

    expect(onAutoGenerate).toHaveBeenCalledTimes(1);
  });

  it('toggles item checked status on checkbox click', () => {
    const onUpdateItem = vi.fn();
    render(
      <ShoppingListView
        items={sampleItems}
        onAddItem={vi.fn()}
        onUpdateItem={onUpdateItem}
        onDeleteItem={vi.fn()}
        onClearCompleted={vi.fn()}
        onAutoGenerate={vi.fn()}
      />
    );

    const markBoughtBtn = screen.getByRole('button', { name: 'Mark as bought' });
    fireEvent.click(markBoughtBtn);

    expect(onUpdateItem).toHaveBeenCalledWith(1, { is_checked: true });
  });

  it('calls onDeleteItem on delete button click', () => {
    const onDeleteItem = vi.fn();
    render(
      <ShoppingListView
        items={sampleItems}
        onAddItem={vi.fn()}
        onUpdateItem={vi.fn()}
        onDeleteItem={onDeleteItem}
        onClearCompleted={vi.fn()}
        onAutoGenerate={vi.fn()}
      />
    );

    const deleteButtons = screen.getAllByRole('button', { name: /Remove from list/i });
    fireEvent.click(deleteButtons[0]);

    expect(onDeleteItem).toHaveBeenCalledWith(1);
  });
});
