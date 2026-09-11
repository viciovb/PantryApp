/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { Navbar } from '../../src/client/src/components/Navbar.js';

describe('Navbar Component', () => {
  it('renders brand and navigation links correctly', () => {
    const handleSelectTab = vi.fn();
    render(
      <Navbar
        currentTab="dashboard"
        onSelectTab={handleSelectTab}
        onOpenAddModal={vi.fn()}
      />
    );

    expect(screen.getByText(/Pantry Hub/i)).toBeDefined();
    // Brand click navigates to dashboard
    fireEvent.click(screen.getByText(/Pantry Hub/i));
    expect(handleSelectTab).toHaveBeenCalledWith('dashboard');
  });

  it('renders both desktop and mobile Add Item buttons and triggers onOpenAddModal', () => {
    const handleOpenAdd = vi.fn();
    render(
      <Navbar
        currentTab="dashboard"
        onSelectTab={vi.fn()}
        onOpenAddModal={handleOpenAdd}
      />
    );

    const addButtons = screen.getAllByRole('button', { name: /Add \/ Scan Item/i });
    expect(addButtons.length).toBe(2);

    // Click desktop button
    fireEvent.click(addButtons[0]);
    expect(handleOpenAdd).toHaveBeenCalledTimes(1);

    // Click mobile center action button
    fireEvent.click(addButtons[1]);
    expect(handleOpenAdd).toHaveBeenCalledTimes(2);
  });

  it('handles mobile bottom navigation tab selections and badges', () => {
    const handleSelectTab = vi.fn();
    render(
      <Navbar
        currentTab="dashboard"
        onSelectTab={handleSelectTab}
        onOpenAddModal={vi.fn()}
        expiringCount={2}
        lowStockCount={3}
        shoppingCount={4}
      />
    );

    // Dashboard alerts badge: 2 + 3 = 5 (rendered in both desktop nav and mobile bottom bar)
    const alertBadges = screen.getAllByText('5');
    expect(alertBadges.length).toBe(2);

    // Shopping count badge: 4 (rendered in both desktop nav and mobile bottom bar)
    const shoppingBadges = screen.getAllByText('4');
    expect(shoppingBadges.length).toBe(2);

    // Mobile tabs
    fireEvent.click(screen.getByRole('button', { name: /^Pantry$/i }));
    expect(handleSelectTab).toHaveBeenCalledWith('inventory');

    fireEvent.click(screen.getByRole('button', { name: /^Shopping \d+$/i }));
    expect(handleSelectTab).toHaveBeenCalledWith('shopping');

    fireEvent.click(screen.getByRole('button', { name: /^Cook$/i }));
    expect(handleSelectTab).toHaveBeenCalledWith('recipes');
  });

  it('handles mobile settings button and theme toggle', () => {
    const handleSelectTab = vi.fn();
    const handleToggleTheme = vi.fn();

    render(
      <Navbar
        currentTab="dashboard"
        onSelectTab={handleSelectTab}
        onOpenAddModal={vi.fn()}
        theme="light"
        onToggleTheme={handleToggleTheme}
      />
    );

    // Mobile settings button
    const settingsButtons = screen.getAllByRole('button', { name: /Settings/i });
    expect(settingsButtons.length).toBeGreaterThan(0);
    fireEvent.click(settingsButtons[settingsButtons.length - 1]);
    expect(handleSelectTab).toHaveBeenCalledWith('settings');

    // Theme toggle button
    const themeBtn = screen.getByRole('button', { name: /Switch to dark mode/i });
    fireEvent.click(themeBtn);
    expect(handleToggleTheme).toHaveBeenCalledTimes(1);
  });
});
