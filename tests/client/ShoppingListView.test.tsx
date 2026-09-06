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
      name: 'Fresh Strawberries',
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
      name: 'Sparkling Water',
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

  it('renders shopping items and active/completed sections', () => {
    render(
      <ShoppingListView
        items={sampleItems}
        onAddItem={vi.fn()}
        onUpdateItem={vi.fn()}
        onDeleteItem={vi.fn()}
        onClearCompleted={vi.fn()}
        onAutoGenerate={vi.fn()}
        onRestockItem={vi.fn()}
      />
    );

    expect(screen.getByText('Fresh Strawberries')).toBeDefined();
    expect(screen.getByText('Sparkling Water (6 bottles)')).toBeDefined();
    expect(screen.getByText(/To Buy/i)).toBeDefined();
    expect(screen.getByText(/Purchased \/ Completed/i)).toBeDefined();
  });

  it('submits quick add form with name and location', () => {
    const onAddItem = vi.fn();
    render(
      <ShoppingListView
        items={[]}
        onAddItem={onAddItem}
        onUpdateItem={vi.fn()}
        onDeleteItem={vi.fn()}
        onClearCompleted={vi.fn()}
        onAutoGenerate={vi.fn()}
        onRestockItem={vi.fn()}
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
        onRestockItem={vi.fn()}
      />
    );

    const autoBtn = screen.getByRole('button', { name: /Auto-Add Low Stock/i });
    fireEvent.click(autoBtn);

    expect(onAutoGenerate).toHaveBeenCalledTimes(1);
  });
});
