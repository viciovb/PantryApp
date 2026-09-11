# Mobile Bottom Navigation & Action Hub Implementation Plan

> **For Antigravity:** REQUIRED WORKFLOW: Use `.agent/workflows/execute-plan.md` to execute this plan in single-flow mode.

**Goal:** Relocate the primary `+ Add Item` action button to a prominent center floating button in the mobile bottom navigation bar, streamline the mobile top bar with settings/theme/logout, and ensure optimal one-handed ergonomic reachability.

**Architecture:**
1. Update `Navbar.tsx`:
   - Hide the top `+ Add Item` button on mobile (`hidden md:inline-flex`), keeping it visible on desktop.
   - Add a mobile `Settings` icon button in the top bar right group (`md:hidden`) alongside theme toggle and logout.
   - Restructure the mobile bottom bar with 5 items: `Dashboard`, `Pantry`, the elevated center `+ Add Item` button (`onOpenAddModal`), `Shopping`, and `Cook`.
2. Update `App.tsx`:
   - Ensure the `<main>` container has `pb-24 md:pb-6` so all scrollable content stays comfortably above the bottom navigation bar.
3. Update and add unit tests:
   - Verify `Navbar.test.tsx` / `App.test.tsx` properly render the bottom Add button and trigger `onOpenAddModal`.

**Tech Stack:** React 19, TypeScript, Tailwind CSS, Lucide React, Vitest, React Testing Library.

---

### Task 1: Update Navbar Component Layout
**Files:**
- Modify: `src/client/src/components/Navbar.tsx:145-245`
- Test: `tests/client/Navbar.test.tsx` (or `tests/client/App.test.tsx`)

**Details:**
1. Top bar:
   - Change `Add Item` button classes to `hidden md:inline-flex ...`.
   - In the right-hand action group, add a mobile settings button (`md:hidden p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 ...`) that calls `onSelectTab('settings')`.
2. Bottom bar:
   - Center item: elevated floating action button (`-mt-5 w-12 h-12 rounded-full bg-gradient-to-tr from-emerald-600 to-teal-500 text-white flex items-center justify-center shadow-lg shadow-emerald-500/30 border-4 border-white dark:border-slate-900 active:scale-95 transition-transform`).
   - Clicking it calls `onOpenAddModal()`.
   - Flanking tabs: `Dashboard`, `Pantry`, `[Add]`, `Shopping`, `Cook`.

---

### Task 2: Adjust Main Viewport Bottom Spacing
**Files:**
- Modify: `src/client/src/App.tsx:420`

**Details:**
1. In `src/client/src/App.tsx`, set `<main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 md:pb-6">`.

---

### Task 3: Unit Tests & Verification
**Files:**
- Test: `tests/client/Navbar.test.tsx`
- Run: `npm test`
- Run: `npm run build`

**Details:**
1. Add test asserting mobile bottom bar contains Add button and calls `onOpenAddModal`.
2. Assert clicking settings in mobile top bar calls `onSelectTab('settings')`.
3. Verify all test suites pass and build compiles cleanly.
