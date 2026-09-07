# User Roles & Permissions (Admin vs Member) Implementation Plan

> **For Antigravity:** REQUIRED WORKFLOW: Use `.agent/workflows/execute-plan.md` to execute this plan in single-flow mode.

**Goal:** Implement user roles (`admin` vs `member`), allowing `vicio` to manage users and system integrations while restricting `alessia` and family members to pantry operations and personal MFA/threshold settings.

**Architecture:** Add a `role` column (`'admin' | 'member'`) to the SQLite `users` table with auto-migration, create a `requireAdmin` middleware on sensitive backend endpoints (user deletion, API integrations, backup, and full settings), update `deleteUser` in the database, and adapt `SettingsView.tsx` to conditionally render admin management cards only for administrators.

**Tech Stack:** Node.js, Express, TypeScript, SQLite (node:sqlite), React 18, Tailwind CSS, Lucide React, Vitest.

---

### Task 1: Database Migration & Schema for User Roles
**Files:**
- Modify: `src/server/db/users.ts`
- Modify: `src/server/db/index.ts`
- Test: `tests/server/users.test.ts`

**Details:**
1. In `src/server/db/users.ts`, add `role: 'admin' | 'member'` to `UserRow`, `SafeUser`, and `SessionWithUser`.
2. Update `createUser` to accept optional `role?: 'admin' | 'member'` (defaulting to `'member'`).
3. Add `deleteUser(id: number): boolean` to `src/server/db/users.ts`.
4. In `src/server/db/index.ts`, run migration:
   - Add column `role TEXT NOT NULL DEFAULT 'member'` if not present.
   - Update `users SET role = 'admin' WHERE username = 'vicio'`.
   - Update `users SET role = 'member' WHERE username = 'alessia'`.

---

### Task 2: Backend API Protection & User Management
**Files:**
- Modify: `src/server/routes/auth.ts`
- Modify: `src/server/routes/settings.ts`
- Modify: `src/server/routes/backup.ts`
- Test: `tests/server/authRoles.test.ts`

**Details:**
1. In `src/server/routes/auth.ts`:
   - Add `requireAdmin` middleware checking `session.role === 'admin'`.
   - Protect `POST /api/auth/users` with `requireAdmin`.
   - Add `DELETE /api/auth/users/:id` with `requireAdmin` (forbid deleting self and forbid deleting last admin).
2. In `src/server/routes/settings.ts`:
   - In `PUT /api/settings`, if the user is not an admin, only allow updating `default_low_stock_threshold`.
   - Protect `POST /api/settings/regenerate-alexa-key` and `POST /api/settings/test-email` with `requireAdmin`.
3. In `src/server/routes/backup.ts`:
   - Protect export and import with `requireAdmin`.

---

### Task 3: Client Types & API Methods
**Files:**
- Modify: `src/client/src/types.ts`
- Modify: `src/client/src/api.ts`

**Details:**
1. In `src/client/src/types.ts`, add `role: 'admin' | 'member'` to `User`.
2. In `src/client/src/api.ts`, add `deleteUser(id: number): Promise<{ success: boolean }>`.

---

### Task 4: Frontend SettingsView Role-Based Access Control
**Files:**
- Modify: `src/client/src/components/SettingsView.tsx`
- Test: `tests/client/SettingsView.test.tsx`

**Details:**
1. In `SettingsView.tsx`, inspect `user?.role`.
2. If `user?.role === 'admin'`:
   - Show user list with Role badges (`Admin` or `Member`).
   - Add a Delete button for other users (with confirmation dialog).
   - Show Email & SMTP, Application Config (Gemini API key), Telegram Bot, Alexa Voice Assistant, and Backup & Restore.
3. If `user?.role !== 'admin'`:
   - Hide the Family Users management card.
   - Hide Email & SMTP settings card.
   - Hide Gemini API key / full application configuration (only show Low Stock Threshold form).
   - Hide Telegram Bot, Alexa, and Backup & Restore cards.
   - Retain personal MFA card and Logout.

---

### Task 5: Verification & Deployment
**Files:**
- Modify: `docs/plans/task.md`

**Details:**
1. Run all test suites: `npm test`.
2. Run production build: `npm run build`.
3. Commit and push to `origin/main`.
