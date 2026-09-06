import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/server/app.js';
import { getDatabase, closeDatabase } from '../../src/server/db/index.js';
import { setSetting } from '../../src/server/db/settings.js';
import {
  sendTelegramMessage,
  formatExpiryAlertMessage,
  checkAndSendExpiryAlerts
} from '../../src/server/services/telegramBot.js';
import { shouldSendDailyAlert } from '../../src/server/services/telegramScheduler.js';
import { PantryItem } from '../../src/server/db/items.js';

describe('Telegram Expiry Bot & Scheduler', () => {
  let app: any;
  const originalFetch = global.fetch;

  beforeEach(() => {
    getDatabase(':memory:');
    app = createApp();
  });

  afterEach(() => {
    global.fetch = originalFetch;
    closeDatabase();
    vi.restoreAllMocks();
  });

  it('formats expiry alert message grouped by expired and expiring items', () => {
    const items: PantryItem[] = [
      {
        id: 1,
        barcode: null,
        name: 'Whole Milk',
        brand: 'Arla',
        category: 'Dairy',
        location: 'Frigo',
        image_url: null,
        quantity: 1,
        unit: 'l',
        expiry_date: '2020-01-01', // definitely expired
        low_stock_threshold: null,
        notes: null,
        created_at: '',
        updated_at: ''
      },
      {
        id: 2,
        barcode: null,
        name: 'Fresh Spinach',
        brand: null,
        category: 'Produce',
        location: 'Frigo',
        image_url: null,
        quantity: 200,
        unit: 'g',
        expiry_date: '2099-01-01', // definitely future
        low_stock_threshold: null,
        notes: null,
        created_at: '',
        updated_at: ''
      }
    ];

    const message = formatExpiryAlertMessage(items);
    expect(message).toContain('Avviso Scadenze');
    expect(message).toContain('Già Scaduti:');
    expect(message).toContain('Whole Milk');
    expect(message).toContain('In Scadenza a Breve:');
    expect(message).toContain('Fresh Spinach');
    expect(message).toContain('🧊');
  });

  it('sends Telegram message via HTTP request', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true, result: { message_id: 12345 } })
    });

    const res = await sendTelegramMessage('test_token', '123456789', 'Hello <b>World</b>');
    expect(res.success).toBe(true);
    expect(res.messageId).toBe(12345);
    expect(global.fetch).toHaveBeenCalledWith(
      'https://api.telegram.org/bottest_token/sendMessage',
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      })
    );
  });

  it('handles Telegram API failure gracefully', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      statusText: 'Unauthorized',
      json: async () => ({ ok: false, description: 'Unauthorized token' })
    });

    const res = await sendTelegramMessage('invalid_token', '123456789', 'Hello');
    expect(res.success).toBe(false);
    expect(res.error).toBe('Unauthorized token');
  });

  it('POST /api/telegram/test validates parameters and returns test status', async () => {
    // Missing credentials
    const badRes = await request(app).post('/api/telegram/test').send({});
    expect(badRes.status).toBe(400);

    // With valid credentials
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true, result: { message_id: 99 } })
    });

    const goodRes = await request(app)
      .post('/api/telegram/test')
      .send({ token: 'bot123:ABC', chatId: '987654321' });

    expect(goodRes.status).toBe(200);
    expect(goodRes.body.success).toBe(true);
  });

  it('POST /api/telegram/send-alerts triggers check and dispatches alert', async () => {
    // Add an expiring item
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    await request(app).post('/api/items').send({
      name: 'Greek Yogurt',
      quantity: 2,
      unit: 'pcs',
      location: 'Frigo',
      expiry_date: tomorrow
    });

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true, result: { message_id: 101 } })
    });

    const alertRes = await request(app)
      .post('/api/telegram/send-alerts')
      .send({ token: 'bot123', chatId: '456', daysAhead: 3 });

    expect(alertRes.status).toBe(200);
    expect(alertRes.body.sent).toBe(true);
    expect(alertRes.body.count).toBe(1);
  });

  it('GET /api/telegram/status returns current configuration', async () => {
    setSetting('telegram_enabled', 'true');
    setSetting('telegram_bot_token', 'my_token');
    setSetting('telegram_chat_id', 'my_chat');
    setSetting('telegram_alert_days', '5');

    const res = await request(app).get('/api/telegram/status');
    expect(res.status).toBe(200);
    expect(res.body.enabled).toBe(true);
    expect(res.body.hasToken).toBe(true);
    expect(res.body.hasChatId).toBe(true);
    expect(res.body.alertDays).toBe(5);
  });

  it('shouldSendDailyAlert calculates time window correctly', () => {
    // Before 8am -> false
    expect(shouldSendDailyAlert(null, 6)).toBe(false);
    // After 10pm -> false
    expect(shouldSendDailyAlert(null, 23)).toBe(false);

    // During day with no previous alert -> true
    expect(shouldSendDailyAlert(null, 10)).toBe(true);

    // Already alerted today -> false
    const nowIso = new Date().toISOString();
    expect(shouldSendDailyAlert(nowIso, 10)).toBe(false);

    // Alerted yesterday -> true
    const yesterday = new Date(Date.now() - 25 * 60 * 60 * 1000).toISOString();
    expect(shouldSendDailyAlert(yesterday, 10)).toBe(true);
  });
});
