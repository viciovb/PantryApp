/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, act } from '@testing-library/react';
import { AuthProvider, useAuth } from '../../src/client/src/context/AuthContext.js';
import * as api from '../../src/client/src/api.js';

const TestComponent = () => {
  const { user, loading, setupNeeded, isAuthenticated, logout } = useAuth();
  if (loading) return <div>Loading Auth...</div>;
  return (
    <div>
      <div data-testid="setup-needed">{setupNeeded ? 'yes' : 'no'}</div>
      <div data-testid="auth-state">{isAuthenticated ? 'authenticated' : 'unauthenticated'}</div>
      <div data-testid="username">{user?.username || 'none'}</div>
      <button onClick={() => logout()}>Logout</button>
    </div>
  );
};

describe('AuthContext & Provider', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders initial state with setup needed when 0 users', async () => {
    vi.spyOn(api, 'getAuthStatus').mockResolvedValue({
      setupNeeded: true,
      user: null
    });

    await act(async () => {
      render(
        <AuthProvider>
          <TestComponent />
        </AuthProvider>
      );
    });

    expect(screen.getByTestId('setup-needed').textContent).toBe('yes');
    expect(screen.getByTestId('auth-state').textContent).toBe('unauthenticated');
    expect(screen.getByTestId('username').textContent).toBe('none');
  });

  it('renders authenticated state when user session is active', async () => {
    vi.spyOn(api, 'getAuthStatus').mockResolvedValue({
      setupNeeded: false,
      user: {
        id: 1,
        username: 'vicio',
        displayName: 'Vincenzo',
        mfaEnabled: true
      }
    });

    await act(async () => {
      render(
        <AuthProvider>
          <TestComponent />
        </AuthProvider>
      );
    });

    expect(screen.getByTestId('setup-needed').textContent).toBe('no');
    expect(screen.getByTestId('auth-state').textContent).toBe('authenticated');
    expect(screen.getByTestId('username').textContent).toBe('vicio');
  });

  it('handles logout by resetting user state', async () => {
    vi.spyOn(api, 'getAuthStatus').mockResolvedValue({
      setupNeeded: false,
      user: { id: 1, username: 'vicio', displayName: 'Vincenzo', mfaEnabled: false }
    });
    const logoutSpy = vi.spyOn(api, 'logout').mockResolvedValue(undefined);

    await act(async () => {
      render(
        <AuthProvider>
          <TestComponent />
        </AuthProvider>
      );
    });

    expect(screen.getByTestId('auth-state').textContent).toBe('authenticated');

    await act(async () => {
      screen.getByRole('button', { name: 'Logout' }).click();
    });

    expect(logoutSpy).toHaveBeenCalled();
    expect(screen.getByTestId('auth-state').textContent).toBe('unauthenticated');
  });
});
