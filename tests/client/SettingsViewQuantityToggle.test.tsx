/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { SettingsView } from '../../src/client/src/components/SettingsView.js';

describe('SettingsView Quantity Preferences Section', () => {
  it('renders Pantry & Inventory Preferences section at the top of settings', () => {
    render(
      <SettingsView
        settings={{ track_quantities: 'true' }}
        onSaveSettings={vi.fn()}
        onRestoreComplete={vi.fn()}
        user={{ id: 1, username: 'admin', displayName: 'Admin User', role: 'admin' }}
      />
    );

    // Section title should be visible
    const sectionTitle = screen.getByRole('heading', { name: /Pantry & Inventory Preferences/i });
    expect(sectionTitle).toBeDefined();

    // Verify it appears before the subsequent section (Email & SMTP Settings)
    const emailTitle = screen.getByRole('heading', { name: /Email & SMTP Settings/i });
    expect(
      sectionTitle.compareDocumentPosition(emailTitle) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();

    // Verify only ONE Track Product Quantities toggle exists
    const toggles = screen.getAllByLabelText(/Track Product Quantities/i);
    expect(toggles).toHaveLength(1);
  });
});
