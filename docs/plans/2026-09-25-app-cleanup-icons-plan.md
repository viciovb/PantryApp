# App Cleanup, Large Action Icons & English Localization Plan

> **For Antigravity:** REQUIRED WORKFLOW: Use `.agent/workflows/execute-plan.md` to execute this plan in single-flow mode.

**Goal:** Remove storage location from product editing/dashboard, translate all delete confirmation and toast messages to English, and redesign ItemCard with large Low and Delete icons next to each product.

**Architecture:** Refactor `DeleteConfirmModal` and `App` toasts to English; redesign `ItemCard` to a two-column flex layout with product details on the left and large action icons on the right; remove storage location UI controls from `ItemFormModal` and storage location pills from `Dashboard`.

**Tech Stack:** React 19, TypeScript, Tailwind CSS, Lucide React, Vitest.

---

### Task 1: English Localization for Delete Confirmation & Toasts

**Files:**
- Modify: `src/client/src/components/DeleteConfirmModal.tsx`
- Modify: `src/client/src/App.tsx`
- Test: `tests/client/DeleteConfirmModal.test.tsx`
- Test: `tests/client/AppDeleteConfirmation.test.tsx`

**Step 1: Update DeleteConfirmModal with English text**
- Modal Title: "Delete Item"
- Subtitle: "You are about to remove this item from your pantry."
- Prompt: "Do you want to add {itemName} to your shopping list before deleting it?"
- Primary Action: "Add to Shopping List & Delete"
- Secondary Action: "Delete Only"
- Cancel Action: "Cancel"
- Close button aria-label: "Close"

**Step 2: Update App.tsx toast notifications to English**
- Update toast on Add to Shopping List & Delete to `${deleteModalItem.name} added to shopping list and removed from pantry`
- Update toast on Delete Only to `${deleteModalItem.name} removed from pantry`

**Step 3: Update and run tests**
- Update assertions in `tests/client/DeleteConfirmModal.test.tsx` and `tests/client/AppDeleteConfirmation.test.tsx`
- Run `npx vitest run tests/client/DeleteConfirmModal.test.tsx tests/client/AppDeleteConfirmation.test.tsx`

---

### Task 2: ItemCard Redesign with Large Action Icons Beside Product

**Files:**
- Modify: `src/client/src/components/ItemCard.tsx`
- Test: `tests/client/ItemCardSimplification.test.tsx`
- Test: `tests/client/DashboardInteractiveKpi.test.tsx`

**Step 1: Implement ItemCard horizontal layout with large icons**
- Left side: thumbnail (or fallback icon), product title, notes, and expiry/low status badges. Entire left section is clickable for edit (`onEdit`).
- Right side: flex column or row with two large touch-friendly icon buttons:
  - **Low Button**: `w-11 h-11` button with `w-6 h-6` `AlertTriangle` icon (amber fill/border when active low, subtle border/neutral when in stock).
  - **Delete Button**: `w-11 h-11` button with `w-6 h-6` `Trash2` icon (neutral with rose hover).
- Maintain accessibility: `aria-label="Low"` and `aria-label="Delete"`.

**Step 2: Update and run tests**
- Run `npx vitest run tests/client/ItemCardSimplification.test.tsx tests/client/DashboardInteractiveKpi.test.tsx`

---

### Task 3: Remove Storage Location from ItemFormModal and Dashboard

**Files:**
- Modify: `src/client/src/components/ItemFormModal.tsx`
- Modify: `src/client/src/components/Dashboard.tsx`
- Test: `tests/client/ItemFormModal.test.tsx`
- Test: `tests/client/Dashboard.test.tsx`

**Step 1: Remove Storage Location controls from ItemFormModal**
- Remove visible Storage Location buttons (`Frigo`, `Freezer`, `Dispensa`, `Cantina`).
- Set internal state to default to `'Pantry'`.

**Step 2: Remove Storage Location filter bar from Dashboard**
- Remove Storage Location pill buttons (`All Zones`, `Frigo`, `Freezer`, etc.) from `Dashboard.tsx`.
- Keep the clean search bar and action buttons (`Add Item`, `Scan Receipt`).

**Step 3: Update and run tests**
- Run `npx vitest run tests/client/ItemFormModal.test.tsx tests/client/Dashboard.test.tsx`

---

### Task 4: Full Verification and Build Check

**Step 1: Run production build**
- `npm run build`

**Step 2: Run full test suite**
- `npx vitest run`

**Step 3: Update task tracker and commit**
- Update `docs/plans/task.md`
- Git commit all changes
