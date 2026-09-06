/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { SettingsView } from '../../src/client/src/components/SettingsView.js';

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

    expect(screen.getByText(/Notifiche Scadenze Telegram/i)).toBeDefined();
    const tokenInput = screen.getByLabelText(/Telegram Bot Token/i) as HTMLInputElement;
    const chatIdInput = screen.getByLabelText(/Telegram Chat ID/i) as HTMLInputElement;

    expect(tokenInput.value).toBe('123456:bot-token');
    expect(chatIdInput.value).toBe('998877');

    const saveTelegramBtn = screen.getByRole('button', { name: /Salva Configurazione Telegram/i });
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

    expect(screen.getByText(/Assistente Vocale Alexa/i)).toBeDefined();
    const keyInput = screen.getByLabelText(/Alexa API Key/i) as HTMLInputElement;
    expect(keyInput.value).toBe('test-alexa-key-123');

    const saveAlexaBtn = screen.getByRole('button', { name: /Salva Configurazione Alexa/i });
    await act(async () => {
      fireEvent.click(saveAlexaBtn);
    });

    expect(handleSave).toHaveBeenCalledWith(expect.objectContaining({
      alexa_enabled: 'true',
      alexa_api_key: 'test-alexa-key-123'
    }));
  });
});
