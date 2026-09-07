import { Router, Request, Response } from 'express';
import { getAllSettings, setSetting, regenerateAlexaApiKey } from '../db/settings.js';
import { restartTelegramServices } from '../services/telegramScheduler.js';

export const settingsRouter = Router();

// GET /api/settings
settingsRouter.get('/', (_req: Request, res: Response) => {
  const settings = getAllSettings();
  res.json(settings);
});

// POST /api/settings/regenerate-alexa-key
settingsRouter.post('/regenerate-alexa-key', (_req: Request, res: Response) => {
  const newKey = regenerateAlexaApiKey();
  res.json({ alexa_api_key: newKey });
});

// PUT /api/settings
settingsRouter.put('/', (req: Request, res: Response) => {
  const updates = req.body;
  if (!updates || typeof updates !== 'object') {
    res.status(400).json({ error: 'Body must be an object of key-value pairs' });
    return;
  }

  for (const [key, value] of Object.entries(updates)) {
    if (typeof key === 'string' && value !== undefined && value !== null) {
      setSetting(key, String(value));
    }
  }

  // Live reload Telegram polling & scheduler
  try {
    restartTelegramServices();
  } catch (err) {
    console.error('Failed to restart Telegram services:', err);
  }

  res.json(getAllSettings());
});

// POST /api/settings/test-email
settingsRouter.post('/test-email', async (req: Request, res: Response) => {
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
