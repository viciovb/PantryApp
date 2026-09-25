/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { DeleteConfirmModal } from '../../src/client/src/components/DeleteConfirmModal.js';

describe('DeleteConfirmModal Component', () => {
  it('does not render when isOpen is false', () => {
    render(
      <DeleteConfirmModal
        isOpen={false}
        itemName="Pasta"
        onConfirmWithShoppingList={vi.fn()}
        onConfirmDeleteOnly={vi.fn()}
        onClose={vi.fn()}
      />
    );

    expect(screen.queryByText(/Pasta/i)).toBeNull();
  });

  it('renders item name and prompt when isOpen is true', () => {
    render(
      <DeleteConfirmModal
        isOpen={true}
        itemName="Latte Intero"
        onConfirmWithShoppingList={vi.fn()}
        onConfirmDeleteOnly={vi.fn()}
        onClose={vi.fn()}
      />
    );

    expect(screen.getByText(/Latte Intero/i)).toBeDefined();
    expect(screen.getByText(/lista della spesa/i)).toBeDefined();
    expect(screen.getByRole('button', { name: /Aggiungi alla Spesa ed Elimina/i })).toBeDefined();
    expect(screen.getByRole('button', { name: /Elimina soltanto/i })).toBeDefined();
    expect(screen.getByRole('button', { name: /Annulla/i })).toBeDefined();
  });

  it('calls onConfirmWithShoppingList when clicking primary action', () => {
    const handleAddAndDel = vi.fn();
    render(
      <DeleteConfirmModal
        isOpen={true}
        itemName="Uova"
        onConfirmWithShoppingList={handleAddAndDel}
        onConfirmDeleteOnly={vi.fn()}
        onClose={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Aggiungi alla Spesa ed Elimina/i }));
    expect(handleAddAndDel).toHaveBeenCalledTimes(1);
  });

  it('calls onConfirmDeleteOnly when clicking secondary delete action', () => {
    const handleDeleteOnly = vi.fn();
    render(
      <DeleteConfirmModal
        isOpen={true}
        itemName="Pane"
        onConfirmWithShoppingList={vi.fn()}
        onConfirmDeleteOnly={handleDeleteOnly}
        onClose={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Elimina soltanto/i }));
    expect(handleDeleteOnly).toHaveBeenCalledTimes(1);
  });

  it('calls onClose when clicking cancel button', () => {
    const handleClose = vi.fn();
    render(
      <DeleteConfirmModal
        isOpen={true}
        itemName="Mela"
        onConfirmWithShoppingList={vi.fn()}
        onConfirmDeleteOnly={vi.fn()}
        onClose={handleClose}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Annulla/i }));
    expect(handleClose).toHaveBeenCalledTimes(1);
  });
});
