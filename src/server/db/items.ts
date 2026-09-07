import { getDatabase } from './index.js';
import { getSetting } from './settings.js';

export interface PantryItem {
  id: number;
  barcode: string | null;
  name: string;
  brand: string | null;
  category: string | null;
  location: string | null;
  image_url: string | null;
  quantity: number;
  unit: string;
  expiry_date: string | null;
  low_stock_threshold: number | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateItemInput {
  barcode?: string | null;
  name: string;
  brand?: string | null;
  category?: string | null;
  location?: string | null;
  image_url?: string | null;
  quantity?: number;
  unit?: string;
  expiry_date?: string | null;
  low_stock_threshold?: number | null;
  notes?: string | null;
}

export type UpdateItemInput = Partial<CreateItemInput>;

export function createItem(input: CreateItemInput): PantryItem {
  const db = getDatabase();
  const now = new Date().toISOString();

  const stmt = db.prepare(`
    INSERT INTO items (
      barcode, name, brand, category, location, image_url,
      quantity, unit, expiry_date, low_stock_threshold, notes,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const info = stmt.run(
    input.barcode ?? null,
    input.name,
    input.brand ?? null,
    input.category ?? null,
    input.location || 'Dispensa',
    input.image_url ?? null,
    input.quantity ?? 1,
    input.unit ?? 'pcs',
    input.expiry_date ?? null,
    input.low_stock_threshold ?? null,
    input.notes ?? null,
    now,
    now
  );

  const id = Number(info.lastInsertRowid);
  return getItemById(id)!;
}

export function getItemById(id: number): PantryItem | null {
  const db = getDatabase();
  const stmt = db.prepare('SELECT * FROM items WHERE id = ?');
  const row = stmt.get(id) as unknown as PantryItem | undefined;
  return row ?? null;
}

export function getItems(options?: { search?: string; location?: string }): PantryItem[] {
  const db = getDatabase();
  if (options?.search && options?.location) {
    const term = `%${options.search}%`;
    const stmt = db.prepare(`
      SELECT * FROM items
      WHERE location = ? AND (name LIKE ? OR brand LIKE ? OR category LIKE ? OR barcode LIKE ?)
      ORDER BY updated_at DESC
    `);
    return stmt.all(options.location, term, term, term, term) as unknown as PantryItem[];
  }

  if (options?.search) {
    const term = `%${options.search}%`;
    const stmt = db.prepare(`
      SELECT * FROM items
      WHERE name LIKE ? OR brand LIKE ? OR category LIKE ? OR barcode LIKE ?
      ORDER BY updated_at DESC
    `);
    return stmt.all(term, term, term, term) as unknown as PantryItem[];
  }

  if (options?.location) {
    const stmt = db.prepare('SELECT * FROM items WHERE location = ? ORDER BY updated_at DESC');
    return stmt.all(options.location) as unknown as PantryItem[];
  }

  const stmt = db.prepare('SELECT * FROM items ORDER BY updated_at DESC');
  return stmt.all() as unknown as PantryItem[];
}

export function updateItem(id: number, input: UpdateItemInput): PantryItem | null {
  const db = getDatabase();
  const current = getItemById(id);
  if (!current) return null;

  const now = new Date().toISOString();

  const updated: PantryItem = {
    ...current,
    barcode: input.barcode !== undefined ? input.barcode : current.barcode,
    name: input.name !== undefined ? input.name : current.name,
    brand: input.brand !== undefined ? input.brand : current.brand,
    category: input.category !== undefined ? input.category : current.category,
    location: input.location !== undefined ? input.location : (current.location || 'Dispensa'),
    image_url: input.image_url !== undefined ? input.image_url : current.image_url,
    quantity: input.quantity !== undefined ? input.quantity : current.quantity,
    unit: input.unit !== undefined ? input.unit : current.unit,
    expiry_date: input.expiry_date !== undefined ? input.expiry_date : current.expiry_date,
    low_stock_threshold: input.low_stock_threshold !== undefined ? input.low_stock_threshold : current.low_stock_threshold,
    notes: input.notes !== undefined ? input.notes : current.notes,
    updated_at: now
  };

  const stmt = db.prepare(`
    UPDATE items SET
      barcode = ?,
      name = ?,
      brand = ?,
      category = ?,
      location = ?,
      image_url = ?,
      quantity = ?,
      unit = ?,
      expiry_date = ?,
      low_stock_threshold = ?,
      notes = ?,
      updated_at = ?
    WHERE id = ?
  `);

  stmt.run(
    updated.barcode,
    updated.name,
    updated.brand,
    updated.category,
    updated.location,
    updated.image_url,
    updated.quantity,
    updated.unit,
    updated.expiry_date,
    updated.low_stock_threshold,
    updated.notes,
    updated.updated_at,
    id
  );

  return getItemById(id);
}

export function deleteItem(id: number): boolean {
  const db = getDatabase();
  const stmt = db.prepare('DELETE FROM items WHERE id = ?');
  const info = stmt.run(id);
  return info.changes > 0;
}

export function getExpiringItems(daysAhead = 2): PantryItem[] {
  const db = getDatabase();
  // Target date at end of daysAhead
  const targetDate = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

  const stmt = db.prepare(`
    SELECT * FROM items
    WHERE expiry_date IS NOT NULL AND expiry_date <= ?
    ORDER BY expiry_date ASC
  `);

  return stmt.all(targetDate) as unknown as PantryItem[];
}

export function getLowStockItems(): PantryItem[] {
  const db = getDatabase();
  const defaultThreshold = parseFloat(getSetting('default_low_stock_threshold') || '1');

  const stmt = db.prepare(`
    SELECT * FROM items
    WHERE quantity <= COALESCE(low_stock_threshold, ?)
    ORDER BY quantity ASC
  `);

  return stmt.all(defaultThreshold) as unknown as PantryItem[];
}

export function createItemsBatch(inputs: CreateItemInput[]): PantryItem[] {
  if (!inputs || inputs.length === 0) return [];

  const db = getDatabase();
  const now = new Date().toISOString();
  const created: PantryItem[] = [];

  const stmt = db.prepare(`
    INSERT INTO items (
      barcode, name, brand, category, location, image_url,
      quantity, unit, expiry_date, low_stock_threshold, notes,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  db.exec('BEGIN TRANSACTION');
  try {
    for (const input of inputs) {
      if (!input.name || !input.name.trim()) continue;
      const info = stmt.run(
        input.barcode ?? null,
        input.name.trim().slice(0, 255),
        input.brand ?? null,
        input.category ?? null,
        input.location || 'Dispensa',
        input.image_url ?? null,
        input.quantity ?? 1,
        input.unit ?? 'pcs',
        input.expiry_date ?? null,
        input.low_stock_threshold ?? null,
        input.notes ?? null,
        now,
        now
      );
      const row = getItemById(Number(info.lastInsertRowid));
      if (row) created.push(row);
    }
    db.exec('COMMIT');
    return created;
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {}
    throw err;
  }
}

