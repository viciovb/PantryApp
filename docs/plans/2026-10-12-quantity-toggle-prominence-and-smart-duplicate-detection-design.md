# Design Document: Quantity Toggle Prominence & Smart Duplicate Detection

**Date:** 2026-10-12  
**Status:** Approved  
**Project:** PantryApp (Pantry Hub)

---

## 1. Context & Motivation

In PantryApp, the user had difficulty finding the toggle to enable or disable product quantities in settings, as it was nested deep within the 1900-line `SettingsView.tsx` under technical security, SMTP, and server configurations.

Additionally, product additions (whether via manual form, barcode scanner, or receipt scans) did not have smart duplicate detection:
1. When product quantities are **disabled** (`track_quantities = false`), adding an existing product could silently produce duplicate items in the checklist without warning.
2. When product quantities are **enabled** (`track_quantities = true`), adding an existing product created redundant duplicate item cards instead of incrementing the existing product's quantity.

---

## 2. Goals & Non-Goals

### Goals
- **Prominent Settings Toggle:** Relocate the "Track Product Quantities" control into a dedicated, top-level section: **"Pantry & Inventory Preferences"** right at the top of `SettingsView.tsx` immediately after the page header, before technical security settings.
- **Duplicate Warning when Quantities Disabled:** In `ItemFormModal.tsx`, display an inline visual warning banner (`⚠️ "[Item Name]" is already in your pantry`) when an item with matching barcode or normalized name exists in the pantry. Still allow the user to save if they wish.
- **Smart Quantity Increment when Quantities Enabled:** In single item addition (`handleSaveItem`) and receipt batch imports (`handleSaveReceiptItems`), match new items against existing pantry items by barcode or normalized name. Instead of creating duplicate rows, increment the existing item's quantity (`newQty = Math.max(0, existing.quantity) + addedQty`) and show a clear feedback toast.
- **Receipt Scanner Visual Badge:** In `ReceiptScannerModal.tsx`, highlight scanned items that already exist in the pantry with a badge (`Already in pantry`).

### Non-Goals
- Do not block saving if quantities are disabled (user explicitly prefers a visual warning while still having the freedom to save).
- Do not alter existing database schema; utilize existing `items` and `settings` tables.

---

## 3. Architecture & Component Changes

### 3.1 Settings View (`src/client/src/components/SettingsView.tsx`)
- Introduce a top-level section right below the page title:
  - Header: **"Pantry & Inventory Preferences"** with `Sliders` icon.
  - Card containing the toggle for **"Track Product Quantities"**.
  - Dynamic explanatory text explaining the behavior when enabled vs disabled.
  - Automatically syncs and persists via existing `handleSave` / `PUT /api/settings`.
  - Remove the duplicate toggle from the bottom "Application Configuration" section.

### 3.2 Add Item Form Modal (`src/client/src/components/ItemFormModal.tsx`)
- Accept `existingItems?: PantryItem[]` via props.
- Helper `findDuplicateItem(name, barcode, existingItems, currentItemId)`:
  - Matches if `barcode && i.barcode === barcode`, or
  - Matches if `i.name.trim().toLowerCase() === name.trim().toLowerCase()`.
  - Excludes the item currently being edited (`currentItemId`).
- When `!trackQuantities` and a duplicate is found:
  - Render an inline amber banner directly below the name field:
    `⚠️ "[Name]" is already in your pantry`
  - The submit button remains enabled so the user can choose to proceed.

### 3.3 Receipt Scanner Modal (`src/client/src/components/ReceiptScannerModal.tsx`)
- Accept `existingItems?: PantryItem[]` via props.
- In the extracted item list review table, display a subtle amber chip `Already in pantry` if the item matches an existing item in the pantry.

### 3.4 App Integration & Quantity Increment (`src/client/src/App.tsx`)
- In `handleSaveItem(data)`:
  - If `!editingItem && trackQuantities`:
    - Check if a duplicate exists in `items`:
      `const existing = findDuplicateItem(data.name, data.barcode, items);`
    - If found:
      - Calculate `newQty = Math.max(0, existing.quantity) + (typeof data.quantity === 'number' ? data.quantity : parseFloat(data.quantity) || 1);`
      - Call `updateItem(existing.id, { ...data, quantity: newQty });`
      - Update local state and show toast: `"${existing.name}" quantity updated to ${newQty}`.
      - Return without creating a duplicate record.
    - If not found (or if `!trackQuantities`):
      - Call `createItem(data)` as normal.
- In `handleSaveReceiptItems(batchItems)`:
  - If `trackQuantities`:
    - For each item in `batchItems`:
      - If matching existing item in `items`:
        - Update existing item quantity by adding receipt quantity.
      - If new item:
        - Add to create batch.
    - Show summary toast: `Added X new items, updated quantities for Y existing items`.

---

## 4. Testing & Verification Plan

1. **SettingsView Tests:**
   - Verify "Pantry & Inventory Preferences" appears at the top.
   - Verify toggle interaction updates settings.
2. **ItemFormModal Tests:**
   - Verify duplicate warning banner displays when `trackQuantities = false` and duplicate name is entered.
   - Verify warning does NOT appear when editing the item itself.
3. **App Integration Tests:**
   - Verify adding duplicate item with `trackQuantities = true` increments existing item quantity and does not create duplicate.
   - Verify batch receipt items increment existing items appropriately.
4. **Full Test Suite & Build:**
   - Run `npm run test` (all Vitest suites pass).
   - Run `npm run build` (clean build).
