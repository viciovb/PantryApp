import { getExpiringItems, PantryItem } from '../db/items.js';
import { getSetting, setSetting } from '../db/settings.js';

export interface TelegramSendResult {
  success: boolean;
  messageId?: number;
  error?: string;
}

export interface ExpiryAlertResult {
  sent: boolean;
  message: string;
  count: number;
  details?: string;
}

const LOCATION_EMOJIS: Record<string, string> = {
  Frigo: '🧊',
  Freezer: '❄️',
  Dispensa: '🚪',
  Cantina: '🍷'
};

export async function sendTelegramMessage(
  token: string,
  chatId: string,
  htmlText: string
): Promise<TelegramSendResult> {
  if (!token || !chatId) {
    return { success: false, error: 'Token and Chat ID are required' };
  }

  const url = `https://api.telegram.org/bot${token}/sendMessage`;

  try {
    const res = await fetch(url, {
      method: 'POST',
      signal: AbortSignal.timeout(8000),
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        chat_id: chatId,
        text: htmlText,
        parse_mode: 'HTML',
        disable_web_page_preview: true
      })
    });

    const data = await res.json() as any;

    if (!res.ok || !data.ok) {
      const errMsg = data?.description || `Telegram API error: ${res.status} ${res.statusText}`;
      return { success: false, error: errMsg };
    }

    return { success: true, messageId: data.result?.message_id };
  } catch (err: any) {
    return { success: false, error: err.message || 'Network error communicating with Telegram' };
  }
}

export async function sendTelegramMessageWithKeyboard(
  token: string,
  chatId: string | number,
  htmlText: string,
  inlineKeyboard?: Array<Array<{ text: string; callback_data: string }>>
): Promise<TelegramSendResult> {
  if (!token || !chatId) {
    return { success: false, error: 'Token and Chat ID are required' };
  }

  const url = `https://api.telegram.org/bot${token}/sendMessage`;

  try {
    const body: Record<string, any> = {
      chat_id: chatId,
      text: htmlText,
      parse_mode: 'HTML',
      disable_web_page_preview: true
    };

    if (inlineKeyboard && inlineKeyboard.length > 0) {
      body.reply_markup = { inline_keyboard: inlineKeyboard };
    }

    const res = await fetch(url, {
      method: 'POST',
      signal: AbortSignal.timeout(8000),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });

    const data = await res.json() as any;
    if (!res.ok || !data.ok) {
      return { success: false, error: data?.description || 'Telegram API error' };
    }
    return { success: true, messageId: data.result?.message_id };
  } catch (err: any) {
    return { success: false, error: err.message || 'Network error communicating with Telegram' };
  }
}

export async function editTelegramMessageText(
  token: string,
  chatId: string | number,
  messageId: number,
  htmlText: string,
  inlineKeyboard?: Array<Array<{ text: string; callback_data: string }>>
): Promise<TelegramSendResult> {
  if (!token || !chatId || !messageId) {
    return { success: false, error: 'Token, Chat ID, and Message ID are required' };
  }

  const url = `https://api.telegram.org/bot${token}/editMessageText`;

  try {
    const body: Record<string, any> = {
      chat_id: chatId,
      message_id: messageId,
      text: htmlText,
      parse_mode: 'HTML'
    };

    if (inlineKeyboard) {
      body.reply_markup = { inline_keyboard: inlineKeyboard };
    }

    const res = await fetch(url, {
      method: 'POST',
      signal: AbortSignal.timeout(8000),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });

    const data = await res.json() as any;
    if (!res.ok || !data.ok) {
      return { success: false, error: data?.description || 'Telegram editMessage error' };
    }
    return { success: true, messageId: data.result?.message_id };
  } catch (err: any) {
    return { success: false, error: err.message || 'Network error communicating with Telegram' };
  }
}

