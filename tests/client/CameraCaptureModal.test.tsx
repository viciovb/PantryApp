/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { CameraCaptureModal } from '../../src/client/src/components/CameraCaptureModal.js';

describe('CameraCaptureModal Component', () => {
  let mockTrack: any;
  let mockStream: any;

  beforeEach(() => {
    mockTrack = {
      stop: vi.fn()
    };
    mockStream = {
      getTracks: vi.fn().mockReturnValue([mockTrack])
    };

    Object.defineProperty(global.navigator, 'mediaDevices', {
      writable: true,
      value: {
        getUserMedia: vi.fn().mockResolvedValue(mockStream)
      }
    });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('renders camera viewfinder and shutter button when open', async () => {
    await act(async () => {
      render(
        <CameraCaptureModal
          isOpen={true}
          onClose={vi.fn()}
          onCapture={vi.fn()}
        />
      );
    });

    expect(screen.getByText(/Capture Product Photo/i)).toBeDefined();
    expect(screen.getByRole('button', { name: /Take Photo/i })).toBeDefined();
  });

  it('stops camera stream when closed', async () => {
    let rerenderFn: any;
    await act(async () => {
      const { rerender } = render(
        <CameraCaptureModal
          isOpen={true}
          onClose={vi.fn()}
          onCapture={vi.fn()}
        />
      );
      rerenderFn = rerender;
    });

    await act(async () => {
      rerenderFn(
        <CameraCaptureModal
          isOpen={false}
          onClose={vi.fn()}
          onCapture={vi.fn()}
        />
      );
    });

    expect(mockTrack.stop).toHaveBeenCalled();
  });
});
