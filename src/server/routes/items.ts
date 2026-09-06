import { Router, Request, Response } from 'express';
import {
  createItem,
  getItems,
  getItemById,
  updateItem,
  deleteItem,
  getExpiringItems,
  getLowStockItems
} from '../db/items.js';
import { inferCategory } from '../services/categorizer.js';

export const itemsRouter = Router();

// GET /api/items?filter=expiring|low_stock&search=...&location=...
itemsRouter.get('/', (req: Request, res: Response) => {
  const { filter, search, location } = req.query;

  if (filter === 'expiring') {
    const items = getExpiringItems(2);
    res.json(items);
    return;
  }

  if (filter === 'low_stock') {
    const items = getLowStockItems();
    res.json(items);
    return;
  }

  const items = getItems({
    search: typeof search === 'string' ? search : undefined,
    location: typeof location === 'string' ? location : undefined
  });
  res.json(items);
});

// GET /api/items/:id
itemsRouter.get('/:id', (req: Request, res: Response) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) {
    res.status(400).json({ error: 'Invalid ID' });
    return;
  }

  const item = getItemById(id);
  if (!item) {
    res.status(404).json({ error: 'Item not found' });
    return;
  }

  res.json(item);
});

// POST /api/items
itemsRouter.post('/', (req: Request, res: Response) => {
  const { name, barcode, brand, category, location, image_url, quantity, unit, expiry_date, low_stock_threshold, notes } = req.body;

  if (!name || typeof name !== 'string' || !name.trim()) {
    res.status(400).json({ error: 'Name is required' });
    return;
  }

  const item = createItem({
    name: name.trim(),
    barcode: barcode || null,
    brand: brand || null,
    category: (category && typeof category === 'string' && category.trim()) ? category.trim() : inferCategory(name.trim()),
    location: (location && typeof location === 'string' && location.trim()) ? location.trim() : 'Dispensa',
    image_url: image_url || null,
    quantity: typeof quantity === 'number' ? quantity : parseFloat(quantity) || 1,
    unit: unit || 'pcs',
    expiry_date: expiry_date || null,
    low_stock_threshold: low_stock_threshold !== undefined && low_stock_threshold !== null && low_stock_threshold !== ''
      ? parseFloat(low_stock_threshold)
      : null,
    notes: notes || null
  });

  res.status(201).json(item);
});

// PUT /api/items/:id
itemsRouter.put('/:id', (req: Request, res: Response) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) {
    res.status(400).json({ error: 'Invalid ID' });
    return;
  }

  const { name, barcode, brand, category, location, image_url, quantity, unit, expiry_date, low_stock_threshold, notes } = req.body;

  const updated = updateItem(id, {
    ...(name !== undefined ? { name: name.trim() } : {}),
    ...(barcode !== undefined ? { barcode } : {}),
    ...(brand !== undefined ? { brand } : {}),
    ...(category !== undefined ? { category } : {}),
    ...(location !== undefined ? { location: location ? String(location).trim() : 'Dispensa' } : {}),
    ...(image_url !== undefined ? { image_url } : {}),
    ...(quantity !== undefined ? { quantity: parseFloat(quantity) } : {}),
    ...(unit !== undefined ? { unit } : {}),
    ...(expiry_date !== undefined ? { expiry_date } : {}),
    ...(low_stock_threshold !== undefined ? { low_stock_threshold: low_stock_threshold !== null ? parseFloat(low_stock_threshold) : null } : {}),
    ...(notes !== undefined ? { notes } : {})
  });

  if (!updated) {
    res.status(404).json({ error: 'Item not found' });
    return;
  }

  res.json(updated);
});

// DELETE /api/items/:id
itemsRouter.delete('/:id', (req: Request, res: Response) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) {
    res.status(400).json({ error: 'Invalid ID' });
    return;
  }

  const success = deleteItem(id);
  if (!success) {
    res.status(404).json({ error: 'Item not found' });
    return;
  }

  res.json({ success: true, id });
});
