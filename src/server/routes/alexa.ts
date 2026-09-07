import { Router, Request, Response, NextFunction } from 'express';
import { timingSafeEqual } from 'node:crypto';
import { getAlexaApiKey, isAlexaEnabled } from '../db/settings.js';
import { createShoppingItem } from '../db/shoppingList.js';
import { inferCategory } from '../services/categorizer.js';

export const alexaRouter = Router();

function safeCompareKeys(a?: string, b?: string): boolean {
  if (!a || !b) return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

// Middleware: Authenticate Alexa API requests
function authenticateAlexa(req: Request, res: Response, next: NextFunction): void {
  if (!isAlexaEnabled()) {
    res.status(403).json({ error: 'Integrazione Alexa non abilitata nelle impostazioni' });
    return;
  }

  let providedKey = (req.headers['x-api-key'] as string | undefined) || (req.query.api_key as string | undefined);
  
  if (!providedKey && req.headers.authorization) {
    const authHeader = req.headers.authorization;
    if (authHeader.startsWith('Bearer ')) {
      providedKey = authHeader.substring(7).trim();
    }
  }

  const expectedKey = getAlexaApiKey();

  if (!safeCompareKeys(providedKey, expectedKey)) {
    res.status(401).json({ error: 'API key non valida o mancante' });
    return;
  }

  next();
}

// GET /api/alexa/status
alexaRouter.get('/status', authenticateAlexa, (_req: Request, res: Response) => {
  res.json({ status: 'ok', enabled: isAlexaEnabled() });
});

// POST /api/alexa/shopping-list
alexaRouter.post('/shopping-list', authenticateAlexa, (req: Request, res: Response) => {
  const rawName = req.body.item ?? req.body.name;

  if (!rawName || typeof rawName !== 'string' || !rawName.trim()) {
    res.status(400).json({ error: 'Nome del prodotto mancante o non valido' });
    return;
  }

  const cleanName = rawName.trim().slice(0, 255);
  const category = inferCategory(cleanName);
  const quantity = typeof req.body.quantity === 'number' && req.body.quantity > 0 ? req.body.quantity : 1;
  const unit = typeof req.body.unit === 'string' && req.body.unit.trim() ? req.body.unit.trim().slice(0, 50) : 'pz';

  const newItem = createShoppingItem({
    name: cleanName,
    quantity,
    unit,
    category,
    location: 'Dispensa',
    notes: 'Aggiunto tramite Alexa'
  });

  res.status(200).json({
    success: true,
    message: `Ho aggiunto ${cleanName} alla lista della spesa!`,
    item: newItem
  });
});
