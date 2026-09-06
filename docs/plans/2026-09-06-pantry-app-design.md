# Pantry Hub - Technical Design Document

**Date:** 2026-09-06  
**Status:** Approved  
**Language:** English UI (App interface) / Italian (Documentation)

---

## 1. Overview & Objectives

Pantry Hub is a modern, self-hosted web application designed to manage a household pantry, specifically tailored for the UK market. It enables users to:
- Scan product barcodes using mobile or desktop cameras (EAN-13, UPC, etc.) or input barcodes manually.
- Automatically fetch product details (name, brand, category, packaging image) from Open Food Facts UK.
- Track stock quantities with customisable units of measure (`g`, `kg`, `ml`, `l`, `pcs`, `packs`, `cans`, `bottles`, etc.).
- Set expiration dates with visual indicators and alerts for items expiring within 2 days (or already expired).
- Track low stock using per-item thresholds and a global default fallback.
- Discover AI-powered recipes by combining 3-4 (or more) random or selected ingredients from the pantry, prioritising items nearing expiration, complete with external links to UK recipe sites (BBC Good Food, Allrecipes UK, Jamie Oliver).
- Export and import database backups in JSON format directly from the web interface.
- Run seamlessly on a Home Lab virtual machine, accessible across all devices via Tailscale or local network.

---

## 2. Architecture & Tech Stack

```
+-------------------------------------------------------------+
|                  Client (Browser / Mobile)                  |
|  - React 18 + TypeScript + Vite + Tailwind CSS             |
|  - Barcode Scanner (html5-qrcode / @zxing)                 |
|  - Lucide Icons + Responsive Mobile-first UI                |
+------------------------------+------------------------------+
                               | HTTP / REST API (Port 3000)
+------------------------------v------------------------------+
|               Backend Server (Node.js / Express)            |
|  - TypeScript + Express                                     |
|  - Open Food Facts UK Client (Cached)                       |
|  - AI Recipe Suggester (Google Gemini / OpenAI API)         |
|  - Backup / Restore Engine (JSON Validator)                 |
+------------------------------+------------------------------+
                               | SQLite Driver (better-sqlite3)
+------------------------------v------------------------------+
|                 Persistent Storage (SQLite)                 |
|  - Local File: data/pantry.db                               |
|  - Tables: items, settings, recipe_cache                    |
+-------------------------------------------------------------+
```

### Stack Components:
- **Runtime:** Node.js (v20+) with TypeScript.
- **Backend:** Express.js, providing REST endpoints and serving the compiled React frontend in production.
- **Database:** SQLite via `better-sqlite3` (zero latency, embedded, single-file storage).
- **Frontend:** React with Vite, Tailwind CSS, Lucide React icons.
- **Containerization:** Multi-stage `Dockerfile` and `docker-compose.yml` for self-hosting in homelab environments.

---

## 3. Database Schema

### Table: `items`
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | INTEGER | PRIMARY KEY AUTOINCREMENT | Unique item identifier |
| `barcode` | TEXT | NULLABLE, INDEXED | Barcode number (EAN-13, etc.) |
| `name` | TEXT | NOT NULL | Product name (e.g., "Semi-Skimmed Milk") |
| `brand` | TEXT | NULLABLE | Brand or manufacturer (e.g., "Tesco") |
| `category` | TEXT | NULLABLE | Product category |
| `image_url` | TEXT | NULLABLE | Product thumbnail image URL |
| `quantity` | REAL | NOT NULL DEFAULT 1 | Current quantity (e.g., 2.5) |
| `unit` | TEXT | NOT NULL DEFAULT 'pcs' | Unit of measurement |
| `expiry_date` | TEXT | NULLABLE | ISO date string (`YYYY-MM-DD`) |
| `low_stock_threshold` | REAL | NULLABLE | Per-item threshold (falls back to global setting if NULL) |
| `notes` | TEXT | NULLABLE | Optional user notes |
| `created_at` | TEXT | NOT NULL | ISO creation timestamp |
| `updated_at` | TEXT | NOT NULL | ISO update timestamp |

