# Zero-Quantity Low Stock & Quick Grocery Action Implementation Plan

> **For Antigravity:** REQUIRED WORKFLOW: Use `.agent/workflows/execute-plan.md` to execute this plan in single-flow mode.

**Goal:** Replace numeric stock thresholds with zero-quantity status, add `Low` and `Grocery` buttons to each item card, enable 1-click `LOW` filtering in Dashboard, and remove threshold configurations from Settings and ItemForm.

**Architecture:** 
- A product is "Low" if and only if `quantity <= 0`.
- Clicking `Low` on `ItemCard` sets quantity to 0.
- Clicking `Grocery` adds 1 unit of the product to `shopping_list` if not already present, showing user feedback toasts.
- Dashboard KPI card `LOW` counts `quantity <= 0` items and toggles filtered view on click.
- Threshold inputs removed from `SettingsView` and `ItemFormModal`.

**Tech Stack:** React 19, TypeScript, Express, SQLite (better-sqlite3), Tailwind CSS, Lucide icons, Vitest.

---

### Task 1: Server & DB Layer — Zero-Quantity Low Stock & Auto-Generate
**Files:**
- Modify: `src/server/db/items.ts`
- Modify: `src/server/db/shoppingList.ts`
- Test: `tests/server/shoppingList.test.ts`
- Test: `tests/server/db.test.ts`

**Step 1: Write/Update the test**
Verify `getLowStockItems()` returns items with `quantity <= 0` and ignores thresholds.
Verify `addLowStockToShoppingList()` adds items with `quantity <= 0`.

**Step 2: Run tests to verify failure**
Run: `npx vitest run tests/server/shoppingList.test.ts tests/server/db.test.ts`

**Step 3: Implement minimal code**
In `src/server/db/items.ts`:
Change `getLowStockItems` SQL query to: `SELECT * FROM items WHERE quantity <= 0 ORDER BY quantity ASC, name ASC`.
In `src/server/db/shoppingList.ts`:
In `addLowStockToShoppingList`, restockQty defaults to 1 when `quantity <= 0`.

**Step 4: Run tests to verify pass**
Run: `npx vitest run tests/server/shoppingList.test.ts tests/server/db.test.ts`

**Step 5: Commit**
`git commit -m "feat(server): update low stock query and restock to zero-quantity items"`

---

### Task 2: ItemCard Component — Add Low & Grocery Buttons
**Files:**
- Modify: `src/client/src/components/ItemCard.tsx`
- Test: `tests/client/ItemCard.test.tsx`

**Step 1: Write the failing test**
Create/update `tests/client/ItemCard.test.tsx` testing:
- Clicking `Low` button calls `onUpdateQuantity(item.id, -item.quantity)` to set quantity to 0.
- Clicking `Grocery` button calls `onAddToShoppingList(item)`.
- When `item.quantity <= 0`, renders badge "Low" or "Out of stock".

**Step 2: Run test to verify failure**
Run: `npx vitest run tests/client/ItemCard.test.tsx`

**Step 3: Implement minimal code in ItemCard.tsx**
- Add `onAddToShoppingList?: (item: PantryItem) => void` to `ItemCardProps`.
- Add `Low` button: when clicked, calls `onUpdateQuantity(item.id, -item.quantity)`.
- Add `Grocery` button with shopping cart icon: when clicked, calls `onAddToShoppingList(item)`.
- Replace "Low Stock (min: threshold)" badge with "Low" badge when `item.quantity <= 0`.

**Step 4: Run test to verify pass**
Run: `npx vitest run tests/client/ItemCard.test.tsx`

**Step 5: Commit**
`git commit -m "feat(client): add Low and Grocery action buttons to ItemCard"`

---

### Task 3: Dashboard & InventoryView Filtering
**Files:**
- Modify: `src/client/src/components/Dashboard.tsx`
- Modify: `src/client/src/components/InventoryView.tsx`
- Test: `tests/client/Dashboard.test.tsx`
- Test: `tests/client/InventoryView.test.tsx`

