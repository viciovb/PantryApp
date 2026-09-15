import { Router, Response } from 'express';
import { getAllSettings, setSetting, regenerateAlexaApiKey } from '../db/settings.js';
import { restartTelegramServices } from '../services/telegramScheduler.js';
import { requireAdmin, requireAuth, AuthenticatedRequest } from '../middleware/auth.js';

export const settingsRouter = Router();

export const ALLOWED_SETTINGS_KEYS = new Set([
  'default_low_stock_threshold',
  'gemini_api_key',
  'openai_api_key',
  'ai_provider',
  'telegram_enabled',
  'telegram_bot_token',
  'telegram_chat_id',
  'telegram_alert_days',
  'telegram_alert_time',
  'telegram_last_alert_at',
  'alexa_enabled',
  'alexa_api_key',
  'smtp_host',
  'smtp_port',
  'smtp_secure',
  'smtp_user',
  'smtp_pass',
  'smtp_from',
  'theme',
  'track_quantities'
]);

function maskSecret(val?: string): string {
  if (!val) return '';
  if (val.length <= 8) return '••••••••';
  return val.slice(0, 4) + '••••••••' + val.slice(-4);
}

function sanitizeSettingsForAdmin(settings: Record<string, string>): Record<string, string> {
  const sanitized = { ...settings };
  if (sanitized.smtp_pass) {
    sanitized.smtp_pass = '••••••••';
  }
  if (sanitized.telegram_bot_token) {
    sanitized.telegram_bot_token = maskSecret(sanitized.telegram_bot_token);
  }
  if (sanitized.gemini_api_key) {
    sanitized.gemini_api_key = maskSecret(sanitized.gemini_api_key);
  }
  if (sanitized.openai_api_key) {
    sanitized.openai_api_key = maskSecret(sanitized.openai_api_key);
  }
  return sanitized;
}

// GET /api/settings
settingsRouter.get('/', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const all = getAllSettings();
  if (!req.user || req.user.role !== 'admin') {
    // Non-admin can only see non-sensitive settings like threshold and track_quantities
    res.json({
      default_low_stock_threshold: all.default_low_stock_threshold || '1',
      track_quantities: all.track_quantities || 'true'
    });
    return;
  }
  res.json(sanitizeSettingsForAdmin(all));
});

// POST /api/settings/regenerate-alexa-key
settingsRouter.post('/regenerate-alexa-key', requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
  const newKey = regenerateAlexaApiKey();
  res.json({ alexa_api_key: newKey });
});

// PUT /api/settings
settingsRouter.put('/', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const updates = req.body;
  if (!updates || typeof updates !== 'object') {
    res.status(400).json({ error: 'Body must be an object of key-value pairs' });
    return;
  }

  const isAdmin = req.user?.role === 'admin';

  for (const [key, value] of Object.entries(updates)) {
    if (!ALLOWED_SETTINGS_KEYS.has(key)) {
      continue; // Disallow arbitrary unknown keys
    }
    if (typeof key === 'string' && value !== undefined && value !== null) {
      if (!isAdmin && key !== 'default_low_stock_threshold' && key !== 'track_quantities') {
        // Skip administrative settings for non-admins
        continue;
      }
      const strVal = String(value).trim();
      // Skip updating if masked secret value was submitted back
      if ((key === 'smtp_pass' || key === 'telegram_bot_token' || key === 'gemini_api_key' || key === 'openai_api_key') && strVal.includes('••••')) {
        continue;
      }
      setSetting(key, strVal);
    }
  }

  // Live reload Telegram polling & scheduler if admin
  if (isAdmin) {
    try {
      restartTelegramServices();
    } catch (err) {
      console.error('Failed to restart Telegram services:', err);
    }
  }

  const all = getAllSettings();
  if (!isAdmin) {
    res.json({
      default_low_stock_threshold: all.default_low_stock_threshold || '1'
    });
    return;
  }
  res.json(sanitizeSettingsForAdmin(all));
});

// POST /api/settings/test-email
settingsRouter.post('/test-email', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  const { to } = req.body;
  if (!to || typeof to !== 'string') {
    res.status(400).json({ error: 'Recipient email address is required' });
    return;
  }

  try {
    const { sendTestEmail } = await import('../services/emailService.js');
    const result = await sendTestEmail(to.trim());
    res.json({ success: true, messageId: result.messageId });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to send test email' });
  }
});
