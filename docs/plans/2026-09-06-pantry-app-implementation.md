# Pantry Hub Implementation Plan

> **For Antigravity:** REQUIRED WORKFLOW: Use `.agent/workflows/execute-plan.md` to execute this plan in single-flow mode.

**Goal:** Build a complete, self-hosted Pantry Management Web App tailored for the UK market with barcode scanning, Open Food Facts product lookup, customizable quantities and units, expiry and low-stock alerts, AI-driven recipe ideas from pantry items with external links, and JSON backup/restore.

**Architecture:** A monolithic Node.js/TypeScript backend running Express and `better-sqlite3` embedded database, serving a responsive Vite + React + Tailwind CSS frontend on port 3000, containerized with Docker for home lab deployment over Tailscale.

**Tech Stack:** Node.js, TypeScript, Express, SQLite (`better-sqlite3`), Vitest, Supertest, React, Vite, Tailwind CSS, Lucide React, ZXing/Camera API, Google Gemini API.

---

### Task 1: Project Setup & Tooling Configuration

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `tsconfig.server.json`
- Create: `vite.config.ts`
- Create: `tailwind.config.js`
- Create: `postcss.config.js`
- Create: `vitest.config.ts`
- Test: `tests/server/health.test.ts`

**Step 1: Write the failing test**
Create `tests/server/health.test.ts`:
```typescript
import { describe, it, expect } from 'vitest';

describe('Initial Environment Sanity Check', () => {
  it('should verify test runner works', () => {
    expect(true).toBe(true);
  });
});
```

**Step 2: Run test to verify it fails (missing runner / package.json)**
Run: `npm test`
Expected: FAIL or error indicating missing package.json / vitest.

**Step 3: Write minimal implementation**
Initialize `package.json` with scripts:
- `dev`: `concurrently "npm run dev:server" "npm run dev:client"`
- `build`: `tsc -p tsconfig.server.json && vite build`
- `start`: `node dist/server/index.js`
- `test`: `vitest run`
Install dependencies:
- Backend: `express`, `better-sqlite3`, `cors`, `dotenv`, `@google/genai`
- Dev/Build: `typescript`, `@types/node`, `@types/express`, `@types/better-sqlite3`, `@types/cors`, `vite`, `@vitejs/plugin-react`, `tailwindcss`, `postcss`, `autoprefixer`, `vitest`, `supertest`, `@types/supertest`, `tsx`
- Frontend: `react`, `react-dom`, `lucide-react`, `@zxing/library`, `@types/react`, `@types/react-dom`

Configure `tsconfig.json`, `tsconfig.server.json`, `vite.config.ts`, `vitest.config.ts`.

**Step 4: Run test to verify it passes**
Run: `npm test`
Expected: PASS (1 test passed).

**Step 5: Commit**
```bash
git add package.json tsconfig*.json vite.config.ts vitest.config.ts tailwind.config.js postcss.config.js tests/
git commit -m "chore: setup project tooling and test infrastructure"
```

---

### Task 2: Database Layer & SQLite Schema

**Files:**
- Create: `src/server/db/schema.ts`
- Create: `src/server/db/index.ts`
- Create: `src/server/db/items.ts`
- Create: `src/server/db/settings.ts`
- Test: `tests/server/db.test.ts`

**Step 1: Write the failing test**
Create `tests/server/db.test.ts`:
```typescript
import { describe, it, expect, beforeEach } from 'vitest';
import { getDatabase, closeDatabase } from '../../src/server/db';
import { createItem, getItems, updateItem, deleteItem } from '../../src/server/db/items';
import { getSetting, setSetting } from '../../src/server/db/settings';

describe('Database Layer', () => {
  beforeEach(() => {
    getDatabase(':memory:');
  });

  it('should insert and retrieve a pantry item', () => {
    const item = createItem({
      barcode: '5000128000000',
      name: 'Baked Beans in Tomato Sauce',
      brand: 'Heinz',
      category: 'Canned Goods',
      image_url: 'https://example.com/beans.jpg',
      quantity: 4,
      unit: 'cans',
      expiry_date: '2026-12-31',
      low_stock_threshold: 2
    });
    expect(item.id).toBeDefined();
    expect(item.name).toBe('Baked Beans in Tomato Sauce');

    const all = getItems();
    expect(all.length).toBe(1);
    expect(all[0].quantity).toBe(4);
  });

  it('should manage settings', () => {
    setSetting('default_low_stock_threshold', '3');
    expect(getSetting('default_low_stock_threshold')).toBe('3');
  });
});
```

