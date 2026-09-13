/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { SettingsView } from '../../src/client/src/components/SettingsView.js';
import { AuthProvider } from '../../src/client/src/context/AuthContext.js';
import * as api from '../../src/client/src/api.js';

describe('SettingsView Component', () => {
  it('renders settings fields and backup buttons', () => {
    render(
      <SettingsView
        settings={{ default_low_stock_threshold: '2', gemini_api_key: '' }}
        onSaveSettings={vi.fn()}
        onRestoreComplete={vi.fn()}
      />
    );

    expect(screen.getByLabelText(/Default Low Stock Threshold/i)).toBeDefined();
    expect(screen.getByLabelText(/Google Gemini API Key/i)).toBeDefined();
    expect(screen.getByLabelText(/OpenAI API Key/i)).toBeDefined();
    expect(screen.getByLabelText(/AI Assistant Provider/i)).toBeDefined();
    expect(screen.getByRole('button', { name: /Download Backup \(JSON\)/i })).toBeDefined();
    expect(screen.getByText(/Restore from Backup/i)).toBeDefined();
  });

  it('submits updated settings', async () => {
    const handleSave = vi.fn();
    render(
      <SettingsView
        settings={{ default_low_stock_threshold: '1', gemini_api_key: '' }}
        onSaveSettings={handleSave}
        onRestoreComplete={vi.fn()}
      />
    );

    const thresholdInput = screen.getByLabelText(/Default Low Stock Threshold/i);
    await act(async () => {
      fireEvent.change(thresholdInput, { target: { value: '3' } });
    });

    const saveBtn = screen.getByRole('button', { name: /Save Settings/i });
    await act(async () => {
      fireEvent.click(saveBtn);
    });

    expect(handleSave).toHaveBeenCalledWith(expect.objectContaining({
      default_low_stock_threshold: '3'
    }));
  });

  it('renders Telegram alert settings and saves bot credentials', async () => {
    const handleSave = vi.fn();
    render(
      <SettingsView
        settings={{
          default_low_stock_threshold: '1',
          telegram_enabled: 'true',
          telegram_bot_token: '123456:bot-token',
          telegram_chat_id: '998877',
          telegram_alert_days: '3'
        }}
        onSaveSettings={handleSave}
        onRestoreComplete={vi.fn()}
      />
    );

    expect(screen.getByText(/Telegram Expiry Alerts/i)).toBeDefined();
    const tokenInput = screen.getByLabelText(/Telegram Bot Token/i) as HTMLInputElement;
    const chatIdInput = screen.getByLabelText(/Telegram Chat ID/i) as HTMLInputElement;

    expect(tokenInput.value).toBe('123456:bot-token');
    expect(chatIdInput.value).toBe('998877');

    const saveTelegramBtn = screen.getByRole('button', { name: /Save Telegram Configuration/i });
    await act(async () => {
      fireEvent.click(saveTelegramBtn);
    });

    expect(handleSave).toHaveBeenCalledWith(expect.objectContaining({
      telegram_enabled: 'true',
      telegram_bot_token: '123456:bot-token',
      telegram_chat_id: '998877'
    }));
  });

  it('renders Alexa voice assistant settings and saves configuration', async () => {
    const handleSave = vi.fn();
    render(
      <SettingsView
        settings={{
          default_low_stock_threshold: '1',
          alexa_enabled: 'true',
          alexa_api_key: 'test-alexa-key-123'
        }}
        onSaveSettings={handleSave}
        onRestoreComplete={vi.fn()}
      />
    );

    expect(screen.getByText(/Alexa Voice Assistant/i)).toBeDefined();
    const keyInput = screen.getByLabelText(/Alexa API Key/i) as HTMLInputElement;
    expect(keyInput.value).toBe('test-alexa-key-123');

    const saveAlexaBtn = screen.getByRole('button', { name: /Save Alexa Configuration/i });
    await act(async () => {
      fireEvent.click(saveAlexaBtn);
    });

    expect(handleSave).toHaveBeenCalledWith(expect.objectContaining({
      alexa_enabled: 'true',
      alexa_api_key: 'test-alexa-key-123'
    }));
  });

  it('restricts view for member users (hides integrations, SMTP, backup, and family accounts)', async () => {
    vi.spyOn(api, 'getAuthStatus').mockResolvedValue({
      setupNeeded: false,
      user: {
        id: 2,
        username: 'alessia',
        displayName: 'Alessia',
        role: 'member',
        mfaEnabled: false
      }
    });

    await act(async () => {
      render(
        <AuthProvider>
          <SettingsView
            settings={{
              default_low_stock_threshold: '1',
              gemini_api_key: 'secret-gemini-key',
              telegram_enabled: 'true',
              telegram_bot_token: '123:token',
              alexa_enabled: 'true',
              alexa_api_key: 'secret-alexa-key'
            }}
            onSaveSettings={vi.fn()}
            onRestoreComplete={vi.fn()}
          />
        </AuthProvider>
      );
    });

    // Member can see threshold and MFA
    expect(screen.getByLabelText(/Default Low Stock Threshold/i)).toBeDefined();
    expect(screen.getByText(/Two-Factor Authentication \(TOTP\)/i)).toBeDefined();

    // Member CANNOT see admin integrations or cards
    expect(screen.queryByLabelText(/Google Gemini API Key/i)).toBeNull();
    expect(screen.queryByText(/Email & SMTP Settings/i)).toBeNull();
    expect(screen.queryByText(/Telegram Expiry Alerts/i)).toBeNull();
    expect(screen.queryByText(/Alexa Voice Assistant/i)).toBeNull();
    expect(screen.queryByText(/Backup & Restore/i)).toBeNull();
    expect(screen.queryByText(/Registered Family Accounts/i)).toBeNull();
  });

  it('renders full controls for admin users (shows integrations, SMTP, backup, and family accounts)', async () => {
    vi.spyOn(api, 'getAuthStatus').mockResolvedValue({
      setupNeeded: false,
      user: {
        id: 1,
        username: 'vicio',
        displayName: 'Vincenzo',
        role: 'admin',
        mfaEnabled: true
      }
    });
    vi.spyOn(api, 'getUsers').mockResolvedValue([
      { id: 1, username: 'vicio', displayName: 'Vincenzo', role: 'admin', mfaEnabled: true },
      { id: 2, username: 'alessia', displayName: 'Alessia', role: 'member', mfaEnabled: false }
    ]);

    await act(async () => {
      render(
        <AuthProvider>
          <SettingsView
            settings={{
              default_low_stock_threshold: '1',
              gemini_api_key: 'secret-gemini-key',
              telegram_enabled: 'true',
              telegram_bot_token: '123:token',
              alexa_enabled: 'true',
              alexa_api_key: 'secret-alexa-key'
            }}
            onSaveSettings={vi.fn()}
            onRestoreComplete={vi.fn()}
          />
        </AuthProvider>
      );
    });

    // Admin can see everything
    expect(screen.getByLabelText(/Default Low Stock Threshold/i)).toBeDefined();
    expect(screen.getByLabelText(/Google Gemini API Key/i)).toBeDefined();
    expect(screen.getByText(/Email & SMTP Settings/i)).toBeDefined();
    expect(screen.getByText(/Telegram Expiry Alerts/i)).toBeDefined();
    expect(screen.getByText(/Alexa Voice Assistant/i)).toBeDefined();
    expect(screen.getByText(/Backup & Restore/i)).toBeDefined();
    expect(screen.getByText(/Registered Family Accounts/i)).toBeDefined();
  });
});
