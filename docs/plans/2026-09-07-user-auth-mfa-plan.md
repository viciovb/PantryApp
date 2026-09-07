# User Authentication & MFA (2FA) Implementation Plan

> **For Antigravity:** REQUIRED WORKFLOW: Use `.agent/workflows/execute-plan.md` to execute this plan in single-flow mode.

**Goal:** Secure Pantry Hub with multi-user login (user & spouse), TOTP-based 2FA (MFA) with QR code setup, 30-day persistent sessions, and route protection, while keeping the Alexa voice webhook operational through Tailscale Funnel.

**Architecture:** Embedded SQLite `users` and `sessions` tables, `node:crypto` scrypt password hashing, native RFC 6238 TOTP implementation with `qrcode` package, Express `requireAuth` middleware protecting human API endpoints, and a friendly onboarding/login UX in React with dark/light theme support.

**Tech Stack:** Node.js `node:crypto`, SQLite (`node:sqlite`), Express 4, React 18, Tailwind CSS, Lucide icons, `qrcode`, Vitest.

---

### Task 1: Database Schema & Users/Sessions Repository
**Files:**
- Modify: `src/server/db/schema.ts`
- Create: `src/server/db/users.ts`
- Test: `tests/server/authDb.test.ts`

**Step 1:** Write unit test for user creation, password hash check, session creation, expiration, and lookup.
**Step 2:** Run test to verify it fails.
**Step 3:** Implement `users` and `sessions` tables in `src/server/db/schema.ts` and CRUD operations in `src/server/db/users.ts`.
**Step 4:** Run test to verify it passes.
**Step 5:** Commit Task 1.

---

### Task 2: Cryptography & RFC 6238 TOTP Service
**Files:**
- Create: `src/server/services/crypto.ts`
- Test: `tests/server/crypto.test.ts`

**Step 1:** Write unit tests for scrypt hashing/verification and RFC 6238 TOTP code generation, verification with time drift, and QR code data URL generation.
**Step 2:** Run test to verify it fails.
**Step 3:** Implement scrypt hashing and RFC 6238 HMAC-SHA1 TOTP generation/verification with `qrcode`.
**Step 4:** Run test to verify it passes.
**Step 5:** Commit Task 2.

---

### Task 3: Auth Middleware & Express Routes
**Files:**
- Create: `src/server/middleware/auth.ts`
- Create: `src/server/routes/auth.ts`
- Modify: `src/server/index.ts`
- Test: `tests/server/authRoutes.test.ts`

**Step 1:** Write integration tests for `/api/auth/status`, `/api/auth/setup-initial`, `/api/auth/login`, `/api/auth/verify-mfa`, `/api/auth/logout`, and route protection on `/api/items`.
**Step 2:** Run test to verify it fails.
**Step 3:** Implement `requireAuth` middleware and `authRouter`, protect application routes in `index.ts` while leaving `/api/alexa` (authenticated via `x-api-key`) and `/api/health` accessible.
**Step 4:** Run test to verify it passes.
**Step 5:** Commit Task 3.

---

### Task 4: Frontend API Client & Auth State Management
**Files:**
- Modify: `src/client/src/types.ts`
- Modify: `src/client/src/api.ts`
- Create: `src/client/src/context/AuthContext.tsx`
- Test: `tests/client/AuthContext.test.tsx`

**Step 1:** Add user & auth types in `types.ts`, API methods in `api.ts`, and write test for `AuthContext`.
**Step 2:** Run test to verify it fails.
**Step 3:** Implement `AuthContext` with automatic 30-day token persistence in `localStorage` and `fetchWithAuth`.
**Step 4:** Run test to verify it passes.
**Step 5:** Commit Task 4.

---

### Task 5: Frontend Login, Onboarding Wizard & MFA Settings UI
**Files:**
- Create: `src/client/src/components/AuthView.tsx`
- Modify: `src/client/src/components/Navbar.tsx`
- Modify: `src/client/src/components/SettingsView.tsx`
- Modify: `src/client/src/App.tsx`
- Test: `tests/client/AuthView.test.tsx`

**Step 1:** Write component tests for `AuthView` (initial setup mode vs standard login vs MFA prompt).
**Step 2:** Implement `AuthView` with emerald gradient, initial wizard for 2 users, and TOTP prompt.
**Step 3:** Update `Navbar.tsx` with user badge and Logout button.
**Step 4:** Update `SettingsView.tsx` with Security & MFA management (QR code viewer, verify test code, toggle 2FA, manage spouse account).
**Step 5:** Connect `AuthView` inside `App.tsx`.
**Step 6:** Run test to verify it passes.
**Step 7:** Commit Task 5.

---

### Task 6: Full Verification, Documentation & GitHub Push
**Step 1:** Run all 30+ Vitest test suites.
**Step 2:** Run `npm run build` to verify clean server & client production build.
**Step 3:** Update `docs/plans/task.md` (add Task 21: Done).
**Step 4:** `git push origin main`.
