# Food Waste Tracker Edit/Delete & English Localization Implementation Plan

> **For Antigravity:** REQUIRED WORKFLOW: Use `.agent/workflows/execute-plan.md` to execute this plan in single-flow mode.

**Goal:** Enable editing and deleting logged food waste items with automatic stats updates, and convert the entire web app interface to English.

**Architecture:** Extend SQLite database with `updateWasteLog` and `deleteWasteLog`, add Express routes `PUT /api/waste/:id` and `DELETE /api/waste/:id`, update frontend components with Edit/Delete modals and buttons, and translate all UI elements, options, badges, and helper guides to English.

**Tech Stack:** Express, SQLite (better-sqlite3), React, Tailwind CSS, Lucide icons, Vitest.

---

### Task 1: Backend Waste Log Update & Delete Support

**Files:**
- Modify: `src/server/db/waste.ts`
- Modify: `src/server/routes/waste.ts`
- Modify: `tests/server/waste.test.ts`

**Step 1: Write the failing tests**
In `tests/server/waste.test.ts`, add test cases for:
- Updating a waste log entry (changing quantity, action, reason) via `PUT /api/waste/:id`.
- Deleting a waste log entry via `DELETE /api/waste/:id`.
- Recalculation of waste stats after update and delete.
- 404 for invalid/non-existent IDs.

**Step 2: Run tests to verify failure**
Run: `npm test tests/server/waste.test.ts`

**Step 3: Implement database and route methods**
- In `src/server/db/waste.ts`: Implement `getWasteLogById`, `updateWasteLog`, and `deleteWasteLog`.
- In `src/server/routes/waste.ts`: Implement `GET /:id`, `PUT /:id`, and `DELETE /:id`.

**Step 4: Run tests to verify they pass**
Run: `npm test tests/server/waste.test.ts`

**Step 5: Commit**
`git add src/server/db/waste.ts src/server/routes/waste.ts tests/server/waste.test.ts`
`git commit -m "feat: backend update and delete support for waste logs"`

---

### Task 2: Frontend Edit & Delete Waste Logs in WasteStatsWidget & App

**Files:**
- Modify: `src/client/src/api.ts`
- Create: `src/client/src/components/EditWasteLogModal.tsx`
- Modify: `src/client/src/components/WasteStatsWidget.tsx`
- Modify: `src/client/src/App.tsx`
- Modify: `tests/client/WasteStatsWidget.test.tsx`

**Step 1: Write the failing tests**
Update `tests/client/WasteStatsWidget.test.tsx` to verify that recent waste logs render Edit and Delete buttons, and fire callbacks on click.

**Step 2: Run test to verify failure**
Run: `npm test tests/client/WasteStatsWidget.test.tsx`

**Step 3: Implement components and API**
- In `src/client/src/api.ts`: Add `updateWasteLog` and `deleteWasteLog`.
- Create `src/client/src/components/EditWasteLogModal.tsx`.
- In `src/client/src/components/WasteStatsWidget.tsx`: Add edit/delete buttons per log item.
- In `src/client/src/App.tsx`: Wire up edit/delete handlers and reload stats.

**Step 4: Run tests to verify they pass**
Run: `npm test tests/client/WasteStatsWidget.test.tsx`

**Step 5: Commit**
`git add src/client/src/api.ts src/client/src/components/EditWasteLogModal.tsx src/client/src/components/WasteStatsWidget.tsx src/client/src/App.tsx tests/client/WasteStatsWidget.test.tsx`
`git commit -m "feat: frontend edit and delete waste logs with interactive modal"`

---

### Task 3: English Localization of Waste Tracker & Modals

**Files:**
- Modify: `src/client/src/components/WasteStatsWidget.tsx`
- Modify: `src/client/src/components/WasteLogModal.tsx`
- Modify: `src/client/src/components/ItemCard.tsx`
- Modify: `tests/client/WasteLogModal.test.tsx`
- Modify: `tests/client/WasteStatsWidget.test.tsx`

**Step 1: Update texts in Waste components**
- Translate all headers, metric labels, reasons, and tooltips in `WasteStatsWidget.tsx`, `WasteLogModal.tsx`, and `ItemCard.tsx` to English.
- Update tests to match English strings.

**Step 2: Run tests to verify they pass**
Run: `npm test tests/client/WasteLogModal.test.tsx tests/client/WasteStatsWidget.test.tsx`

**Step 3: Commit**
`git add src/client/src/components/WasteStatsWidget.tsx src/client/src/components/WasteLogModal.tsx src/client/src/components/ItemCard.tsx tests/client/WasteLogModal.test.tsx tests/client/WasteStatsWidget.test.tsx`
`git commit -m "feat: english localization for food waste tracker and log modal"`

---

### Task 4: English Localization of SettingsView, ShoppingListView & Storage Locations

**Files:**
- Modify: `src/client/src/types.ts`
- Modify: `src/client/src/components/SettingsView.tsx`
- Modify: `src/client/src/components/ShoppingListView.tsx`
- Modify: `tests/client/SettingsView.test.tsx`

**Step 1: Update labels in SettingsView, ShoppingListView, and types.ts**
- Translate Telegram alert settings, cheatsheet, Alexa setup card and guides to English.
- Update location labels in `STANDARD_LOCATIONS` (`Pantry`, `Fridge`, `Freezer`, `Cellar`).
- Translate shopping list Italian subtitles / labels.

**Step 2: Run tests to verify they pass**
Run: `npm test tests/client/SettingsView.test.tsx`

**Step 3: Commit**
`git add src/client/src/types.ts src/client/src/components/SettingsView.tsx src/client/src/components/ShoppingListView.tsx tests/client/SettingsView.test.tsx`
`git commit -m "feat: full english localization for settings and shopping views"`

---

### Task 5: Full Verification, Production Build & Push

**Step 1: Run full test suite**
Run: `npm test`

**Step 2: Run production build**
Run: `npm run build`

**Step 3: Update `docs/plans/task.md`**
Mark Task 19 as Done.

**Step 4: Commit and push**
`git push origin main`