### Table: `settings`
| Column | Type | Constraints | Description |
|---|---|---|---|
| `key` | TEXT | PRIMARY KEY | Configuration key (`default_low_stock_threshold`, `gemini_api_key`, `ai_provider`) |
| `value` | TEXT | NOT NULL | Configuration value |

### Table: `recipe_cache`
| Column | Type | Constraints | Description |
|---|---|---|---|
| `ingredient_hash` | TEXT | PRIMARY KEY | SHA-256 hash of sorted ingredient list |
| `recipes_json` | TEXT | NOT NULL | Cached JSON array of 5 generated recipe objects |
| `created_at` | INTEGER | NOT NULL | Unix timestamp for cache eviction (e.g. 7 days) |

---

## 4. API Endpoints

### Items API
- `GET /api/items`: Retrieve all items. Query params: `filter=expiring` (<= 2 days), `filter=low_stock`, `search=query`.
- `GET /api/items/:id`: Get single item details.
- `POST /api/items`: Create item.
- `PUT /api/items/:id`: Update item attributes or adjust quantity.
- `DELETE /api/items/:id`: Remove item from pantry.

### Product & Barcode Lookup API
- `GET /api/products/lookup/:barcode`: Query Open Food Facts UK API (`https://world.openfoodfacts.org/api/v2/product/{barcode}.json`). Returns normalized product fields (`name`, `brand`, `category`, `image_url`, `suggested_quantity`, `suggested_unit`).

### AI Recipes API
- `POST /api/recipes/suggest`:
  - Request body: `{ ingredient_ids?: number[], count?: number }` (if `ingredient_ids` omitted, picks 3-4 random items prioritising expiring products).
  - Response: `{ recipes: Array<{ title: string, description: string, prep_time: string, ingredients_used: string[], external_search_url: string, site_source: string }> }`.

### Settings & Backup API
- `GET /api/settings`: Get user settings (thresholds, configured AI key status).
- `PUT /api/settings`: Update settings.
- `GET /api/backup/export`: Download full database snapshot as `pantry-backup-YYYY-MM-DD.json`.
- `POST /api/backup/import`: Validate and restore database from JSON file (options: `replace` or `merge`).

---

## 5. Frontend & User Experience

### 1. Dashboard (Home)
- **Top KPI Cards**:
  - **Expiring Soon**: Count of items expiring in $\le$ 2 days or already expired (alert badges).
  - **Running Low**: Count of items where quantity $\le$ item/global threshold.
  - **Total Items**: Total count of distinct pantry items.
- **Expiring Soon Section**: Quick list of items requiring immediate attention with "Cook With This" button linking directly to the AI Recipe generator.
- **Running Low Section**: Quick restock buttons (+1 / adjust quantity).
- **Pantry Inventory Grid**: Complete inventory list with search bar, category filter, quick quantity adjustments, edit and delete actions.

### 2. Barcode Scanning & Item Creation
- Floating Action Button / Header button: `+ Add Item / Scan`.
- Interactive camera scanner view utilizing HTML5 camera stream with target reticle.
- Instant manual barcode entry input with autofocus for barcode guns or manual typing.
- Auto-fill form from Open Food Facts UK upon barcode resolution, with manual overrides for quantity, unit, expiration date, and threshold.

### 3. "What to Cook" / AI Recipe Suggestions
- Dedicated navigation view.
- Ingredients selector displaying all pantry items with auto-selected 3-4 items (prioritising expiring items).
- "Surprise Me / Pick Random" button.
- "Generate Recipes" action invoking Gemini / OpenAI.
- Cards displaying 5 recipe titles, descriptions, pantry ingredients used, and direct links to BBC Good Food / UK recipe portals.

### 4. Settings & Backup/Restore
- Manage default low-stock threshold.
- Set / test Gemini API key.
- One-click Backup download (`.json`).
- Drag-and-drop Restore with preview and replace/merge mode selection.

---

## 6. Deployment & Environment

- Accessible via Tailscale on any device connected to the user's Tailscale tailnet.
- Docker configuration:
  - Dockerfile with Node.js Alpine base, multi-stage build (build client, compile server, bundle minimal production image).
  - `docker-compose.yml` with persistent volume mount for `./data` containing `pantry.db`.
- Can also run directly via `npm run dev` or `npm run build && npm start`.
