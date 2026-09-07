import { Router, Request, Response } from 'express';
import { sendTelegramMessage, checkAndSendExpiryAlerts } from '../services/telegramBot.js';
import { isTelegramPollingActive } from '../services/telegramPolling.js';
import { getSetting } from '../db/settings.js';
import { requireAdmin, AuthenticatedRequest } from '../middleware/auth.js';

export const telegramRouter = Router();

// GET /api/telegram/status
telegramRouter.get('/status', (_req: Request, res: Response) => {
  const token = getSetting('telegram_bot_token') || process.env.TELEGRAM_BOT_TOKEN || '';
  const chatId = getSetting('telegram_chat_id') || process.env.TELEGRAM_CHAT_ID || '';
  const isEnabled = getSetting('telegram_enabled') === 'true' || process.env.TELEGRAM_ENABLED === 'true';
  const alertDays = parseInt(getSetting('telegram_alert_days') || '3', 10);
  const lastAlertAt = getSetting('telegram_last_alert_at');

  res.json({
    enabled: isEnabled,
    hasToken: Boolean(token && token.trim().length > 0),
    hasChatId: Boolean(chatId && chatId.trim().length > 0),
    alertDays: isNaN(alertDays) ? 3 : alertDays,
    lastAlertAt: lastAlertAt || null,
    pollingActive: isTelegramPollingActive()
  });
});

// POST /api/telegram/test
telegramRouter.post('/test', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  const token = req.body.token || getSetting('telegram_bot_token') || process.env.TELEGRAM_BOT_TOKEN;
  const chatId = req.body.chatId || getSetting('telegram_chat_id') || process.env.TELEGRAM_CHAT_ID;

  if (!token || !chatId) {
    res.status(400).json({ error: 'Token and Chat ID are required for test message.' });
    return;
  }

  const testMessage = `🎉 <b>Pantry Hub — Test di Connessione</b>\n\nIl tuo bot Telegram è configurato correttamente! Riceverai gli avvisi sui cibi in scadenza qui.`;

  const result = await sendTelegramMessage(token, chatId, testMessage);

  if (!result.success) {
    res.status(400).json({ error: result.error || 'Telegram test failed' });
    return;
  }

  res.json({ success: true, message: 'Test message sent successfully!', messageId: result.messageId });
});

// POST /api/telegram/send-alerts
telegramRouter.post('/send-alerts', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  const token = req.body.token;
  const chatId = req.body.chatId;
  const daysAhead = req.body.daysAhead ? parseInt(req.body.daysAhead, 10) : undefined;

  const result = await checkAndSendExpiryAlerts({
    force: true,
    token,
    chatId,
    daysAhead
  });

  if (!result.sent && result.message.startsWith('Failed to send Telegram alert')) {
    res.status(500).json(result);
    return;
  }

  res.json(result);
});
