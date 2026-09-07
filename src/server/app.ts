import express, { Express } from 'express';
import cors from 'cors';
import { itemsRouter } from './routes/items.js';
import { productsRouter } from './routes/products.js';
import { settingsRouter } from './routes/settings.js';
import { backupRouter } from './routes/backup.js';
import { recipesRouter } from './routes/recipes.js';
import { shoppingListRouter } from './routes/shoppingList.js';
import { telegramRouter } from './routes/telegram.js';
import { wasteRouter } from './routes/waste.js';
import { alexaRouter } from './routes/alexa.js';
import { authRouter } from './routes/auth.js';
import { requireAuth } from './middleware/auth.js';

export function createApp(): Express {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '10mb' }));

  // Auth routes (public / self-authenticating)
  app.use('/api/auth', authRouter);

  // Alexa voice integration (exempt from user auth, authenticated by x-api-key)
  app.use('/api/alexa', alexaRouter);

  // Protected API Routes
  app.use('/api/items', requireAuth, itemsRouter);
  app.use('/api/shopping-list', requireAuth, shoppingListRouter);
  app.use('/api/telegram', requireAuth, telegramRouter);
  app.use('/api/waste', requireAuth, wasteRouter);
  app.use('/api/products', requireAuth, productsRouter);
  app.use('/api/settings', requireAuth, settingsRouter);
  app.use('/api/backup', requireAuth, backupRouter);
  app.use('/api/recipes', requireAuth, recipesRouter);

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  return app;
}
