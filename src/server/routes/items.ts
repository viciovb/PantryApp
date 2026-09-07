import { Router, Request, Response } from 'express';
import {
  createItem,
  createItemsBatch,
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

// POST /api/items/batch
itemsRouter.post('/batch', (req: Request, res: Response) => {
  const { items } = req.body || {};
  if (!items || !Array.isArray(items) || items.length === 0) {
    res.status(400).json({ error: 'Items array is required and must not be empty' });
    return;
  }

  const cleanedItems = items.map((raw: any) => {
    const cleanName = typeof raw.name === 'string' ? raw.name.trim().slice(0, 255) : '';
    const cleanCategory = (raw.category && typeof raw.category === 'string' && raw.category.trim())
      ? raw.category.trim().slice(0, 100)
      : (cleanName ? inferCategory(cleanName) : 'Other');
    const cleanLocation = (raw.location && typeof raw.location === 'string' && raw.location.trim())
      ? raw.location.trim().slice(0, 100)
      : 'Dispensa';
    return {
      name: cleanName,
      barcode: raw.barcode ? String(raw.barcode).trim().slice(0, 100) : null,
      brand: raw.brand ? String(raw.brand).trim().slice(0, 100) : null,
      category: cleanCategory,
      location: cleanLocation,
      image_url: raw.image_url ? String(raw.image_url).trim().slice(0, 2048) : null,
      quantity: typeof raw.quantity === 'number' ? raw.quantity : parseFloat(raw.quantity) || 1,
      unit: raw.unit ? String(raw.unit).trim().slice(0, 50) : 'pcs',
      expiry_date: raw.expiry_date || null,
      low_stock_threshold: raw.low_stock_threshold !== undefined && raw.low_stock_threshold !== null && raw.low_stock_threshold !== ''
        ? parseFloat(raw.low_stock_threshold)
        : null,
      notes: raw.notes ? String(raw.notes).trim().slice(0, 2000) : null
    };
  }).filter((i: any) => Boolean(i.name));

  if (cleanedItems.length === 0) {
    res.status(400).json({ error: 'Items array must contain at least one valid item with a name' });
    return;
  }

  const inserted = createItemsBatch(cleanedItems);
  res.status(201).json({
    success: true,
    count: inserted.length,
    items: inserted
  });
});

// POST /api/items
itemsRouter.post('/', (req: Request, res: Response) => {
  const { name, barcode, brand, category, location, image_url, quantity, unit, expiry_date, low_stock_threshold, notes } = req.body;

  if (!name || typeof name !== 'string' || !name.trim()) {
    res.status(400).json({ error: 'Name is required' });
    return;
  }

  const cleanName = name.trim().slice(0, 255);
  const cleanBarcode = barcode ? String(barcode).trim().slice(0, 100) : null;
  const cleanBrand = brand ? String(brand).trim().slice(0, 100) : null;
  const cleanCategory = (category && typeof category === 'string' && category.trim())
    ? category.trim().slice(0, 100)
    : inferCategory(cleanName);
  const cleanLocation = (location && typeof location === 'string' && location.trim())
    ? location.trim().slice(0, 100)
    : 'Dispensa';
  const cleanImageUrl = image_url ? String(image_url).trim().slice(0, 2048) : null;
  const cleanNotes = notes ? String(notes).trim().slice(0, 2000) : null;
  const cleanUnit = unit ? String(unit).trim().slice(0, 50) : 'pcs';

  const item = createItem({
    name: cleanName,
    barcode: cleanBarcode,
    brand: cleanBrand,
    category: cleanCategory,
    location: cleanLocation,
    image_url: cleanImageUrl,
    quantity: typeof quantity === 'number' ? quantity : parseFloat(quantity) || 1,
    unit: cleanUnit,
    expiry_date: expiry_date || null,
    low_stock_threshold: low_stock_threshold !== undefined && low_stock_threshold !== null && low_stock_threshold !== ''
      ? parseFloat(low_stock_threshold)
      : null,
    notes: cleanNotes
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
    ...(name !== undefined ? { name: String(name).trim().slice(0, 255) } : {}),
    ...(barcode !== undefined ? { barcode: barcode ? String(barcode).trim().slice(0, 100) : null } : {}),
    ...(brand !== undefined ? { brand: brand ? String(brand).trim().slice(0, 100) : null } : {}),
    ...(category !== undefined ? { category: category ? String(category).trim().slice(0, 100) : null } : {}),
    ...(location !== undefined ? { location: location ? String(location).trim().slice(0, 100) : 'Dispensa' } : {}),
    ...(image_url !== undefined ? { image_url: image_url ? String(image_url).trim().slice(0, 2048) : null } : {}),
    ...(quantity !== undefined ? { quantity: parseFloat(quantity) } : {}),
    ...(unit !== undefined ? { unit: unit ? String(unit).trim().slice(0, 50) : 'pcs' } : {}),
    ...(expiry_date !== undefined ? { expiry_date: expiry_date ? String(expiry_date).slice(0, 50) : null } : {}),
    ...(low_stock_threshold !== undefined ? { low_stock_threshold: low_stock_threshold !== null && low_stock_threshold !== '' ? parseFloat(low_stock_threshold) : null } : {}),
    ...(notes !== undefined ? { notes: notes ? String(notes).trim().slice(0, 2000) : null } : {})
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
