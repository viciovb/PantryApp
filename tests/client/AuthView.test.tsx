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

  it('renders setup wizard and handles initial onboarding creation in English', async () => {
    const setupSpy = vi.spyOn(api, 'setupInitial').mockResolvedValue({
      success: true,
      token: 'test-token',
      user: { id: 1, username: 'vicio', displayName: 'Vincenzo', email: 'viciovb@gmail.com', mfaEnabled: false }
    });

    await act(async () => {
      render(
        <AuthProvider>
          <AuthView forcedMode="setup" />
        </AuthProvider>
      );
    });

    expect(screen.getByText(/Initial Security Setup/i)).toBeDefined();
    expect(screen.getByText(/Your Account \(Primary\)/i)).toBeDefined();
    expect(screen.getByText(/Create account for your spouse \/ family member/i)).toBeDefined();

    // Fill primary password and secondary password
    const passwordInputs = screen.getAllByPlaceholderText(/password/i);
    await act(async () => {
      fireEvent.change(passwordInputs[0], { target: { value: 'Secret123!' } });
      fireEvent.change(passwordInputs[1], { target: { value: 'Secret456!' } });
    });

    const submitBtn = screen.getByRole('button', { name: /Save Credentials & Get Started/i });
    await act(async () => {
      fireEvent.click(submitBtn);
    });

    expect(setupSpy).toHaveBeenCalledWith(
      expect.objectContaining({ username: 'vicio', displayName: 'Vincenzo', email: 'viciovb@gmail.com', password: 'Secret123!' }),
      expect.objectContaining({ username: 'alessia', displayName: 'Alessia', email: 'alecip88@gmail.com', password: 'Secret456!' })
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

    expect(screen.getByText(/Restricted Pantry Access/i)).toBeDefined();

    const identifierInput = screen.getByPlaceholderText(/Username or Email/i);
    const passwordInput = screen.getByPlaceholderText(/Password/i);

    await act(async () => {
      fireEvent.change(identifierInput, { target: { value: 'vicio' } });
      fireEvent.change(passwordInput, { target: { value: 'Secret123!' } });
    });

    const loginBtn = screen.getByRole('button', { name: /Sign In/i });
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

    const identifierInput = screen.getByPlaceholderText(/Username or Email/i);
    const passwordInput = screen.getByPlaceholderText(/Password/i);

    await act(async () => {
      fireEvent.change(identifierInput, { target: { value: 'vicio' } });
      fireEvent.change(passwordInput, { target: { value: 'Secret123!' } });
      fireEvent.click(screen.getByRole('button', { name: /Sign In/i }));
    });

    // Should now show 6-digit TOTP input
    expect(screen.getByText(/Verification Code/i)).toBeDefined();
    const codeInput = screen.getByPlaceholderText('000000');

    await act(async () => {
      fireEvent.change(codeInput, { target: { value: '123456' } });
    });

    const verifyBtn = screen.getByRole('button', { name: /Verify and Enter/i });
    await act(async () => {
      fireEvent.click(verifyBtn);
    });

    expect(verifyMfaSpy).toHaveBeenCalledWith('chal_abc123', '123456');
  });

  it('navigates to forgot password and submits reset request', async () => {
    const forgotSpy = vi.spyOn(api, 'requestPasswordReset').mockResolvedValue({
      success: true,
      message: 'If an account matches this email, a reset link has been sent.'
    });

    await act(async () => {
      render(
        <AuthProvider>
          <AuthView forcedMode="login" />
        </AuthProvider>
      );
    });

    // Click "Forgot password?"
    const forgotLink = screen.getByRole('button', { name: /Forgot password\?/i });
    await act(async () => {
      fireEvent.click(forgotLink);
    });

    expect(screen.getByText(/Password Recovery/i)).toBeDefined();

    const emailInput = screen.getByPlaceholderText(/viciovb@gmail\.com/i);
    await act(async () => {
      fireEvent.change(emailInput, { target: { value: 'viciovb@gmail.com' } });
    });

    const sendBtn = screen.getByRole('button', { name: /Send Reset Link/i });
    await act(async () => {
      fireEvent.click(sendBtn);
    });

    expect(forgotSpy).toHaveBeenCalledWith('viciovb@gmail.com');
    expect(screen.getByText(/If an account matches this email/i)).toBeDefined();
  });

  it('handles reset password flow with token and MFA', async () => {
    vi.spyOn(api, 'verifyResetToken').mockResolvedValue({
      valid: true,
      username: 'vicio',
      email: 'viciovb@gmail.com',
      mfaRequired: true
    });

    const resetSpy = vi.spyOn(api, 'submitPasswordReset').mockResolvedValue({
      success: true,
      message: 'Password reset successfully.'
    });

    const clearSpy = vi.fn();

    await act(async () => {
      render(
        <AuthProvider>
          <AuthView resetToken="valid-token-123" onClearResetToken={clearSpy} />
        </AuthProvider>
      );
    });

    expect(screen.getByText(/Reset Your Password/i)).toBeDefined();
    expect(screen.getAllByText(/vicio/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/MFA Verification Code/i)).toBeDefined();

    const newPwdInput = screen.getByPlaceholderText(/At least 8 characters/i);
    const confirmPwdInput = screen.getByPlaceholderText(/Re-enter password/i);
    const mfaInput = screen.getByPlaceholderText('000000');

    await act(async () => {
      fireEvent.change(newPwdInput, { target: { value: 'NewSuperPassword123!' } });
      fireEvent.change(confirmPwdInput, { target: { value: 'NewSuperPassword123!' } });
      fireEvent.change(mfaInput, { target: { value: '654321' } });
    });

    const submitBtn = screen.getByRole('button', { name: /Reset Password/i });
    await act(async () => {
      fireEvent.click(submitBtn);
    });

    expect(resetSpy).toHaveBeenCalledWith({
      token: 'valid-token-123',
      newPassword: 'NewSuperPassword123!',
      mfaCode: '654321'
    });
    expect(clearSpy).toHaveBeenCalled();
  });

  it('displays error and recovery option when reset token is invalid or expired', async () => {
    vi.spyOn(api, 'verifyResetToken').mockResolvedValue({
      valid: false,
      error: 'This password reset link is invalid or has expired.'
    });

    const clearSpy = vi.fn();

    await act(async () => {
      render(
        <AuthProvider>
          <AuthView resetToken="expired-or-bad-token" onClearResetToken={clearSpy} />
        </AuthProvider>
      );
    });

    expect(screen.getByText(/Invalid or Expired Link/i)).toBeDefined();
    expect(screen.getByText(/This password reset link is invalid, has expired/i)).toBeDefined();

    const requestNewBtn = screen.getByRole('button', { name: /Request a New Link/i });
    await act(async () => {
      fireEvent.click(requestNewBtn);
    });

    expect(clearSpy).toHaveBeenCalled();
    expect(screen.getByText(/Password Recovery/i)).toBeDefined();
  });
});
