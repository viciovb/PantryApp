# App Simplification Implementation Plan

> **For Antigravity:** REQUIRED WORKFLOW: Use `.agent/workflows/execute-plan.md` to execute this plan in single-flow mode.

**Goal:** Simplify Pantry Hub by removing food waste tracking, unifying all item categories to 'Pantry', removing the store/brand label on item cards, reducing card actions to just 'Low' and 'Delete', and adding a confirmation popup on deletion to optionally add the product to the grocery list.

**Architecture:** Create a new `DeleteConfirmModal` component and wire it in `App.tsx` on item deletion. Streamline `ItemCard` to show only item name, status, and two action buttons (`Low` and `Delete`). Strip category filter chips and `WasteStatsWidget` from `Dashboard` and `InventoryView`. Normalize category assignment across item creation to `'Pantry'`.

**Tech Stack:** React 18, TypeScript, Tailwind CSS, Lucide icons, Vitest, Testing Library.

---

### Task 1: Create `DeleteConfirmModal` Component & Tests

**Files:**
- Create: `src/client/src/components/DeleteConfirmModal.tsx`
- Create: `tests/client/DeleteConfirmModal.test.tsx`

**Step 1: Write the failing test**
Create `tests/client/DeleteConfirmModal.test.tsx` testing that:
1. When `isOpen` is true, it renders the product name and question.
2. Clicking "Add to Grocery List & Delete" calls `onConfirmWithShoppingList`.
3. Clicking "Delete Only" calls `onConfirmDeleteOnly`.
4. Clicking "Cancel" calls `onClose`.

**Step 2: Run test to verify it fails**
Run: `npm test tests/client/DeleteConfirmModal.test.tsx`

**Step 3: Implement minimal code**
Create `src/client/src/components/DeleteConfirmModal.tsx` modal dialog supporting the props and button actions.

**Step 4: Run test to verify it passes**
Run: `npm test tests/client/DeleteConfirmModal.test.tsx`

**Step 5: Commit**
`git add src/client/src/components/DeleteConfirmModal.tsx tests/client/DeleteConfirmModal.test.tsx`
`git commit -m "feat(client): create DeleteConfirmModal component"`

---

### Task 2: Simplify `ItemCard` (Clean Name, Only Low & Delete Buttons, Card Click to Edit)

**Files:**
- Modify: `src/client/src/components/ItemCard.tsx`
- Test: `tests/client/ItemCardSimplification.test.tsx`

**Step 1: Write the failing test**
Create `tests/client/ItemCardSimplification.test.tsx` verifying:
1. Brand label (`item.brand`) is NOT rendered.
2. Category label (`item.category`) is NOT rendered.
3. Quantity `+` / `-` buttons, `Grocery`, `CookWithThis`, `LogWaste`, and `Edit` buttons are NOT rendered.
4. Only `Low` button and `Delete` (trash icon) button are rendered.
5. Clicking the item title or card invokes `onEdit(item)`.

**Step 2: Run test to verify it fails**
Run: `npm test tests/client/ItemCardSimplification.test.tsx`

**Step 3: Implement minimal code**
Update `src/client/src/components/ItemCard.tsx` according to the simplified design.

**Step 4: Run test to verify it passes**
Run: `npm test tests/client/ItemCardSimplification.test.tsx`

**Step 5: Commit**
`git add src/client/src/components/ItemCard.tsx tests/client/ItemCardSimplification.test.tsx`
`git commit -m "feat(client): simplify ItemCard with clean name and Low/Delete buttons"`

---

### Task 3: Wire `DeleteConfirmModal` & Remove Food Waste from `App.tsx`

**Files:**
- Modify: `src/client/src/App.tsx`

**Step 1: Write/Update test for deletion and waste removal**
Ensure `App` deletion flow opens `DeleteConfirmModal`.

**Step 2: Run test to verify need**
Run: `npm test tests/client/App.test.tsx`

**Step 3: Implement minimal code**
1. In `src/client/src/App.tsx`, remove `wasteStats`, `isWasteModalOpen`, `editingWasteLog`, and related waste handlers.
2. Add `deleteModalItem: PantryItem | null` and `isDeleteModalOpen: boolean`.
3. In `handleDeleteItem(id)`, find the item and open `DeleteConfirmModal`.
4. Implement `handleConfirmDeleteWithShoppingList`:
   - Call `addToShoppingList({ name: item.name, category: 'Pantry', quantity: 1, unit: item.unit || 'pz', location: item.location || 'Dispensa' })`.
   - Call `deleteItem(item.id)`.
   - Update state and toast.
5. Implement `handleConfirmDeleteOnly`:
   - Call `deleteItem(item.id)`.
   - Update state and toast.
6. Render `<DeleteConfirmModal />`.

**Step 4: Run tests to verify they pass**
Run: `npm test tests/client/App.test.tsx`

**Step 5: Commit**
`git add src/client/src/App.tsx`
`git commit -m "feat(client): wire DeleteConfirmModal and remove waste flow from App"`

---

### Task 4: Remove Category Filters & Waste Widget from `Dashboard` and `InventoryView`

**Files:**
- Modify: `src/client/src/components/Dashboard.tsx`
- Modify: `src/client/src/components/InventoryView.tsx`
- Modify: `src/client/src/components/ItemFormModal.tsx`

**Step 1: Update component tests if needed**
Run: `npm test tests/client/Dashboard.test.tsx`

**Step 2: Implement minimal code**
1. In `Dashboard.tsx`:
   - Remove `WasteStatsWidget` import and rendering.
   - Remove category filter buttons/chips.
   - Default category matching to match all items or 'Pantry'.
2. In `InventoryView.tsx`:
   - Remove category chips, group-by category, and category statistics.
   - Remove category filter dropdown.
3. In `ItemFormModal.tsx`:
   - Set category default and value to `'Pantry'`.

**Step 3: Run tests to verify all client tests pass**
Run: `npm test tests/client/`

**Step 4: Commit**
`git add src/client/src/components/Dashboard.tsx src/client/src/components/InventoryView.tsx src/client/src/components/ItemFormModal.tsx`
`git commit -m "feat(client): remove category filters, waste widget, and default category to Pantry"`

---

### Task 5: Full Regression Testing, Production Build & Task Tracking

**Files:**
- Modify: `docs/plans/task.md`

**Step 1: Run full test suite**
Run: `npm test`
Expected: All tests pass.

**Step 2: Run production build**
Run: `npm run build`
Expected: TypeScript check and Vite build succeed with exit code 0.

**Step 3: Update `docs/plans/task.md`**
Add Task 41: "App Simplification: Remove Food Waste, Unify Categories, Clean ItemCard & Delete Confirmation Modal" marked as Done.

**Step 4: Commit**
`git add docs/plans/task.md`
`git commit -m "chore: complete Task 41 plan and update task tracking"`
