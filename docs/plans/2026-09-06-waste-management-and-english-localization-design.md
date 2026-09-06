# Design Document: Food Waste Tracker Edit/Delete & English UI Localization

**Date:** 2026-09-06  
**Status:** Approved  

---

## 1. Objectives
1. **Food Waste Tracker Edit & Delete:**
   - Allow users to modify or delete previously recorded food waste / consumption entries.
   - Recalculate impact stats (consumed rate, wasted rate, reasons breakdown) dynamically.
2. **Complete English Web App UI:**
   - Standardize all web app views, components, badges, modals, and settings to clear, modern English.
   - Keep storage location database compatibility while displaying English labels (`Pantry`, `Fridge`, `Freezer`, `Cellar`).

---

## 2. Architecture & Data Flow

### A. Backend (`src/server`)
- **Database Functions (`src/server/db/waste.ts`)**:
  - `updateWasteLog(id: number, input: Partial<CreateWasteLogInput>): WasteLog | null`
  - `deleteWasteLog(id: number): boolean`
  - `getWasteLogById(id: number): WasteLog | null`
- **Express Routes (`src/server/routes/waste.ts`)**:
  - `GET /api/waste/:id`: retrieve a single waste log by ID.
  - `PUT /api/waste/:id`: update an existing log (name, quantity, unit, action, reason).
  - `DELETE /api/waste/:id`: delete the log from SQLite.

### B. Frontend (`src/client`)
- **API Client (`src/client/src/api.ts`)**:
  - `updateWasteLog(id, data)`
  - `deleteWasteLog(id)`
- **Components**:
  - `WasteStatsWidget.tsx`: Add edit/delete buttons to each log in "Recent Activity", with inline confirmation for deletion.
  - `EditWasteLogModal.tsx`: Dedicated modal allowing users to edit waste log details (quantity, unit, action, reason).
  - Localization updates across:
    - `WasteStatsWidget.tsx`
    - `WasteLogModal.tsx`
    - `SettingsView.tsx` (Telegram & Alexa configuration cards)
    - `ShoppingListView.tsx`
    - `ItemCard.tsx`
    - `types.ts` (`STANDARD_LOCATIONS` labels to Pantry, Fridge, Freezer, Cellar)

---

## 3. Testing Plan
1. **Backend Tests (`tests/server/waste.test.ts`)**:
   - Test updating a waste log (changing quantity and action).
   - Test deleting a waste log and checking stats recalculation.
   - Test 404 for non-existent waste log.
2. **Frontend Tests (`tests/client/WasteStatsWidget.test.tsx`, `tests/client/SettingsView.test.tsx`, etc.)**:
   - Test rendering of edit and delete actions on waste logs.
   - Test English UI strings.
3. **Full Regression & Build**:
   - `npm test` across entire test suite.
   - `npm run build` production check.
