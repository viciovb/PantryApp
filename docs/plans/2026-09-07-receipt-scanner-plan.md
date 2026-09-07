# Multi-Item Receipt Scanner Implementation Plan

> **For Antigravity:** REQUIRED WORKFLOW: Use `.agent/workflows/execute-plan.md` to execute this plan in single-flow mode.

**Goal:** Implement a complete, multi-item supermarket receipt scanner that uses Google Gemini Vision to extract all items from a photographed or uploaded receipt, allows user review and inline editing, and inserts all selected items in batch into the pantry.

**Architecture:** A dedicated backend service (`receiptScanner.ts`) queries Gemini with a multi-item receipt prompt and auto-infers categories and storage zones. A batch endpoint (`POST /api/items/batch`) performs an atomic SQLite transaction. The frontend provides `ReceiptScannerModal.tsx` with live camera capture, file upload, and an interactive review table.

**Tech Stack:** Express, Node.js (`node:sqlite`), `@google/generative-ai`, React 18, Tailwind CSS, Lucide icons, Vitest.

---

### Task 1: Batch Item Insert in Database Layer

**Files:**
- Modify: `src/server/db/items.ts`
- Test: `tests/server/itemsBatch.test.ts`

**Step 1: Write the failing test**
Create `tests/server/itemsBatch.test.ts`:
```typescript
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { getDatabase, closeDatabase } from '../../src/server/db/index.js';
import { createItemsBatch, getItems } from '../../src/server/db/items.js';

describe('createItemsBatch', () => {
  beforeEach(() => {
    getDatabase(':memory:');
  });

  afterEach(() => {
    closeDatabase();
  });

  it('inserts multiple items atomically in a single transaction', () => {
    const itemsToInsert = [
      { name: 'Latte Intero', quantity: 2, unit: 'l', category: 'Dairy & Eggs', location: 'Frigo' },
      { name: 'Pasta Barilla', quantity: 1, unit: 'pcs', category: 'Pantry Staples', location: 'Dispensa' },
      { name: 'Gelato alla Crema', quantity: 1, unit: 'packs', category: 'Frozen', location: 'Freezer' }
    ];

    const inserted = createItemsBatch(itemsToInsert);

    expect(inserted).toHaveLength(3);
    expect(inserted[0].name).toBe('Latte Intero');
    expect(inserted[0].location).toBe('Frigo');
    expect(inserted[1].name).toBe('Pasta Barilla');
    expect(inserted[2].name).toBe('Gelato alla Crema');

    const all = getItems();
    expect(all).toHaveLength(3);
  });

  it('returns empty array when given empty input', () => {
    const inserted = createItemsBatch([]);
    expect(inserted).toEqual([]);
  });
});
```

**Step 2: Run test to verify it fails**
Run: `npm test tests/server/itemsBatch.test.ts`
Expected: FAIL with `createItemsBatch is not a function`.

**Step 3: Write minimal implementation**
In `src/server/db/items.ts`, export `createItemsBatch`:
```typescript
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
```

**Step 4: Run test to verify it passes**
Run: `npm test tests/server/itemsBatch.test.ts`
Expected: PASS.

**Step 5: Commit**
```bash
git add src/server/db/items.ts tests/server/itemsBatch.test.ts
git commit -m "feat: add createItemsBatch atomic database insertion"
```

---

### Task 2: Receipt Scanning AI Service (`receiptScanner.ts`)

**Files:**
- Create: `src/server/services/receiptScanner.ts`
- Test: `tests/server/receiptScanner.test.ts`

**Step 1: Write the failing test**
Create `tests/server/receiptScanner.test.ts` with mocks for `@google/generative-ai` testing parsing of supermarket receipts, category inference, and missing API key rejection.

**Step 2: Run test to verify it fails**
Run: `npm test tests/server/receiptScanner.test.ts`
Expected: FAIL with module not found.

**Step 3: Write minimal implementation**
Implement `src/server/services/receiptScanner.ts` with:
- `scanReceiptImage(imageBase64: string, mimeType?: string): Promise<ExtractedReceiptResult>`
- Specialized prompt for Italian/European supermarket receipts.
- JSON response extraction and sanitation of names, quantities, categories, and locations.

**Step 4: Run test to verify it passes**
Run: `npm test tests/server/receiptScanner.test.ts`
Expected: PASS.

**Step 5: Commit**
```bash
git add src/server/services/receiptScanner.ts tests/server/receiptScanner.test.ts
git commit -m "feat: implement receiptScanner service with Gemini Vision"
```

---

### Task 3: REST API Endpoints (`scan-receipt` & `items/batch`)

**Files:**
- Modify: `src/server/routes/products.ts`
- Modify: `src/server/routes/items.ts`
- Test: `tests/server/receiptRoutes.test.ts`

