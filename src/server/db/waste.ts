import { getDatabase } from './index.js';

export interface WasteLog {
  id: number;
  item_id: number | null;
  name: string;
  category: string | null;
  location: string | null;
  quantity: number;
  unit: string;
  action: 'consumed' | 'wasted';
  reason: string | null;
  logged_at: string;
}

export interface CreateWasteLogInput {
  item_id?: number | null;
  name: string;
  category?: string | null;
  location?: string | null;
  quantity?: number;
  unit?: string;
  action: 'consumed' | 'wasted';
  reason?: string | null;
}

export interface WasteStats {
  totalLogged: number;
  consumedCount: number;
  wastedCount: number;
  wasteRate: number;
  savedRate: number;
  reasonsBreakdown: Array<{ reason: string; count: number }>;
  categoriesBreakdown: Array<{ category: string; count: number }>;
  recentLogs: WasteLog[];
}

export function createWasteLog(input: CreateWasteLogInput): WasteLog {
  const db = getDatabase();
  const now = new Date().toISOString();

  const stmt = db.prepare(`
    INSERT INTO waste_logs (
      item_id, name, category, location, quantity, unit, action, reason, logged_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const info = stmt.run(
    input.item_id ?? null,
    input.name.trim(),
    input.category ?? null,
    input.location ?? 'Dispensa',
    input.quantity ?? 1,
    input.unit ?? 'pcs',
    input.action,
    input.reason ?? null,
    now
  );

  const id = Number(info.lastInsertRowid);
  const getStmt = db.prepare('SELECT * FROM waste_logs WHERE id = ?');
  return getStmt.get(id) as unknown as WasteLog;
}

export function getWasteLogs(options?: { limit?: number; action?: 'consumed' | 'wasted' }): WasteLog[] {
  const db = getDatabase();
  const limit = options?.limit ?? 50;

  if (options?.action) {
    const stmt = db.prepare(`
      SELECT * FROM waste_logs
      WHERE action = ?
      ORDER BY logged_at DESC
      LIMIT ?
    `);
    return stmt.all(options.action, limit) as unknown as WasteLog[];
  }

  const stmt = db.prepare(`
    SELECT * FROM waste_logs
    ORDER BY logged_at DESC
    LIMIT ?
  `);
  return stmt.all(limit) as unknown as WasteLog[];
}

export function getWasteStats(): WasteStats {
  const db = getDatabase();

  const totalStmt = db.prepare(`
    SELECT
      COUNT(*) as total,
      SUM(CASE WHEN action = 'consumed' THEN 1 ELSE 0 END) as consumed,
      SUM(CASE WHEN action = 'wasted' THEN 1 ELSE 0 END) as wasted
    FROM waste_logs
  `);
  const totals = totalStmt.get() as { total: number; consumed: number; wasted: number };

  const totalLogged = totals?.total || 0;
  const consumedCount = totals?.consumed || 0;
  const wastedCount = totals?.wasted || 0;

  const wasteRate = totalLogged > 0 ? Number(((wastedCount / totalLogged) * 100).toFixed(1)) : 0;
  const savedRate = totalLogged > 0 ? Number(((consumedCount / totalLogged) * 100).toFixed(1)) : 100;

  // Reasons breakdown for wasted items
  const reasonsStmt = db.prepare(`
    SELECT COALESCE(reason, 'Non specificato') as reason, COUNT(*) as count
    FROM waste_logs
    WHERE action = 'wasted'
    GROUP BY reason
    ORDER BY count DESC
  `);
  const reasonsBreakdown = reasonsStmt.all() as Array<{ reason: string; count: number }>;

  // Categories breakdown for wasted items
  const categoriesStmt = db.prepare(`
    SELECT COALESCE(category, 'Altro') as category, COUNT(*) as count
    FROM waste_logs
    WHERE action = 'wasted'
    GROUP BY category
    ORDER BY count DESC
  `);
  const categoriesBreakdown = categoriesStmt.all() as Array<{ category: string; count: number }>;

  // Recent logs
  const recentLogs = getWasteLogs({ limit: 10 });

  return {
    totalLogged,
    consumedCount,
    wastedCount,
    wasteRate,
    savedRate,
    reasonsBreakdown,
    categoriesBreakdown,
    recentLogs
  };
}
