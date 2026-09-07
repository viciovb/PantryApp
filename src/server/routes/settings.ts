import { Router, Response } from 'express';
import { getAllSettings, setSetting, regenerateAlexaApiKey } from '../db/settings.js';
import { restartTelegramServices } from '../services/telegramScheduler.js';
import { requireAdmin, requireAuth, AuthenticatedRequest } from '../middleware/auth.js';

export const settingsRouter = Router();

// GET /api/settings
settingsRouter.get('/', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const all = getAllSettings();
  if (req.user && req.user.role !== 'admin') {
    // Non-admin can only see non-sensitive settings like threshold
    res.json({
      default_low_stock_threshold: all.default_low_stock_threshold || '1'
    });
    return;
  }
  res.json(all);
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

  const isAdmin = req.user?.role === 'admin' || !req.user;

  for (const [key, value] of Object.entries(updates)) {
    if (typeof key === 'string' && value !== undefined && value !== null) {
      if (!isAdmin && key !== 'default_low_stock_threshold') {
        // Skip administrative settings for non-admins
        continue;
      }
      setSetting(key, String(value));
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
  res.json(all);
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
