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