**Step 2: Run test to verify it fails**
Run: `npx vitest run tests/server/db.test.ts`
Expected: FAIL (Cannot find module `../../src/server/db`).

**Step 3: Write minimal implementation**
- `src/server/db/schema.ts`: SQLite DDL for `items`, `settings`, `recipe_cache` with indexes on `barcode` and `expiry_date`.
- `src/server/db/index.ts`: Database connection management, table initialization, and in-memory test support.
- `src/server/db/items.ts`: CRUD operations (`createItem`, `getItems`, `getItemById`, `updateItem`, `deleteItem`, `getExpiringItems`, `getLowStockItems`).
- `src/server/db/settings.ts`: `getSetting`, `setSetting`, `getAllSettings`.

**Step 4: Run test to verify it passes**
Run: `npx vitest run tests/server/db.test.ts`
Expected: PASS.

**Step 5: Commit**
```bash
git add src/server/db tests/server/db.test.ts
git commit -m "feat(db): implement SQLite schema and CRUD methods"
```

---

### Task 3: Open Food Facts UK Integration Service

**Files:**
- Create: `src/server/services/openFoodFacts.ts`
- Test: `tests/server/openFoodFacts.test.ts`

**Step 1: Write the failing test**
Create `tests/server/openFoodFacts.test.ts`:
```typescript
import { describe, it, expect, vi } from 'vitest';
import { lookupBarcode } from '../../src/server/services/openFoodFacts';

describe('Open Food Facts UK Lookup', () => {
  it('should parse UK product response correctly', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        status: 1,
        product: {
          product_name: 'British Whole Milk 2 Pints 1.136L',
          brands: 'Tesco',
          categories: 'Dairy, Milks, Fresh Milks',
          image_front_url: 'https://images.openfoodfacts.org/milk.jpg',
          quantity: '1.136 l'
        }
      })
    });
    global.fetch = mockFetch;

    const result = await lookupBarcode('5051007000000');
    expect(result.found).toBe(true);
    expect(result.name).toBe('British Whole Milk 2 Pints 1.136L');
    expect(result.brand).toBe('Tesco');
    expect(result.suggested_unit).toBe('l');
    expect(result.suggested_quantity).toBe(1.136);
  });

  it('should handle product not found gracefully', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ status: 0 })
    });

    const result = await lookupBarcode('0000000000000');
    expect(result.found).toBe(false);
  });
});
```

**Step 2: Run test to verify it fails**
Run: `npx vitest run tests/server/openFoodFacts.test.ts`
Expected: FAIL (Cannot find module).

**Step 3: Write minimal implementation**
In `src/server/services/openFoodFacts.ts`:
- Fetch from `https://world.openfoodfacts.org/api/v2/product/${barcode}.json` with headers `User-Agent: PantryHubUK - Version 1.0`.
- Extract and normalize fields (`name`, `brand`, `category`, `image_url`, parsed `suggested_quantity` and `suggested_unit`).
- Parse unit strings (e.g. "500g" -> 500 & 'g', "1L" -> 1 & 'l', "6 pack" -> 6 & 'packs').

**Step 4: Run test to verify it passes**
Run: `npx vitest run tests/server/openFoodFacts.test.ts`
Expected: PASS.

**Step 5: Commit**
```bash
git add src/server/services/openFoodFacts.ts tests/server/openFoodFacts.test.ts
git commit -m "feat(services): implement Open Food Facts UK lookup"
```

