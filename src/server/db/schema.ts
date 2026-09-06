export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  barcode TEXT,
  name TEXT NOT NULL,
  brand TEXT,
  category TEXT,
  location TEXT DEFAULT 'Dispensa',
  image_url TEXT,
  quantity REAL NOT NULL DEFAULT 1,
  unit TEXT NOT NULL DEFAULT 'pcs',
  expiry_date TEXT,
  low_stock_threshold REAL,
  notes TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_items_barcode ON items(barcode);
CREATE INDEX IF NOT EXISTS idx_items_expiry ON items(expiry_date);
CREATE INDEX IF NOT EXISTS idx_items_location ON items(location);

CREATE TABLE IF NOT EXISTS shopping_list (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  quantity REAL NOT NULL DEFAULT 1,
  unit TEXT NOT NULL DEFAULT 'pcs',
  category TEXT,
  location TEXT DEFAULT 'Dispensa',
  notes TEXT,
  is_checked INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS waste_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  item_id INTEGER,
  name TEXT NOT NULL,
  category TEXT,
  location TEXT,
  quantity REAL NOT NULL,
  unit TEXT NOT NULL,
  action TEXT NOT NULL,
  reason TEXT,
  logged_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS recipe_cache (
  query_key TEXT PRIMARY KEY,
  recipes_json TEXT NOT NULL,
  cached_at INTEGER NOT NULL
);

INSERT OR IGNORE INTO settings (key, value) VALUES ('default_low_stock_threshold', '1');
`;

