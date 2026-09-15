/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { SettingsView } from '../../src/client/src/components/SettingsView.js';

describe('SettingsView Quantities Toggle', () => {
  it('renders Track Product Quantities toggle and submits track_quantities value', async () => {
    const handleSave = vi.fn();
    render(
      <SettingsView
        settings={{ track_quantities: 'true' }}
        onSaveSettings={handleSave}
        onRestoreComplete={vi.fn()}
      />
    );

    const toggle = screen.getByLabelText(/Track Product Quantities/i) as HTMLInputElement;
    expect(toggle).toBeDefined();
    expect(toggle.checked).toBe(true);

    // Toggle off
    await act(async () => {
      fireEvent.click(toggle);
    });
    expect(toggle.checked).toBe(false);

    const saveBtn = screen.getByRole('button', { name: /Save Settings/i });
    await act(async () => {
      fireEvent.click(saveBtn);
    });

    expect(handleSave).toHaveBeenCalledWith(expect.objectContaining({
      track_quantities: 'false'
    }));
  });

  it('renders toggle as unchecked when track_quantities is "false"', () => {
    render(
      <SettingsView
        settings={{ track_quantities: 'false' }}
        onSaveSettings={vi.fn()}
        onRestoreComplete={vi.fn()}
      />
    );

    const toggle = screen.getByLabelText(/Track Product Quantities/i) as HTMLInputElement;
    expect(toggle.checked).toBe(false);
  });
});
