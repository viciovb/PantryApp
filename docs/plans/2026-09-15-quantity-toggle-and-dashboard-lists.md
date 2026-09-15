# Quantity Toggle Setting, Low Stock Counter Fix & Interactive Dashboard Lists Implementation Plan

> **For Antigravity:** REQUIRED WORKFLOW: Use `.agent/workflows/execute-plan.md` to execute this plan in single-flow mode.

**Goal:** Enable users to toggle product quantities on/off in Settings, fix the Low stock item count remaining at 0 by preventing unintentional deletion when marking items as Low, and make the Expiring Soon and Low Dashboard KPI cards interactive so clicking them immediately reveals the list of items with their Grocery shopping list button.

**Architecture:**
1. **Backend Settings**: Extend `ALLOWED_SETTINGS_KEYS` and GET `/api/settings` to persist and return `track_quantities` ('true' | 'false').
2. **Settings UI**: Add a switch in `SettingsView.tsx` under Application Configuration to toggle `track_quantities`.
3. **ItemCard & ItemFormModal**: Conditionally render quantity/unit controls based on `trackQuantities`. When disabled, products are displayed without quantities or units, and the "Low" action operates as a 2-state toggle between "In Stock" and "Low".
4. **App Quantity & Low Logic**: Replace the deletion-inducing `Low` button handler with `handleToggleLow`, which updates `quantity: 0` (or `quantity: 1` on restore) directly without triggering the waste modal or deleting the item.
5. **Dashboard Interactive Lists**: When clicking the "Expiring Soon" or "Low" KPI cards, render a dedicated panel right below the KPI cards displaying the filtered items, each equipped with its "Grocery" action button to add directly to the shopping list.

**Tech Stack:** React 18, TypeScript, Tailwind CSS, Express, Better-SQLite3, Vitest, Testing Library.

---

### Task 1: Backend Settings Support for `track_quantities`

**Files:**
- Modify: `src/server/routes/settings.ts:8-28, 54-65`
- Test: `tests/server/settingsTrackQuantities.test.ts`

**Step 1: Write the failing test**
Create `tests/server/settingsTrackQuantities.test.ts`:
```ts
import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { app } from '../../src/server/index.js';
import { getDatabase } from '../../src/server/db/index.js';

describe('Settings track_quantities endpoint', () => {
  beforeEach(() => {
    const db = getDatabase();
    db.prepare("DELETE FROM settings WHERE key = 'track_quantities'").run();
  });

  it('allows saving and retrieving track_quantities setting', async () => {
    // Save setting
    const updateRes = await request(app)
      .post('/api/settings')
      .send({ track_quantities: 'false' });
    expect(updateRes.status).toBe(200);

    // Retrieve setting
    const getRes = await request(app).get('/api/settings');
    expect(getRes.status).toBe(200);
    expect(getRes.body.track_quantities).toBe('false');
  });
});
```

**Step 2: Run test to verify it fails**
Run: `npx vitest run tests/server/settingsTrackQuantities.test.ts`
Expected: FAIL because `track_quantities` is not in `ALLOWED_SETTINGS_KEYS`.

**Step 3: Write minimal implementation**
In `src/server/routes/settings.ts`:
- Add `'track_quantities'` to `ALLOWED_SETTINGS_KEYS`.
- In non-admin GET response, include `track_quantities: all.track_quantities || 'true'`.

**Step 4: Run test to verify it passes**
Run: `npx vitest run tests/server/settingsTrackQuantities.test.ts`
Expected: PASS.

**Step 5: Commit**
```bash
git add src/server/routes/settings.ts tests/server/settingsTrackQuantities.test.ts
git commit -m "feat: add track_quantities setting to backend"
```

---

### Task 2: Settings UI for `track_quantities`

**Files:**
- Modify: `src/client/src/types.ts`
- Modify: `src/client/src/components/SettingsView.tsx`
- Test: `tests/client/SettingsViewQuantities.test.tsx`

**Step 1: Write the failing test**
Create `tests/client/SettingsViewQuantities.test.tsx` verifying that a switch for "Track Product Quantities" exists and triggers `onSaveSettings` with `track_quantities: 'false'` when toggled off.

**Step 2: Run test to verify it fails**
Run: `npx vitest run tests/client/SettingsViewQuantities.test.tsx`
Expected: FAIL.

**Step 3: Write minimal implementation**
- Update `AppSettings` interface in `types.ts` with `track_quantities?: string`.
- In `SettingsView.tsx`, add state `const [trackQuantities, setTrackQuantities] = useState(settings.track_quantities !== 'false');`
- Render the switch in Application Configuration section.
- Include `track_quantities: trackQuantities ? 'true' : 'false'` in `handleSave`.

**Step 4: Run test to verify it passes**
Run: `npx vitest run tests/client/SettingsViewQuantities.test.tsx`
Expected: PASS.

**Step 5: Commit**
```bash
git add src/client/src/types.ts src/client/src/components/SettingsView.tsx tests/client/SettingsViewQuantities.test.tsx
git commit -m "feat: add track product quantities toggle in settings"
```

---

### Task 3: Quantity Toggle Support in `ItemCard` & `ItemFormModal`

**Files:**
- Modify: `src/client/src/components/ItemCard.tsx`
- Modify: `src/client/src/components/ItemFormModal.tsx`
- Test: `tests/client/ItemCardQuantities.test.tsx`
- Test: `tests/client/ItemFormModalQuantities.test.tsx`

