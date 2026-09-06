import { getDatabase } from './index.js';
import { getLowStockItems, createItem, getItems, updateItem, PantryItem } from './items.js';

export interface ShoppingItem {
  id: number;
  name: string;
  quantity: number;
  unit: string;
  category: string | null;
  location: string | null;
  notes: string | null;
  is_checked: number; // 0 or 1
  created_at: string;
  updated_at: string;
}

export interface CreateShoppingItemInput {
  name: string;
  quantity?: number;
  unit?: string;
  category?: string | null;
  location?: string | null;
  notes?: string | null;
  is_checked?: number | boolean;
}

export type UpdateShoppingItemInput = Partial<CreateShoppingItemInput>;

export function getShoppingList(): ShoppingItem[] {
  const db = getDatabase();
  const stmt = db.prepare(`
    SELECT * FROM shopping_list
    ORDER BY is_checked ASC, updated_at DESC
  `);
  return stmt.all() as unknown as ShoppingItem[];
}

export function getShoppingItemById(id: number): ShoppingItem | null {
  const db = getDatabase();
  const stmt = db.prepare('SELECT * FROM shopping_list WHERE id = ?');
  const row = stmt.get(id) as unknown as ShoppingItem | undefined;
  return row ?? null;
}

export function createShoppingItem(input: CreateShoppingItemInput): ShoppingItem {
  const db = getDatabase();
  const now = new Date().toISOString();
  const isChecked = input.is_checked ? 1 : 0;

  const stmt = db.prepare(`
    INSERT INTO shopping_list (
      name, quantity, unit, category, location, notes, is_checked, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const info = stmt.run(
    input.name.trim(),
    input.quantity ?? 1,
    input.unit ?? 'pcs',
    input.category ?? null,
    input.location ?? 'Dispensa',
    input.notes ?? null,
    isChecked,
    now,
    now
  );

  const id = Number(info.lastInsertRowid);
  return getShoppingItemById(id)!;
}

export function updateShoppingItem(id: number, input: UpdateShoppingItemInput): ShoppingItem | null {
  const db = getDatabase();
  const current = getShoppingItemById(id);
  if (!current) return null;

  const now = new Date().toISOString();
  const isChecked = input.is_checked !== undefined ? (input.is_checked ? 1 : 0) : current.is_checked;

  const updated: ShoppingItem = {
    ...current,
    name: input.name !== undefined ? input.name.trim() : current.name,
    quantity: input.quantity !== undefined ? input.quantity : current.quantity,
    unit: input.unit !== undefined ? input.unit : current.unit,
    category: input.category !== undefined ? input.category : current.category,
    location: input.location !== undefined ? input.location : current.location,
    notes: input.notes !== undefined ? input.notes : current.notes,
    is_checked: isChecked,
    updated_at: now
  };

  const stmt = db.prepare(`
    UPDATE shopping_list SET
      name = ?,
      quantity = ?,
      unit = ?,
      category = ?,
      location = ?,
      notes = ?,
      is_checked = ?,
      updated_at = ?
    WHERE id = ?
  `);

  stmt.run(
    updated.name,
    updated.quantity,
    updated.unit,
    updated.category,
    updated.location,
    updated.notes,
    updated.is_checked,
    updated.updated_at,
    id
  );

  return getShoppingItemById(id);
}

export function deleteShoppingItem(id: number): boolean {
  const db = getDatabase();
  const stmt = db.prepare('DELETE FROM shopping_list WHERE id = ?');
  const info = stmt.run(id);
  return info.changes > 0;
}

export function clearCompletedShoppingItems(): number {
  const db = getDatabase();
  const stmt = db.prepare('DELETE FROM shopping_list WHERE is_checked = 1');
  const info = stmt.run();
  return Number(info.changes);
}

export function addLowStockToShoppingList(): { addedCount: number; itemsAdded: ShoppingItem[] } {
  const lowStock = getLowStockItems();
  const currentShopping = getShoppingList();
  const existingNames = new Set(
    currentShopping.filter(s => !s.is_checked).map(s => s.name.toLowerCase().trim())
  );

  const itemsAdded: ShoppingItem[] = [];

  for (const item of lowStock) {
    const norm = item.name.toLowerCase().trim();
    if (!existingNames.has(norm)) {
      const threshold = item.low_stock_threshold || 1;
      const restockQty = Math.max(1, Math.ceil(threshold * 2 - item.quantity));
      const added = createShoppingItem({
        name: item.name,
        quantity: restockQty,
        unit: item.unit,
        category: item.category,
        location: item.location || 'Dispensa',
        notes: `Restock needed (current: ${item.quantity} ${item.unit})`
      });
      itemsAdded.push(added);
      existingNames.add(norm);
    }
  }

  return { addedCount: itemsAdded.length, itemsAdded };
}

export function restockShoppingItemToPantry(shoppingItemId: number): { pantryItem: PantryItem; shoppingItem: ShoppingItem } | null {
  const shoppingItem = getShoppingItemById(shoppingItemId);
  if (!shoppingItem) return null;

  const pantryItems = getItems();
  const existingPantryItem = pantryItems.find(
    p => p.name.toLowerCase().trim() === shoppingItem.name.toLowerCase().trim()
  );

  let updatedPantryItem: PantryItem;

  if (existingPantryItem) {
    const newQty = (existingPantryItem.quantity || 0) + (shoppingItem.quantity || 1);
    updatedPantryItem = updateItem(existingPantryItem.id, {
      quantity: newQty,
      unit: shoppingItem.unit || existingPantryItem.unit
    })!;
  } else {
    updatedPantryItem = createItem({
      name: shoppingItem.name,
      quantity: shoppingItem.quantity || 1,
      unit: shoppingItem.unit || 'pcs',
      category: shoppingItem.category,
      location: shoppingItem.location || 'Dispensa'
    });
  }

  // Mark shopping item as checked
  const updatedShoppingItem = updateShoppingItem(shoppingItemId, { is_checked: 1 })!;

  return {
    pantryItem: updatedPantryItem,
    shoppingItem: updatedShoppingItem
  };
}
