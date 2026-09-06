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

export function createApp(): Express {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '10mb' }));

  // API Routes
  app.use('/api/items', itemsRouter);
  app.use('/api/shopping-list', shoppingListRouter);
  app.use('/api/telegram', telegramRouter);
  app.use('/api/alexa', alexaRouter);
  app.use('/api/waste', wasteRouter);
  app.use('/api/products', productsRouter);
  app.use('/api/settings', settingsRouter);
  app.use('/api/backup', backupRouter);
  app.use('/api/recipes', recipesRouter);

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  return app;
}