**Step 1: Write the failing test**
Create `tests/server/receiptRoutes.test.ts` verifying:
- `POST /api/products/scan-receipt` returns parsed items.
- `POST /api/items/batch` creates multiple items and returns them.

**Step 2: Run test to verify it fails**
Run: `npm test tests/server/receiptRoutes.test.ts`
Expected: FAIL with 404 on new routes.

**Step 3: Write minimal implementation**
- In `src/server/routes/products.ts`, register `POST /scan-receipt`.
- In `src/server/routes/items.ts`, register `POST /batch`.

**Step 4: Run test to verify it passes**
Run: `npm test tests/server/receiptRoutes.test.ts`
Expected: PASS.

**Step 5: Commit**
```bash
git add src/server/routes/products.ts src/server/routes/items.ts tests/server/receiptRoutes.test.ts
git commit -m "feat: add scan-receipt and items/batch API routes"
```

---

### Task 4: Client Types and API Client Methods

**Files:**
- Modify: `src/client/src/types.ts`
- Modify: `src/client/src/api.ts`

**Step 1: Add types in `src/client/src/types.ts`**
Add:
```typescript
export interface ExtractedReceiptItem {
  id: string; // temporary client UUID
  name: string;
  quantity: number;
  unit: string;
  category: string;
  location: string;
  selected: boolean;
}

export interface ReceiptScanResult {
  storeName?: string | null;
  receiptDate?: string | null;
  items: Array<{
    name: string;
    quantity: number;
    unit: string;
    category: string;
    location: string;
  }>;
}
```

**Step 2: Add API methods in `src/client/src/api.ts`**
- `scanReceiptImage(imageBase64: string, mimeType?: string): Promise<ReceiptScanResult>`
- `createItemsBatch(items: CreateItemInput[]): Promise<PantryItem[]>`

**Step 3: Verify existing tests build cleanly**
Run: `npm run build:server`
Expected: PASS.

**Step 4: Commit**
```bash
git add src/client/src/types.ts src/client/src/api.ts
git commit -m "feat: add receipt scanner client types and API methods"
```

---

### Task 5: Frontend `ReceiptScannerModal.tsx` Component

**Files:**
- Create: `src/client/src/components/ReceiptScannerModal.tsx`
- Test: `tests/client/ReceiptScannerModal.test.tsx`

**Step 1: Write the failing test**
Create `tests/client/ReceiptScannerModal.test.tsx` testing:
- Renders capture options (Camera & File upload).
- Shows loading state during scan.
- Renders review table with checkboxes, editable names/quantities, and submit button.
- Submits selected items via `onSaveBatch`.

**Step 2: Run test to verify it fails**
Run: `npm test tests/client/ReceiptScannerModal.test.tsx`
Expected: FAIL with module not found.

**Step 3: Write minimal implementation**
Create `src/client/src/components/ReceiptScannerModal.tsx`:
- File input (`<input type="file" accept="image/*" />`).
- Camera viewfinder with capture button.
- Loading state spinner.
- Review view with "Select All", row checkboxes, input fields for name/quantity, location dropdown, and "Add to Pantry" button.

**Step 4: Run test to verify it passes**
Run: `npm test tests/client/ReceiptScannerModal.test.tsx`
Expected: PASS.

**Step 5: Commit**
```bash
git add src/client/src/components/ReceiptScannerModal.tsx tests/client/ReceiptScannerModal.test.tsx
git commit -m "feat: implement ReceiptScannerModal component with review list"
```

---

### Task 6: Wire up Entry Points and End-to-End Flow

**Files:**
- Modify: `src/client/src/components/ItemFormModal.tsx` (add button to open Receipt Scanner)
- Modify: `src/client/src/components/Dashboard.tsx` (add quick button "Scan Receipt")
- Modify: `src/client/src/components/InventoryView.tsx` (add quick button "Scan Receipt")
- Modify: `src/client/src/App.tsx` (manage `isReceiptModalOpen` state and batch save)
- Test: `tests/client/App.test.tsx`

**Step 1: Update App.tsx and views**
- Add `isReceiptModalOpen` state in `App.tsx`.
- Connect `handleSaveReceiptItems` calling `createItemsBatch`.
- In `ItemFormModal.tsx`, add `🧾 Scan Supermarket Receipt` button which triggers `onOpenReceiptScanner`.
- In `Dashboard.tsx` and `InventoryView.tsx`, add `🧾 Scan Receipt` action button.

**Step 2: Run full test suite**
Run: `npm test`
Expected: All 39+ test suites PASS.

**Step 3: Build production assets**
Run: `npm run build`
Expected: Clean build without errors.

**Step 4: Commit**
```bash
git add src/client/ tests/
git commit -m "feat: wire up receipt scanner in App, ItemFormModal, Dashboard and Inventory"
```