---

### Task 4: REST API Endpoints & Backup/Restore Logic

**Files:**
- Create: `src/server/app.ts`
- Create: `src/server/routes/items.ts`
- Create: `src/server/routes/products.ts`
- Create: `src/server/routes/settings.ts`
- Create: `src/server/routes/backup.ts`
- Test: `tests/server/api.test.ts`

**Step 1: Write the failing test**
Create `tests/server/api.test.ts`:
```typescript
import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/server/app';
import { getDatabase } from '../../src/server/db';

describe('Pantry API Endpoints', () => {
  let app: any;
  beforeEach(() => {
    getDatabase(':memory:');
    app = createApp();
  });

  it('POST /api/items creates item and GET /api/items returns it', async () => {
    const res = await request(app)
      .post('/api/items')
      .send({
        name: 'Cheddar Cheese',
        brand: 'Cathedral City',
        quantity: 350,
        unit: 'g',
        expiry_date: '2026-09-08'
      });
    expect(res.status).toBe(201);
    expect(res.body.id).toBeDefined();

    const listRes = await request(app).get('/api/items');
    expect(listRes.status).toBe(200);
    expect(listRes.body.length).toBe(1);
  });

  it('GET /api/backup/export and POST /api/backup/import works', async () => {
    await request(app).post('/api/items').send({ name: 'Apples', quantity: 6, unit: 'pcs' });
    const backupRes = await request(app).get('/api/backup/export');
    expect(backupRes.status).toBe(200);
    expect(backupRes.body.items.length).toBe(1);

    // Reset and restore
    getDatabase(':memory:');
    const restoreRes = await request(app)
      .post('/api/backup/import')
      .send({ backup: backupRes.body, mode: 'replace' });
    expect(restoreRes.status).toBe(200);

    const checkRes = await request(app).get('/api/items');
    expect(checkRes.body.length).toBe(1);
    expect(checkRes.body[0].name).toBe('Apples');
  });
});
```

**Step 2: Run test to verify it fails**
Run: `npx vitest run tests/server/api.test.ts`
Expected: FAIL.

**Step 3: Write minimal implementation**
- `src/server/app.ts`: Express application setup with JSON body parser, CORS, and route registration.
- `src/server/routes/items.ts`: CRUD routes + filters (`expiring`, `low_stock`, `search`).
- `src/server/routes/products.ts`: `GET /api/products/lookup/:barcode`.
- `src/server/routes/settings.ts`: Settings read/write.
- `src/server/routes/backup.ts`: Export snapshot and import with validation.

**Step 4: Run test to verify it passes**
Run: `npx vitest run tests/server/api.test.ts`
Expected: PASS.

**Step 5: Commit**
```bash
git add src/server/routes src/server/app.ts tests/server/api.test.ts
git commit -m "feat(api): implement items, products, settings, and backup endpoints"
```

---

### Task 5: AI Recipe Suggestion Engine & Service

**Files:**
- Create: `src/server/services/recipeSuggester.ts`
- Create: `src/server/routes/recipes.ts`
- Test: `tests/server/recipes.test.ts`

**Step 1: Write the failing test**
Create `tests/server/recipes.test.ts`:
```typescript
import { describe, it, expect, vi } from 'vitest';
import { generateRecipeSuggestions, buildSearchUrl } from '../../src/server/services/recipeSuggester';

describe('Recipe Suggestion Engine', () => {
  it('builds external UK search link correctly', () => {
    const url = buildSearchUrl('Creamy Mushroom Pasta');
    expect(url).toContain('bbcgoodfood.com');
    expect(url).toContain('Creamy+Mushroom+Pasta');
  });

  it('selects random pantry items prioritising expiring items', () => {
    // Tests deterministic ingredient picking logic
  });
});
```

**Step 2: Run test to verify it fails**
Run: `npx vitest run tests/server/recipes.test.ts`
Expected: FAIL.

