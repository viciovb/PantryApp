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
