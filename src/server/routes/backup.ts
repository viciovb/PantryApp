import { Router, Response } from 'express';
import { getDatabase } from '../db/index.js';
import { getItems, createItem, PantryItem } from '../db/items.js';
import { getAllSettings, setSetting } from '../db/settings.js';
import { requireAdmin, AuthenticatedRequest } from '../middleware/auth.js';

export const backupRouter = Router();

export interface BackupData {
  version: number;
  exported_at: string;
  items: PantryItem[];
  settings: Record<string, string>;
}

// GET /api/backup/export
backupRouter.get('/export', requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
  const items = getItems();
  const settings = getAllSettings();

  const backup: BackupData = {
    version: 1,
    exported_at: new Date().toISOString(),
    items,
    settings
  };

  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', `attachment; filename="pantry-backup-${new Date().toISOString().split('T')[0]}.json"`);
  res.json(backup);
});

// POST /api/backup/import
backupRouter.post('/import', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const { backup, mode = 'replace' } = req.body;

  if (!backup || typeof backup !== 'object' || !Array.isArray(backup.items)) {
    res.status(400).json({ error: 'Invalid backup file format: missing items array' });
    return;
  }

  const db = getDatabase();

  try {
    db.exec('BEGIN TRANSACTION');

    if (mode === 'replace') {
      db.exec('DELETE FROM items');
    }

    let restoredCount = 0;
    for (const item of backup.items) {
      if (item && item.name) {
        createItem({
          barcode: item.barcode || null,
          name: item.name,
          brand: item.brand || null,
          category: item.category || null,
          image_url: item.image_url || null,
          quantity: item.quantity !== undefined ? parseFloat(item.quantity) : 1,
          unit: item.unit || 'pcs',
          expiry_date: item.expiry_date || null,
          low_stock_threshold: item.low_stock_threshold !== undefined && item.low_stock_threshold !== null
            ? parseFloat(item.low_stock_threshold)
            : null,
          notes: item.notes || null
        });
        restoredCount++;
      }
    }

    if (backup.settings && typeof backup.settings === 'object') {
      for (const [key, value] of Object.entries(backup.settings)) {
        if (typeof key === 'string' && value !== undefined && value !== null) {
          setSetting(key, String(value));
        }
      }
    }

    db.exec('COMMIT');

    res.json({
      success: true,
      restored_items: restoredCount,
      mode
    });
  } catch (err: any) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore rollback failure if transaction wasn't active
    }
    res.status(500).json({ error: `Failed to restore backup: ${err.message || 'database error'}` });
  }
});
