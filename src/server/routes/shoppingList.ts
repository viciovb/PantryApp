import { Router, Request, Response } from 'express';
import {
  getShoppingList,
  getShoppingItemById,
  createShoppingItem,
  updateShoppingItem,
  deleteShoppingItem,
  clearCompletedShoppingItems,
  addLowStockToShoppingList,
  restockShoppingItemToPantry
} from '../db/shoppingList.js';
import { inferCategory } from '../services/categorizer.js';

export const shoppingListRouter = Router();

// GET /api/shopping-list
shoppingListRouter.get('/', (_req: Request, res: Response) => {
  const list = getShoppingList();
  res.json(list);
});

// POST /api/shopping-list/auto-generate (auto-restock low stock pantry items)
shoppingListRouter.post('/auto-generate', (_req: Request, res: Response) => {
  const result = addLowStockToShoppingList();
  res.json(result);
});

// DELETE /api/shopping-list/completed (clear all checked items)
shoppingListRouter.delete('/completed', (_req: Request, res: Response) => {
  const deletedCount = clearCompletedShoppingItems();
  res.json({ success: true, deletedCount });
});

// GET /api/shopping-list/:id
shoppingListRouter.get('/:id', (req: Request, res: Response) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) {
    res.status(400).json({ error: 'Invalid ID' });
    return;
  }

  const item = getShoppingItemById(id);
  if (!item) {
    res.status(404).json({ error: 'Shopping item not found' });
    return;
  }

  res.json(item);
});

// POST /api/shopping-list
shoppingListRouter.post('/', (req: Request, res: Response) => {
  const { name, quantity, unit, category, location, notes, is_checked } = req.body;

  if (!name || typeof name !== 'string' || !name.trim()) {
    res.status(400).json({ error: 'Name is required' });
    return;
  }

  const cleanName = name.trim().slice(0, 255);
  const cleanCategory = (category && typeof category === 'string' && category.trim())
    ? category.trim().slice(0, 100)
    : inferCategory(cleanName);
  const cleanLocation = (location && typeof location === 'string' && location.trim())
    ? location.trim().slice(0, 100)
    : 'Dispensa';
  const cleanUnit = unit ? String(unit).trim().slice(0, 50) : 'pcs';
  const cleanNotes = notes ? String(notes).trim().slice(0, 1000) : null;

  const item = createShoppingItem({
    name: cleanName,
    quantity: typeof quantity === 'number' ? quantity : parseFloat(quantity) || 1,
    unit: cleanUnit,
    category: cleanCategory,
    location: cleanLocation,
    notes: cleanNotes,
    is_checked: Boolean(is_checked)
  });

  res.status(201).json(item);
});

// PUT /api/shopping-list/:id
shoppingListRouter.put('/:id', (req: Request, res: Response) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) {
    res.status(400).json({ error: 'Invalid ID' });
    return;
  }

  const { name, quantity, unit, category, location, notes, is_checked } = req.body;

  const updated = updateShoppingItem(id, {
    ...(name !== undefined ? { name: String(name).trim().slice(0, 255) } : {}),
    ...(quantity !== undefined ? { quantity: parseFloat(quantity) } : {}),
    ...(unit !== undefined ? { unit: unit ? String(unit).trim().slice(0, 50) : 'pcs' } : {}),
    ...(category !== undefined ? { category: category ? String(category).trim().slice(0, 100) : null } : {}),
    ...(location !== undefined ? { location: location ? String(location).trim().slice(0, 100) : 'Dispensa' } : {}),
    ...(notes !== undefined ? { notes: notes ? String(notes).trim().slice(0, 1000) : null } : {}),
    ...(is_checked !== undefined ? { is_checked: Boolean(is_checked) } : {})
  });

  if (!updated) {
    res.status(404).json({ error: 'Shopping item not found' });
    return;
  }

  res.json(updated);
});

// POST /api/shopping-list/:id/restock
shoppingListRouter.post('/:id/restock', (req: Request, res: Response) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) {
    res.status(400).json({ error: 'Invalid ID' });
    return;
  }

  const result = restockShoppingItemToPantry(id);
  if (!result) {
    res.status(404).json({ error: 'Shopping item not found' });
    return;
  }

  res.json({
    success: true,
    ...result
  });
});

// DELETE /api/shopping-list/:id
shoppingListRouter.delete('/:id', (req: Request, res: Response) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) {
    res.status(400).json({ error: 'Invalid ID' });
    return;
  }

  const success = deleteShoppingItem(id);
  if (!success) {
    res.status(404).json({ error: 'Shopping item not found' });
    return;
  }

  res.json({ success: true, id });
});
