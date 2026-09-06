/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { render, screen, act } from '@testing-library/react';
import { BarcodeScannerModal } from '../../src/client/src/components/BarcodeScannerModal.js';

describe('BarcodeScannerModal Component', () => {
  it('renders scanner modal with manual input and AI photo snap button', async () => {
    await act(async () => {
      render(
        <BarcodeScannerModal
          isOpen={true}
          onClose={vi.fn()}
          onBarcodeDetected={vi.fn()}
        />
      );
    });

    expect(screen.getByText(/Scan Product Barcode/i)).toBeDefined();
    expect(screen.getByPlaceholderText(/e\.g\. 5000128000000/i)).toBeDefined();
    expect(screen.getByRole('button', { name: /Snap with AI/i })).toBeDefined();
  });
});