**Step 1: Write the failing tests**
- In `ItemCardQuantities.test.tsx`: test that when `trackQuantities={false}`, `+` and `-` buttons and `item.unit` are hidden; test that a toggle button for Low / In Stock is rendered.
- In `ItemFormModalQuantities.test.tsx`: test that when `trackQuantities={false}`, quantity and unit inputs are hidden, and item is saved with default quantity 1 and unit 'pcs'.

**Step 2: Run tests to verify they fail**
Run: `npx vitest run tests/client/ItemCardQuantities.test.tsx tests/client/ItemFormModalQuantities.test.tsx`
Expected: FAIL.

**Step 3: Write minimal implementation**
- Add `trackQuantities?: boolean` and `onToggleLow?: (item: PantryItem) => void` props to `ItemCard.tsx`.
- Conditionally render quantity badge/controls in `ItemCard.tsx`.
- Add `trackQuantities?: boolean` prop to `ItemFormModal.tsx`.
- Conditionally render quantity/unit inputs in `ItemFormModal.tsx`.

**Step 4: Run tests to verify they pass**
Run: `npx vitest run tests/client/ItemCardQuantities.test.tsx tests/client/ItemFormModalQuantities.test.tsx`
Expected: PASS.

**Step 5: Commit**
```bash
git add src/client/src/components/ItemCard.tsx src/client/src/components/ItemFormModal.tsx tests/client/ItemCardQuantities.test.tsx tests/client/ItemFormModalQuantities.test.tsx
git commit -m "feat: conditionally support untracked quantities in ItemCard and ItemFormModal"
```

---

### Task 4: Fix Low Stock Counter & Zero Quantity Logic in `App.tsx`

**Files:**
- Modify: `src/client/src/App.tsx`
- Test: `tests/client/AppLowStockToggle.test.tsx`

**Step 1: Write the failing test**
Create `tests/client/AppLowStockToggle.test.tsx` testing that calling `onToggleLow` updates the item quantity to 0 without opening the waste deletion modal, keeps the item in state, and reflects on the Low counter.

**Step 2: Run test to verify it fails**
Run: `npx vitest run tests/client/AppLowStockToggle.test.tsx`
Expected: FAIL.

**Step 3: Write minimal implementation**
In `src/client/src/App.tsx`:
- Implement `handleToggleLow(item: PantryItem)`:
  - If `item.quantity > 0`: `await updateItem(item.id, { quantity: 0 })`.
  - If `item.quantity <= 0`: `await updateItem(item.id, { quantity: 1 })`.
  - Update `items` state.
- Pass `onToggleLow={handleToggleLow}` and `trackQuantities={settings.track_quantities !== 'false'}` to `Dashboard` and other item views.

**Step 4: Run test to verify it passes**
Run: `npx vitest run tests/client/AppLowStockToggle.test.tsx`
Expected: PASS.

**Step 5: Commit**
```bash
git add src/client/src/App.tsx tests/client/AppLowStockToggle.test.tsx
git commit -m "fix: update item quantity directly on toggle low to prevent unintended item deletion"
```

---

### Task 5: Interactive Expiring Soon & Low Stock Lists in Dashboard

**Files:**
- Modify: `src/client/src/components/Dashboard.tsx`
- Test: `tests/client/DashboardInteractiveKpi.test.tsx`

**Step 1: Write the failing test**
Create `tests/client/DashboardInteractiveKpi.test.tsx`:
- Render `Dashboard` with items (including expiring items and low stock items).
- Click on "Expiring Soon" KPI card: verify that the Expiring Soon panel opens and shows the item cards with their "Grocery" button.
- Click on "Low" KPI card: verify that the Low Stock panel opens and shows the low items with their "Grocery" button.
- Click again or click "Total Items": verify that the dedicated panel closes.

**Step 2: Run test to verify it fails**
Run: `npx vitest run tests/client/DashboardInteractiveKpi.test.tsx`
Expected: FAIL.

**Step 3: Write minimal implementation**
In `src/client/src/components/Dashboard.tsx`:
- Track `activeKpiSection: 'all' | 'expiring' | 'low'`.
- When clicking Expiring Soon KPI card: toggle `activeKpiSection = 'expiring'`.
- When clicking Low KPI card: toggle `activeKpiSection = 'low'`.
- Directly below the KPI cards, render the active section with a clear title, item count, close button, and grid of `ItemCard`s (all having the `Grocery` button).
- Pass `onToggleLow` and `trackQuantities` down to all `ItemCard` components.

**Step 4: Run test to verify it passes**
Run: `npx vitest run tests/client/DashboardInteractiveKpi.test.tsx`
Expected: PASS.

**Step 5: Commit**
```bash
git add src/client/src/components/Dashboard.tsx tests/client/DashboardInteractiveKpi.test.tsx
git commit -m "feat: add interactive list panels for Expiring Soon and Low stock in Dashboard"
```

---

### Task 6: Full Verification & Remote Deployment Readiness

**Files:**
- Modify: `docs/plans/task.md`

**Step 1: Run complete verification suite**
Run: `npm test`
Expected: 100% PASS across all test files.

**Step 2: Run production build**
Run: `npm run build`
Expected: Build succeeds with code 0.

**Step 3: Update `docs/plans/task.md`**
Mark Task 40 as Done with summary notes.

**Step 4: Commit and push**
```bash
git add docs/plans/task.md
git commit -m "chore: complete Task 40 quantity toggle and interactive dashboard lists"
git push origin main
```
