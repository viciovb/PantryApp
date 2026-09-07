# Multi-Item Receipt Scanner Design

## 1. Overview
Pantry Hub currently supports single-product AI recognition via camera photo, but lacks a dedicated supermarket receipt scanner capable of parsing multiple items from receipts and adding them to inventory in batch. When users photograph a receipt using the existing single-item camera feature, the model either errors or returns empty/mangled data because the backend schema and prompt only accommodate a single item.

This feature adds an end-to-end **Multi-Item Receipt Scanner** that extracts all grocery items from an uploaded or captured supermarket receipt, presents an interactive preview & review modal with checkboxes and inline editing, and performs an atomic batch insert into the pantry database.

---

## 2. Architecture & Data Flow

```
[User Camera / File Upload]
           │ (Base64 Image)
           ▼
[Client: ReceiptScannerModal]
           │
           │ POST /api/products/scan-receipt
           ▼
[Server: routes/products.ts -> services/receiptScanner.ts]
           │
           │ Prompt with Receipt Parsing instructions + Image
           ▼
[Google Gemini AI Vision API]
           │
           │ JSON: { items: [...], storeName, receiptDate }
           ▼
[Server returns parsed items]
           │
           ▼
[Client: ReceiptReviewModal]
 (User toggles items, adjusts quantities, locations)
           │
           │ POST /api/items/batch
           ▼
[Server: routes/items.ts -> db/items.ts]
 (Atomic SQLite Transaction: BEGIN ... INSERT ... COMMIT)
           │
           ▼
[Client state updated & Pantry refreshed]
```

---

## 3. Backend Implementation Details

### 3.1 Receipt Parsing Service (`src/server/services/receiptScanner.ts`)
- **Model Selection**: Uses `generateContentWithFallback` with `GEMINI_CANDIDATE_MODELS`.
- **System Prompt**:
  - Specialized in supermarket receipts (Italian, UK, EU formats).
  - Explicitly filters out non-food metadata: totals, tax/VAT, card authorization, discounts/subtotals, loyalty points.
  - Cleans cashier shorthand (e.g., `LATTE PS 1L` -> `Latte Parzialmente Scremato`, `FARINA 00 1KG` -> `Farina 00`).
  - Auto-infers category and storage location (`Frigo`, `Dispensa`, `Freezer`, `Cantina`).
  - Strict JSON output format:
    ```json
    {
      "store": "string | null",
      "date": "YYYY-MM-DD | null",
      "items": [
        {
          "name": "string",
          "quantity": 1,
          "unit": "pcs",
          "category": "string",
          "location": "Frigo | Dispensa | Freezer | Cantina"
        }
      ]
    }
    ```

### 3.2 Receipt Scan Route (`POST /api/products/scan-receipt`)
- Authenticated via `requireAuth`.
- Validates base64 payload.
- Verifies `gemini_api_key` configuration (returns user-friendly 400 error with setup guidance if missing).
- Returns extracted items array and metadata.

### 3.3 Batch Items Route (`POST /api/items/batch`)
- Authenticated via `requireAuth`.
- Accepts `{ items: CreateItemInput[] }`.
- Executes inside an atomic SQLite transaction in `src/server/db/items.ts` (`createItemsBatch`).
- Returns `{ success: true, count: number, items: PantryItem[] }`.

---

## 4. Frontend Implementation Details

### 4.1 New Component: `ReceiptScannerModal.tsx`
- **Capture Step**:
  - Live camera viewfinder (vertical orientation optimized for receipts).
  - File / gallery picker input (`<input type="file" accept="image/*" />`) allowing high-res camera captures on mobile without browser permission issues.
- **Analysis Step**:
  - Visual spinner with friendly message: *"Gemini AI is scanning your receipt items..."*.
- **Review & Edit Step**:
  - Interactive table/list of all detected items:
    - Master "Select All / Deselect All" toggle.
    - Checkbox per row.
    - Editable product name.
    - Quantity stepper / input & unit picker.
    - Quick location badge selector (`Frigo`, `Dispensa`, `Freezer`, `Cantina`).
    - Auto-detected category pill.
  - Action button: *"Add X Items to Pantry"* (disabled if 0 selected).

### 4.2 Entry Points
- Dedicated button in `Dashboard.tsx` and `InventoryView.tsx`: `🧾 Scan Receipt`.
- In `ItemFormModal.tsx`: add `🧾 Scan Supermarket Receipt (Multi-item)` alongside the single-item barcode and camera buttons.

---

## 5. Error Handling & Edge Cases
- **Missing Gemini Key**: Shows clear banner guiding the user to Settings with one click.
- **Blurry or Unrecognized Image**: Alerts the user that no items could be read, offering to retry or take another photo.
- **Empty Selection**: Confirmation button disabled until at least one item is checked.
- **Network / Timeout**: Graceful timeout handling (15s abort signal) with retry capability.

---

## 6. Testing Plan
- **Unit Tests**:
  - Receipt parsing prompt & fallback responses.
  - Database batch insert transaction and rollback on error.
- **Integration Tests**:
  - `POST /api/products/scan-receipt` mock and validation.
  - `POST /api/items/batch` route verification.
- **Client Tests**:
  - `ReceiptScannerModal` rendering, file selection, review list editing, and batch submission.
