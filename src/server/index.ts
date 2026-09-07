import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { getDatabase, closeDatabase } from './db/index.js';
import { startTelegramScheduler, stopTelegramScheduler } from './services/telegramScheduler.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = parseInt(process.env.PORT || '3000', 10);
const HOST = process.env.HOST || '0.0.0.0';

// Initialize SQLite database
getDatabase();

// Start Telegram periodic alert scheduler
startTelegramScheduler();

const app = createApp();

// Production static file serving for React SPA
const clientDist = path.resolve(__dirname, '../../dist/client');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist, {
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('index.html') || filePath.endsWith('sw.js') || filePath.endsWith('manifest.webmanifest')) {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
      } else if (filePath.includes('/assets/')) {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      }
    }
  }));

  // SPA fallback for all non-API GET routes
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) {
      return next();
    }
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

const server = app.listen(PORT, HOST, () => {
  console.log(`🥫 Pantry Hub is running on http://${HOST}:${PORT}`);
  console.log(`📱 Connect across your Tailscale network or homelab at port ${PORT}`);
});

// Graceful shutdown handling for PM2, Docker, and system terminations
let isShuttingDown = false;
export function gracefulShutdown(signal: string, onComplete?: () => void): void {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.log(`\n🛑 Received ${signal}, initiating graceful shutdown...`);

  try {
    stopTelegramScheduler();
  } catch (err) {
    console.error('Error stopping telegram scheduler:', err);
  }

  server.close(() => {
    console.log('HTTP server closed.');
    try {
      closeDatabase();
      console.log('Database connection closed safely.');
    } catch (err) {
      console.error('Error closing database:', err);
    }
    if (onComplete) {
      onComplete();
    } else {
      process.exit(0);
    }
  });

  setTimeout(() => {
    console.error('Forcefully exiting after shutdown timeout.');
    if (onComplete) {
      onComplete();
    } else {
      process.exit(1);
    }
  }, 10000).unref();
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

export default server;