export async function answerTelegramCallbackQuery(
  token: string,
  callbackQueryId: string,
  text?: string
): Promise<boolean> {
  if (!token || !callbackQueryId) return false;

  const url = `https://api.telegram.org/bot${token}/answerCallbackQuery`;
  try {
    const res = await fetch(url, {
      method: 'POST',
      signal: AbortSignal.timeout(8000),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        callback_query_id: callbackQueryId,
        text: text || ''
      })
    });
    const data = await res.json() as any;
    return Boolean(data.ok);
  } catch {
    return false;
  }
}

export function formatExpiryAlertMessage(items: PantryItem[]): string {
  const today = new Date().toISOString().split('T')[0];

  const expired: PantryItem[] = [];
  const expiringSoon: PantryItem[] = [];

  for (const item of items) {
    if (item.expiry_date && item.expiry_date < today) {
      expired.push(item);
    } else {
      expiringSoon.push(item);
    }
  }

  const lines: string[] = [
    '🚨 <b>Pantry Hub — Avviso Scadenze</b>\n'
  ];

  if (expired.length > 0) {
    lines.push('⚠️ <b>Già Scaduti:</b>');
    for (const item of expired) {
      const locEmoji = LOCATION_EMOJIS[item.location || 'Dispensa'] || '📦';
      lines.push(`• <b>${escapeHtml(item.name)}</b> (${item.quantity} ${item.unit}) — <i>Scaduto: ${item.expiry_date}</i> ${locEmoji}`);
    }
    lines.push('');
  }

  if (expiringSoon.length > 0) {
    lines.push('⏳ <b>In Scadenza a Breve:</b>');
    for (const item of expiringSoon) {
      const locEmoji = LOCATION_EMOJIS[item.location || 'Dispensa'] || '📦';
      lines.push(`• <b>${escapeHtml(item.name)}</b> (${item.quantity} ${item.unit}) — <i>Scade: ${item.expiry_date}</i> ${locEmoji}`);
    }
    lines.push('');
  }

  lines.push('💡 <i>Controlla la dispensa per consumarli o pianificare una ricetta!</i>');

  return lines.join('\n');
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export async function checkAndSendExpiryAlerts(options?: {
  force?: boolean;
  token?: string;
  chatId?: string;
  daysAhead?: number;
}): Promise<ExpiryAlertResult> {
  const token = options?.token || getSetting('telegram_bot_token') || process.env.TELEGRAM_BOT_TOKEN || '';
  const chatId = options?.chatId || getSetting('telegram_chat_id') || process.env.TELEGRAM_CHAT_ID || '';
  const isEnabled = getSetting('telegram_enabled') === 'true' || process.env.TELEGRAM_ENABLED === 'true';

  if (!options?.force && !isEnabled) {
    return {
      sent: false,
      message: 'Telegram alerts are disabled in settings.',
      count: 0
    };
  }

  if (!token || !chatId) {
    return {
      sent: false,
      message: 'Telegram Bot Token or Chat ID not configured.',
      count: 0
    };
  }

  const configuredDays = parseInt(
    options?.daysAhead?.toString() || getSetting('telegram_alert_days') || '3',
    10
  );
  const days = isNaN(configuredDays) || configuredDays < 1 ? 3 : configuredDays;

  const items = getExpiringItems(days);

  if (items.length === 0) {
    return {
      sent: false,
      message: `No items expiring within ${days} days.`,
      count: 0
    };
  }

  const messageText = formatExpiryAlertMessage(items);
  const sendResult = await sendTelegramMessage(token, chatId, messageText);

  if (!sendResult.success) {
    return {
      sent: false,
      message: `Failed to send Telegram alert: ${sendResult.error}`,
      count: items.length
    };
  }

  const now = new Date().toISOString();
  setSetting('telegram_last_alert_at', now);

  return {
    sent: true,
    message: `Telegram alert sent successfully for ${items.length} item(s)!`,
    count: items.length,
    details: messageText
  };
}