**Step 3: Write minimal implementation**
- `src/server/services/recipeSuggester.ts`:
  - Algorithm to pick 3-4 pantry items (scoring expiring items higher).
  - Prompt construction for Google Gemini / OpenAI (specifying UK kitchen recipes, 5 recipe titles, descriptions, used ingredients, and estimated prep time).
  - Fallback generator that builds curated UK recipe ideas and links to BBC Good Food / Allrecipes UK if no API key is provided.
  - Caching in `recipe_cache` table.
- `src/server/routes/recipes.ts`: `POST /api/recipes/suggest`.

**Step 4: Run test to verify it passes**
Run: `npx vitest run tests/server/recipes.test.ts`
Expected: PASS.

**Step 5: Commit**
```bash
git add src/server/services/recipeSuggester.ts src/server/routes/recipes.ts tests/server/recipes.test.ts
git commit -m "feat(recipes): implement AI multi-ingredient recipe suggester"
```

---

### Task 6: Frontend Setup & Navigation Shell

**Files:**
- Create: `src/client/index.html`
- Create: `src/client/src/main.tsx`
- Create: `src/client/src/App.tsx`
- Create: `src/client/src/types.ts`
- Create: `src/client/src/api.ts`
- Create: `src/client/src/components/Navbar.tsx`
- Test: `tests/client/App.test.tsx`

**Step 1: Write the failing test**
Create `tests/client/App.test.tsx` verifying tab navigation (Dashboard, Pantry Inventory, What to Cook, Settings).

**Step 2: Run test to verify it fails**
Run: `npx vitest run tests/client/App.test.tsx`
Expected: FAIL.

**Step 3: Write minimal implementation**
- Navigation bar with Pantry Hub logo, active tab indicator, and mobile bottom bar.
- Shared API client in `src/client/src/api.ts` for talking to `/api/*`.
- Responsive layout with Tailwind CSS.

**Step 4: Run test to verify it passes**
Run: `npx vitest run tests/client/App.test.tsx`
Expected: PASS.

**Step 5: Commit**
```bash
git add src/client tests/client
git commit -m "feat(client): implement navigation shell and API client"
```

---

### Task 7: Barcode Scanner & Add/Edit Item Modal

**Files:**
- Create: `src/client/src/components/BarcodeScannerModal.tsx`
- Create: `src/client/src/components/ItemFormModal.tsx`
- Test: `tests/client/ItemFormModal.test.tsx`

**Step 1: Write the failing test**
Verify form input handling, unit selection (`g`, `kg`, `ml`, `l`, `pcs`, `packs`, `cans`, `bottles`), expiry quick buttons (+3d, +1w, +1m), and submit event.

**Step 2: Run test to verify it fails**
Run: `npx vitest run tests/client/ItemFormModal.test.tsx`
Expected: FAIL.

**Step 3: Write minimal implementation**
- `BarcodeScannerModal.tsx`: Camera viewfinder using `@zxing/library` with video stream, torch toggle, and fallback text input for manual barcode entry.
- On barcode detection, trigger `api.lookupBarcode(code)`. Pre-populate `ItemFormModal`.
- `ItemFormModal.tsx`: Fields for name, brand, category, quantity, unit dropdown, expiry date picker, and low-stock threshold.

**Step 4: Run test to verify it passes**
Run: `npx vitest run tests/client/ItemFormModal.test.tsx`
Expected: PASS.

**Step 5: Commit**
```bash
git add src/client/src/components/BarcodeScannerModal.tsx src/client/src/components/ItemFormModal.tsx tests/client/ItemFormModal.test.tsx
git commit -m "feat(client): add camera barcode scanner and item form modal"
```

---

### Task 8: Dashboard with Expiring & Low Stock Alerts

**Files:**
- Create: `src/client/src/components/Dashboard.tsx`
- Create: `src/client/src/components/ItemCard.tsx`
- Test: `tests/client/Dashboard.test.tsx`

