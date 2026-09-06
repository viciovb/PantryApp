import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import fs from 'node:fs';
import { SCHEMA_SQL } from './schema.js';

let currentDb: DatabaseSync | null = null;

export function getDatabase(dbPath?: string): DatabaseSync {
  if (currentDb && !dbPath) {
    return currentDb;
  }

  if (currentDb && dbPath) {
    try {
      currentDb.close();
    } catch {
      // ignore
    }
    currentDb = null;
  }

  const resolvedPath = dbPath || process.env.DATABASE_PATH || path.join(process.cwd(), 'data', 'pantry.db');

  if (resolvedPath !== ':memory:') {
    const dir = path.dirname(resolvedPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  const db = new DatabaseSync(resolvedPath);
  db.exec(SCHEMA_SQL);

  // Auto-migration: ensure location column exists on items table
  try {
    const tableInfo = db.prepare('PRAGMA table_info(items)').all() as Array<{ name: string }>;
    const colNames = tableInfo.map(c => c.name);
    if (!colNames.includes('location')) {
      db.exec("ALTER TABLE items ADD COLUMN location TEXT DEFAULT 'Dispensa'");
    }
    db.exec("CREATE INDEX IF NOT EXISTS idx_items_location ON items(location)");
  } catch {
    // ignore
  }

  currentDb = db;
  return db;
}

export function closeDatabase(): void {
  if (currentDb) {
    try {
      currentDb.close();
    } catch {
      // ignore
    }
    currentDb = null;
  }
}
