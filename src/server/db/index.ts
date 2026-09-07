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
  try {
    db.exec('PRAGMA foreign_keys = ON;');
  } catch {
    // ignore
  }
  if (resolvedPath !== ':memory:') {
    try {
      db.exec('PRAGMA journal_mode = WAL;');
      db.exec('PRAGMA busy_timeout = 5000;');
    } catch {
      // ignore
    }
  }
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

  // Auto-migration: ensure email column exists on users table and sync user emails
  try {
    const userTableInfo = db.prepare('PRAGMA table_info(users)').all() as Array<{ name: string }>;
    const userColNames = userTableInfo.map(c => c.name);
    if (!userColNames.includes('email')) {
      db.exec("ALTER TABLE users ADD COLUMN email TEXT");
    }
    db.exec("CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email ON users(email)");

    // Associate email for vicio if not set
    db.exec("UPDATE users SET email = 'viciovb@gmail.com' WHERE username = 'vicio' AND (email IS NULL OR email = '')");

    // Rename 'moglie' to 'alessia' if present from initial setup
    db.exec("UPDATE users SET username = 'alessia', display_name = 'Alessia' WHERE username = 'moglie'");

    // Associate email for alessia if not set
    db.exec("UPDATE users SET email = 'alecip88@gmail.com' WHERE username = 'alessia' AND (email IS NULL OR email = '')");

    // Auto-migration: ensure role column exists on users table
    if (!userColNames.includes('role')) {
      db.exec("ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'member'");
    }

    // Set role admin for vicio, member for alessia
    db.exec("UPDATE users SET role = 'admin' WHERE username = 'vicio'");
    db.exec("UPDATE users SET role = 'member' WHERE username = 'alessia' AND (role IS NULL OR role = '')");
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