**Step 1: Write the failing test**
Test that Dashboard displays:
- Expiring items section with warning badge for items with expiry $\le$ 2 days.
- Low stock section with current vs threshold.
- Quick quantity increment/decrement (+ / - buttons).

**Step 2: Run test to verify it fails**
Run: `npx vitest run tests/client/Dashboard.test.tsx`
Expected: FAIL.

**Step 3: Write minimal implementation**
- KPI cards (Expiring Soon count, Low Stock count, Total Items).
- "Expiring Soon" priority alert banner with "Cook with this" button linking to AI Recipes.
- "Running Low" alert list.
- Search and filter controls for all inventory items.

**Step 4: Run test to verify it passes**
Run: `npx vitest run tests/client/Dashboard.test.tsx`
Expected: PASS.

**Step 5: Commit**
```bash
git add src/client/src/components/Dashboard.tsx src/client/src/components/ItemCard.tsx tests/client/Dashboard.test.tsx
git commit -m "feat(client): implement dashboard with expiring and low-stock alerts"
```

---

### Task 9: "What to Cook" AI Recipe Suggestions Page

**Files:**
- Create: `src/client/src/components/RecipeSuggestions.tsx`
- Test: `tests/client/RecipeSuggestions.test.tsx`

**Step 1: Write the failing test**
Test that RecipeSuggestions displays:
- Selected ingredient chips with remove/add buttons.
- "Surprise Me / Pick Random" action.
- Generated recipe cards showing 5 recipes with external link buttons (BBC Good Food etc.).

**Step 2: Run test to verify it fails**
Run: `npx vitest run tests/client/RecipeSuggestions.test.tsx`
Expected: FAIL.

**Step 3: Write minimal implementation**
- Component that displays pantry ingredients with checkboxes.
- Pre-selects 3-4 items (prioritising expiring items).
- Calls `/api/recipes/suggest` on submit.
- Renders 5 recipe cards with titles, descriptions, prep times, ingredients used, and external search links.

**Step 4: Run test to verify it passes**
Run: `npx vitest run tests/client/RecipeSuggestions.test.tsx`
Expected: PASS.

**Step 5: Commit**
```bash
git add src/client/src/components/RecipeSuggestions.tsx tests/client/RecipeSuggestions.test.tsx
git commit -m "feat(client): implement AI multi-ingredient recipe suggestions page"
```

---

### Task 10: Settings, Backup/Restore UI & Docker Deployment

**Files:**
- Create: `src/client/src/components/SettingsView.tsx`
- Create: `src/server/index.ts` (production entry point serving static frontend)
- Create: `Dockerfile`
- Create: `docker-compose.yml`
- Create: `README.md`
- Test: `tests/server/end-to-end.test.ts`

**Step 1: Write the failing test**
Create end-to-end integration test verifying full backup export and restore cycle, threshold updates, and server startup.

**Step 2: Run test to verify it fails**
Run: `npx vitest run tests/server/end-to-end.test.ts`
Expected: FAIL.

**Step 3: Write minimal implementation**
- `SettingsView.tsx`: Input for default low stock threshold, Gemini API key configuration with test button, Download Backup JSON button, and File Upload Restore with merge/replace modal.
- `src/server/index.ts`: Production server serving `dist/client` and listening on `PORT` (default 3000).
- `Dockerfile`: Multi-stage build producing lightweight Alpine Node image.
- `docker-compose.yml`: Mount `./data` for persistent SQLite DB.
- `README.md`: English documentation with Tailscale & Home Lab VM deployment instructions.

**Step 4: Run test to verify it passes**
Run: `npm test && npm run build`
Expected: All tests pass, build succeeds with zero errors.

**Step 5: Commit**
```bash
git add src/client/src/components/SettingsView.tsx src/server/index.ts Dockerfile docker-compose.yml README.md tests/
git commit -m "feat(deploy): implement settings, backup UI, and Docker deployment configuration"
```
