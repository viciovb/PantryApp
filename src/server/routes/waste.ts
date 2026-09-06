import { Router, Request, Response } from 'express';
import {
  createWasteLog,
  getWasteLogs,
  getWasteStats,
  getWasteLogById,
  updateWasteLog,
  deleteWasteLog
} from '../db/waste.js';

export const wasteRouter = Router();

// GET /api/waste
wasteRouter.get('/', (req: Request, res: Response) => {
  const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : undefined;
  const action = req.query.action === 'consumed' || req.query.action === 'wasted' ? req.query.action : undefined;

  const logs = getWasteLogs({ limit, action });
  res.json(logs);
});

// GET /api/waste/stats
wasteRouter.get('/stats', (_req: Request, res: Response) => {
  const stats = getWasteStats();
  res.json(stats);
});

// GET /api/waste/:id
wasteRouter.get('/:id', (req: Request, res: Response) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) {
    res.status(400).json({ error: 'Invalid ID' });
    return;
  }
  const log = getWasteLogById(id);
  if (!log) {
    res.status(404).json({ error: 'Waste log not found' });
    return;
  }
  res.json(log);
});

// POST /api/waste
wasteRouter.post('/', (req: Request, res: Response) => {
  const { item_id, name, category, location, quantity, unit, action, reason } = req.body;

  if (!name || typeof name !== 'string' || !name.trim()) {
    res.status(400).json({ error: 'Item name is required' });
    return;
  }

  if (action !== 'consumed' && action !== 'wasted') {
    res.status(400).json({ error: "Action must be either 'consumed' or 'wasted'" });
    return;
  }

  const log = createWasteLog({
    item_id: typeof item_id === 'number' ? item_id : null,
    name,
    category,
    location,
    quantity: typeof quantity === 'number' ? quantity : parseFloat(quantity) || 1,
    unit: unit || 'pcs',
    action,
    reason
  });

  res.status(201).json(log);
});

// PUT /api/waste/:id
wasteRouter.put('/:id', (req: Request, res: Response) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) {
    res.status(400).json({ error: 'Invalid ID' });
    return;
  }

  const existing = getWasteLogById(id);
  if (!existing) {
    res.status(404).json({ error: 'Waste log not found' });
    return;
  }

  const { name, category, location, quantity, unit, action, reason } = req.body;

  if (action !== undefined && action !== 'consumed' && action !== 'wasted') {
    res.status(400).json({ error: "Action must be either 'consumed' or 'wasted'" });
    return;
  }

  const updated = updateWasteLog(id, {
    name,
    category,
    location,
    quantity: quantity !== undefined ? (typeof quantity === 'number' ? quantity : parseFloat(quantity) || 1) : undefined,
    unit,
    action,
    reason
  });

  res.json(updated);
});

// DELETE /api/waste/:id
wasteRouter.delete('/:id', (req: Request, res: Response) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) {
    res.status(400).json({ error: 'Invalid ID' });
    return;
  }

  const deleted = deleteWasteLog(id);
  if (!deleted) {
    res.status(404).json({ error: 'Waste log not found' });
    return;
  }

  res.json({ success: true, id });
});
