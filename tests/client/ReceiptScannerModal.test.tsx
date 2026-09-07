/**
 * @vitest-environment jsdom
 */
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ReceiptScannerModal } from '../../src/client/src/components/ReceiptScannerModal.js';
import * as api from '../../src/client/src/api.js';

vi.mock('../../src/client/src/api.js', () => ({
  scanReceiptImage: vi.fn(),
  createItemsBatch: vi.fn()
}));

describe('ReceiptScannerModal Component', () => {
  const onClose = vi.fn();
  const onSaveBatch = vi.fn();
  let mockTrack: any;
  let mockStream: any;

  beforeEach(() => {
    vi.clearAllMocks();

    mockTrack = { stop: vi.fn() };
    mockStream = { getTracks: vi.fn().mockReturnValue([mockTrack]) };

    Object.defineProperty(global.navigator, 'mediaDevices', {
      writable: true,
      value: {
        getUserMedia: vi.fn().mockResolvedValue(mockStream)
      }
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders capture controls (Camera & File upload) when open', () => {
    render(
      <ReceiptScannerModal
        isOpen={true}
        onClose={onClose}
        onSaveBatch={onSaveBatch}
      />
    );

    expect(screen.getByText(/Scan Supermarket Receipt/i)).toBeDefined();
    expect(screen.getByRole('button', { name: /Take Photo/i })).toBeDefined();
    expect(screen.getByText(/Upload Receipt Image/i)).toBeDefined();
  });

  it('does not render when isOpen is false', () => {
    const { container } = render(
      <ReceiptScannerModal
        isOpen={false}
        onClose={onClose}
        onSaveBatch={onSaveBatch}
      />
    );
    expect(container.firstChild).toBeNull();
  });

  it('handles scan success and displays review list with editable items', async () => {
    vi.mocked(api.scanReceiptImage).mockResolvedValueOnce({
      store: 'Esselunga',
      date: '2026-09-07',
      items: [
        { name: 'Latte Intero 1L', quantity: 2, unit: 'l', category: 'Dairy & Eggs', location: 'Frigo' },
        { name: 'Biscotti Mulino Bianco', quantity: 1, unit: 'pcs', category: 'Bakery', location: 'Dispensa' }
      ]
    });

    render(
      <ReceiptScannerModal
        isOpen={true}
        onClose={onClose}
        onSaveBatch={onSaveBatch}
      />
    );

    // Simulate file upload
    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    expect(fileInput).not.toBeNull();

    const file = new File(['mock content'], 'receipt.jpg', { type: 'image/jpeg' });
    Object.defineProperty(fileInput, 'files', { value: [file] });

    // Mock FileReader
    const originalFileReader = window.FileReader;
    class MockFileReader {
      onload: any = null;
      readAsDataURL() {
        if (this.onload) {
          this.onload({ target: { result: 'data:image/jpeg;base64,mockBase64' } });
        }
      }
    }
    window.FileReader = MockFileReader as any;

    fireEvent.change(fileInput);

    await waitFor(() => {
      expect(screen.getByDisplayValue(/Latte Intero 1L/i)).toBeDefined();
      expect(screen.getByDisplayValue(/Biscotti Mulino Bianco/i)).toBeDefined();
    });

    window.FileReader = originalFileReader;

    // Confirm button shows 2 items selected
    const submitBtn = screen.getByRole('button', { name: /Add 2 Items to Pantry/i });
    expect(submitBtn).toBeDefined();

    // Click submit
    fireEvent.click(submitBtn);

    expect(onSaveBatch).toHaveBeenCalledTimes(1);
    expect(onSaveBatch).toHaveBeenCalledWith([
      expect.objectContaining({ name: 'Latte Intero 1L', quantity: 2, location: 'Frigo' }),
      expect.objectContaining({ name: 'Biscotti Mulino Bianco', quantity: 1, location: 'Dispensa' })
    ]);
  });
});
