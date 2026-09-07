/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { AuthView } from '../../src/client/src/components/AuthView.js';
import { AuthProvider } from '../../src/client/src/context/AuthContext.js';
import * as api from '../../src/client/src/api.js';

describe('AuthView Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(api, 'getAuthStatus').mockResolvedValue({
      setupNeeded: false,
      user: null
    });
  });

  it('renders setup wizard and handles initial onboarding creation', async () => {
    const setupSpy = vi.spyOn(api, 'setupInitial').mockResolvedValue({
      success: true,
      token: 'test-token',
      user: { id: 1, username: 'vicio', displayName: 'Vincenzo', mfaEnabled: false }
    });

    await act(async () => {
      render(
        <AuthProvider>
          <AuthView forcedMode="setup" />
        </AuthProvider>
      );
    });

    expect(screen.getByText(/Configurazione iniziale di sicurezza/i)).toBeDefined();
    expect(screen.getByText(/Il tuo account \(Principale\)/i)).toBeDefined();
    expect(screen.getByText(/Crea account per tua moglie \/ convivente/i)).toBeDefined();

    // Fill primary password and secondary password
    const passwordInputs = screen.getAllByPlaceholderText(/password/i);
    await act(async () => {
      fireEvent.change(passwordInputs[0], { target: { value: 'Secret123!' } });
      fireEvent.change(passwordInputs[1], { target: { value: 'Secret456!' } });
    });

    const submitBtn = screen.getByRole('button', { name: /Salva Credenziali e Inizia/i });
    await act(async () => {
      fireEvent.click(submitBtn);
    });

    expect(setupSpy).toHaveBeenCalledWith(
      expect.objectContaining({ username: 'vicio', displayName: 'Vincenzo', password: 'Secret123!' }),
      expect.objectContaining({ username: 'moglie', displayName: 'Moglie', password: 'Secret456!' })
    );
  });

  it('renders login form and authenticates single password user', async () => {
    const loginSpy = vi.spyOn(api, 'login').mockResolvedValue({
      mfaRequired: false,
      token: 'session-xyz',
      user: { id: 1, username: 'vicio', displayName: 'Vincenzo', mfaEnabled: false }
    });

    await act(async () => {
      render(
        <AuthProvider>
          <AuthView forcedMode="login" />
        </AuthProvider>
      );
    });

    expect(screen.getByText(/Accesso riservato alla dispensa/i)).toBeDefined();

    const usernameInput = screen.getByPlaceholderText(/Nome utente/i);
    const passwordInput = screen.getByPlaceholderText(/Password/i);

    await act(async () => {
      fireEvent.change(usernameInput, { target: { value: 'vicio' } });
      fireEvent.change(passwordInput, { target: { value: 'Secret123!' } });
    });

    const loginBtn = screen.getByRole('button', { name: /Accedi/i });
    await act(async () => {
      fireEvent.click(loginBtn);
    });

    expect(loginSpy).toHaveBeenCalledWith('vicio', 'Secret123!');
  });

  it('handles MFA challenge prompt and verification', async () => {
    vi.spyOn(api, 'login').mockResolvedValue({
      mfaRequired: true,
      challengeToken: 'chal_abc123'
    });
    const verifyMfaSpy = vi.spyOn(api, 'verifyMfa').mockResolvedValue({
      success: true,
      token: 'token_after_mfa',
      user: { id: 1, username: 'vicio', displayName: 'Vincenzo', mfaEnabled: true }
    });

    await act(async () => {
      render(
        <AuthProvider>
          <AuthView forcedMode="login" />
        </AuthProvider>
      );
    });

    const usernameInput = screen.getByPlaceholderText(/Nome utente/i);
    const passwordInput = screen.getByPlaceholderText(/Password/i);

    await act(async () => {
      fireEvent.change(usernameInput, { target: { value: 'vicio' } });
      fireEvent.change(passwordInput, { target: { value: 'Secret123!' } });
      fireEvent.click(screen.getByRole('button', { name: /Accedi/i }));
    });

    // Should now show 6-digit TOTP input
    expect(screen.getByText(/Codice di Verifica/i)).toBeDefined();
    const codeInput = screen.getByPlaceholderText('000000');

    await act(async () => {
      fireEvent.change(codeInput, { target: { value: '123456' } });
    });

    const verifyBtn = screen.getByRole('button', { name: /Verifica ed Entra/i });
    await act(async () => {
      fireEvent.click(verifyBtn);
    });

    expect(verifyMfaSpy).toHaveBeenCalledWith('chal_abc123', '123456');
  });
});