**Step 1: Write/Update the test**
In `tests/client/Dashboard.test.tsx`:
- Verify `LOW` KPI card counts items with `quantity <= 0`.
- Clicking `LOW` card filters inventory list to show only items with `quantity <= 0`.
- Clicking `TOTAL ITEMS` card resets filter.

**Step 2: Run test to verify failure**
Run: `npx vitest run tests/client/Dashboard.test.tsx`

**Step 3: Implement minimal code**
- In `Dashboard.tsx`:
  - Add state `statusFilter: 'all' | 'low' | 'expiring'`.
  - Pass `onAddToShoppingList` to `ItemCard`.
  - Update `lowStockItems` to filter `item.quantity <= 0`.
  - Wire KPI card `LOW` to toggle `statusFilter === 'low' ? 'all' : 'low'`.
  - Filter `filteredItems` by `statusFilter`.
- In `InventoryView.tsx`:
  - Pass `onAddToShoppingList` to `ItemCard`.
  - Add status filter option `Low` (`quantity <= 0`).

**Step 4: Run test to verify pass**
Run: `npx vitest run tests/client/Dashboard.test.tsx tests/client/InventoryView.test.tsx`

**Step 5: Commit**
`git commit -m "feat(client): wire Low KPI card filter and pass shopping list handler"`

---

### Task 4: Remove Thresholds from Settings & Item Form
**Files:**
- Modify: `src/client/src/components/SettingsView.tsx`
- Modify: `src/client/src/components/ItemFormModal.tsx`
- Test: `tests/client/SettingsView.test.tsx`
- Test: `tests/client/App.test.tsx`

**Step 1: Update tests**
Remove threshold assertions from `tests/client/SettingsView.test.tsx`.

**Step 2: Implement cleanup**
- In `SettingsView.tsx`: remove "Default Low Stock Threshold" UI input and label.
- In `ItemFormModal.tsx`: remove "Low Stock Threshold" input field and state.

**Step 3: Run tests to verify pass**
Run: `npx vitest run tests/client/SettingsView.test.tsx`

**Step 4: Commit**
`git commit -m "refactor(client): remove numeric stock threshold inputs from Settings and ItemForm"`

---

### Task 5: App-Level Toast & Shopping List Handler
**Files:**
- Modify: `src/client/src/App.tsx`
- Test: `tests/client/App.test.tsx`

**Step 1: Write the test**
In `tests/client/App.test.tsx`: test adding item to shopping list via `handleAddToShoppingList`, verifying no duplicate is added if active item exists and toast notification is displayed.

**Step 2: Run test to verify failure**
Run: `npx vitest run tests/client/App.test.tsx`

**Step 3: Implement minimal code**
In `App.tsx`:
- Add `toastMessage` state with auto-dismiss (3s).
- Implement `handleAddToShoppingList(item: PantryItem)`:
  - Check `shoppingItems.some(s => !s.is_checked && s.name.toLowerCase().trim() === item.name.toLowerCase().trim())`.
  - If exists: show toast `"Item already in shopping list"`.
  - If not: call `createShoppingItem(...)`, reload shopping items, show toast `"Added to shopping list"`.
- Render a toast container in `App.tsx`.
- Pass `handleAddToShoppingList` to `Dashboard` and `InventoryView`.

**Step 4: Run test to verify pass**
Run: `npx vitest run tests/client/App.test.tsx`

**Step 5: Commit**
`git commit -m "feat(client): implement handleAddToShoppingList with duplicate check and toast notification"`

---

### Task 6: Full Verification & Remote Deployment Readiness
**Files:**
- Update: `docs/plans/task.md`

**Step 1: Run full test suite**
Run: `npm test`
Expected: 46+ test files passed, 0 failures.

**Step 2: Run production build**
Run: `npm run build`
Expected: Server and client compile successfully.

**Step 3: Update task.md**
Mark Task 39 as Done.

**Step 4: Push to origin/main**
`git push origin main`
