# Quantity Toggle Prominence & Smart Duplicate Detection Implementation Plan

> **For Antigravity:** REQUIRED WORKFLOW: Use `.agent/workflows/execute-plan.md` to execute this plan in single-flow mode.

**Goal:** Make the product quantity tracking toggle immediately accessible at the top of settings, warn users of duplicate products when quantities are disabled, and automatically increment existing product quantities when quantities are enabled.

**Architecture:** 
1. Relocate quantity toggle into a top-level "Pantry & Inventory Preferences" section in `SettingsView.tsx` right below page title.
2. In `ItemFormModal.tsx` and `ReceiptScannerModal.tsx`, detect duplicate products by barcode or normalized name and display an amber warning when `trackQuantities = false`.
3. In `App.tsx` (`handleSaveItem` and `handleSaveReceiptItems`), when `trackQuantities = true`, merge additions into existing matching items by incrementing quantity instead of creating duplicate records.

**Tech Stack:** React 18, TypeScript, Tailwind CSS, Lucide icons, Vitest, React Testing Library.

---

### Task 1: Relocate Quantity Toggle in SettingsView

**Files:**
- Modify: `src/client/src/components/SettingsView.tsx:710-740, 1305-1323`
- Test: `tests/client/SettingsViewQuantityToggle.test.tsx`

**Step 1: Write the failing test**
Create `tests/client/SettingsViewQuantityToggle.test.tsx` asserting that "Pantry & Inventory Preferences" appears near the top and allows toggling `trackQuantities`.

**Step 2: Run test to verify it fails**
Run: `npm run test tests/client/SettingsViewQuantityToggle.test.tsx`
Expected: FAIL if section or elements not found.

**Step 3: Update `SettingsView.tsx`**
- Add "Pantry & Inventory Preferences" section above "Account & Security".
- Include modern card with toggle switch for "Track Product Quantities".
- Remove duplicate toggle from the bottom "Application Configuration" section.

**Step 4: Run test to verify it passes**
Run: `npm run test tests/client/SettingsViewQuantityToggle.test.tsx`
Expected: PASS

**Step 5: Commit**
```bash
git add src/client/src/components/SettingsView.tsx tests/client/SettingsViewQuantityToggle.test.tsx
git commit -m "feat(settings): move quantity tracking toggle to top-level preferences section"
```

---

### Task 2: Duplicate Product Warning in ItemFormModal & ReceiptScannerModal

**Files:**
- Modify: `src/client/src/components/ItemFormModal.tsx`
- Modify: `src/client/src/components/ReceiptScannerModal.tsx`
- Modify: `src/client/src/App.tsx` (pass `items` as `existingItems` to modals)
- Test: `tests/client/ItemFormModalDuplicateWarning.test.tsx`

**Step 1: Write the failing test**
Create `tests/client/ItemFormModalDuplicateWarning.test.tsx` testing that when `trackQuantities = false` and typing a duplicate product name, an amber warning banner appears under the name field.

**Step 2: Run test to verify it fails**
Run: `npm run test tests/client/ItemFormModalDuplicateWarning.test.tsx`

**Step 3: Implement duplicate warning in `ItemFormModal.tsx` and badge in `ReceiptScannerModal.tsx`**
- Implement `findDuplicateItem(name, barcode, existingItems, currentItemId)`.
- Render warning banner when duplicate found and `!trackQuantities`.
- In `ReceiptScannerModal`, show `Already in pantry` badge for matching items.

**Step 4: Run test to verify it passes**
Run: `npm run test tests/client/ItemFormModalDuplicateWarning.test.tsx`
Expected: PASS

**Step 5: Commit**
```bash
git add src/client/src/components/ItemFormModal.tsx src/client/src/components/ReceiptScannerModal.tsx src/client/src/App.tsx tests/client/ItemFormModalDuplicateWarning.test.tsx
git commit -m "feat(items): add duplicate product warning banner when quantities are disabled"
```

---

### Task 3: Automatic Quantity Increment for Duplicates in App.tsx

**Files:**
- Modify: `src/client/src/App.tsx:200-226`
- Test: `tests/client/AppDuplicateQuantityIncrement.test.tsx`

**Step 1: Write the failing test**
Create `tests/client/AppDuplicateQuantityIncrement.test.tsx` verifying that adding an existing product when `trackQuantities = true` increments the existing item's quantity without adding a new duplicate row.

**Step 2: Run test to verify it fails**
Run: `npm run test tests/client/AppDuplicateQuantityIncrement.test.tsx`

**Step 3: Implement quantity increment logic in `App.tsx`**
- In `handleSaveItem`: if `!editingItem && trackQuantities`, find matching item in `items`. If found, call `updateItem` with `newQty = Math.max(0, existing.quantity) + addedQty` and show toast.
- In `handleSaveReceiptItems`: if `trackQuantities`, merge quantities for matching items and call `updateItem` for existing and `createItemsBatch` for new items.

**Step 4: Run test to verify it passes**
Run: `npm run test tests/client/AppDuplicateQuantityIncrement.test.tsx`
Expected: PASS

**Step 5: Commit**
```bash
git add src/client/src/App.tsx tests/client/AppDuplicateQuantityIncrement.test.tsx
git commit -m "feat(items): automatically increment existing product quantity on duplicate add"
```

---

### Task 4: Full Suite Verification & Completion

**Step 1: Run full test suite**
Run: `npm run test`
Expected: 100% tests passing across all test files.

**Step 2: Run production build**
Run: `npm run build`
Expected: Clean build without errors.

**Step 3: Update `docs/plans/task.md`**
Mark Task 46 as Done.

**Step 4: Commit**
```bash
git add docs/plans/task.md
git commit -m "docs: complete Task 46 quantity toggle prominence and smart duplicate detection"
```
