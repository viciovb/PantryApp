# Email Password Reset & Full English Authentication UI Implementation Plan

> **For Antigravity:** REQUIRED WORKFLOW: Use `.agent/workflows/execute-plan.md` to execute this plan in single-flow mode.

**Goal:** Implement one-time token email password reset via SMTP (`nodemailer`), associate emails for `vicio` and `alessia`, and fully localize the authentication UI and error boundaries to English.

**Architecture:** Extend SQLite database with `email` on `users` and a `password_reset_tokens` table. Implement an SMTP `emailService` via `nodemailer` with hybrid settings (DB + env fallback). Add forgot/verify/reset API endpoints in Express with TOTP MFA validation if enabled. Update React `AuthView` to full English with `'forgot'` and `'reset'` states, intercepting `?reset_token=` from the magic link.

**Tech Stack:** Node.js, Express, SQLite (`node:sqlite`), TypeScript, React 18, Vite, Tailwind CSS, `nodemailer`, `vitest`.

---

### Task 1: Database Schema & Migration for Email and Reset Tokens

**Files:**
- Modify: `src/server/db/schema.ts`
- Modify: `src/server/db/index.ts`
- Modify: `src/server/db/users.ts`
- Test: `tests/server/authDb.test.ts`

**Step 1: Write the failing test**
In `tests/server/authDb.test.ts`, add tests for:
- Creating user with email and querying by email `getUserByEmail(email)`.
- Migration seeding `viciovb@gmail.com` for `vicio` and `alecip88@gmail.com` for `alessia`.
- Creating, retrieving, and marking used a password reset token.

**Step 2: Run test to verify it fails**
Run: `npm test tests/server/authDb.test.ts`
Expected: FAIL with missing functions / columns.

**Step 3: Implement database migration and functions**
- In `src/server/db/schema.ts`, add `email TEXT UNIQUE COLLATE NOCASE` to `users` and create `password_reset_tokens` table with indexes.
- In `src/server/db/index.ts`, add auto-migration:
  - `ALTER TABLE users ADD COLUMN email TEXT` if not present.
  - Create table `password_reset_tokens` if not present.
  - Seed/update `vicio` with `email = 'viciovb@gmail.com'` and `alessia` (or previous `moglie`) with `email = 'alecip88@gmail.com'`.
- In `src/server/db/users.ts`, add `getUserByEmail(email: string)`, `createResetToken(...)`, `getResetToken(token: string)`, and `markResetTokenUsed(token: string)`.

**Step 4: Run test to verify it passes**
Run: `npm test tests/server/authDb.test.ts`
Expected: PASS.

**Step 5: Commit**
```bash
git add src/server/db/ tests/server/authDb.test.ts
git commit -m "feat(db): add email to users, password_reset_tokens table and auto-migration"
```

---

### Task 2: Nodemailer Integration & Email Service

**Files:**
- Modify: `package.json`
- Create: `src/server/services/emailService.ts`
- Modify: `src/server/routes/settings.ts`
- Test: `tests/server/emailService.test.ts`

**Step 1: Write the failing test**
In `tests/server/emailService.test.ts`, test:
- `sendPasswordResetEmail({ to, username, resetUrl })` renders HTML with link and calls nodemailer sendMail.
- `sendTestEmail({ to })` succeeds with valid transport.
- Handles missing SMTP gracefully with descriptive error.

**Step 2: Run test to verify it fails**
Run: `npm test tests/server/emailService.test.ts`
Expected: FAIL (module not found).

**Step 3: Implement emailService and dependencies**
- Install `nodemailer` and `@types/nodemailer` in `dependencies`.
- Create `src/server/services/emailService.ts` with:
  - `getSmtpConfig()` reading from `settings` table or env variables (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `SMTP_SECURE`).
  - `sendPasswordResetEmail(...)` sending responsive HTML email in English with reset button.
  - `sendTestEmail(...)` for settings verification.
- Add `POST /api/settings/test-email` in `src/server/routes/settings.ts`.

**Step 4: Run test to verify it passes**
Run: `npm test tests/server/emailService.test.ts`
Expected: PASS.

**Step 5: Commit**
```bash
git add package.json package-lock.json src/server/services/emailService.ts src/server/routes/settings.ts tests/server/emailService.test.ts
git commit -m "feat(email): add nodemailer emailService with SMTP configuration"
```

---

### Task 3: Password Reset API Endpoints

**Files:**
- Modify: `src/server/routes/auth.ts`
- Test: `tests/server/authRoutes.test.ts`

**Step 1: Write the failing test**
In `tests/server/authRoutes.test.ts`, test:
- `POST /api/auth/forgot-password` with valid email sends email and returns 200.
- `POST /api/auth/forgot-password` with unknown email returns 200 (no user leakage).
- `GET /api/auth/verify-reset-token` validates active token vs expired/used token.
- `POST /api/auth/reset-password` updates password, marks token used, and enforces MFA code if user has MFA enabled.

**Step 2: Run test to verify it fails**
Run: `npm test tests/server/authRoutes.test.ts`
Expected: FAIL with 404 for endpoints.

**Step 3: Implement auth routes**
In `src/server/routes/auth.ts`:
- Add `POST /forgot-password`.
- Add `GET /verify-reset-token`.
- Add `POST /reset-password`.

**Step 4: Run test to verify it passes**
Run: `npm test tests/server/authRoutes.test.ts`
Expected: PASS.

**Step 5: Commit**
```bash
git add src/server/routes/auth.ts tests/server/authRoutes.test.ts
git commit -m "feat(auth): implement forgot-password, verify-reset-token, and reset-password routes"
```

---

### Task 4: Full English Localization of Auth & Error UI

**Files:**
- Modify: `src/client/src/components/AuthView.tsx`
- Modify: `src/client/src/components/ErrorBoundary.tsx`
- Modify: `src/client/src/components/SettingsView.tsx`
- Test: `tests/client/AuthView.test.tsx`

**Step 1: Write the failing test**
Update `tests/client/AuthView.test.tsx` to assert English text:
- "Sign In to Pantry Hub"
- "Username or Email"
- "Password"
- "Initial Setup — Create Your Accounts"
- "Primary Account (vicio)" and "Secondary Account (alessia)"

**Step 2: Run test to verify it fails**
Run: `npm test tests/client/AuthView.test.tsx`
Expected: FAIL with Italian text found instead of English.

**Step 3: Translate AuthView, ErrorBoundary, and Settings to English**
- Replace all Italian strings in `AuthView.tsx` with English.
- Update setup wizard defaults to `vicio` (`viciovb@gmail.com`) and `alessia` (`alecip88@gmail.com`).
- Replace all Italian strings in `ErrorBoundary.tsx` with English.
- Ensure MFA and security labels in `SettingsView.tsx` are 100% English.

**Step 4: Run test to verify it passes**
Run: `npm test tests/client/AuthView.test.tsx`
Expected: PASS.

**Step 5: Commit**
```bash
git add src/client/src/components/AuthView.tsx src/client/src/components/ErrorBoundary.tsx src/client/src/components/SettingsView.tsx tests/client/AuthView.test.tsx
git commit -m "fix(client): localize AuthView, ErrorBoundary, and Settings to 100% English"
```

---

### Task 5: Frontend Forgot Password & Reset Password Flow

**Files:**
- Modify: `src/client/src/api.ts`
- Modify: `src/client/src/components/AuthView.tsx`
- Modify: `src/client/src/App.tsx`
- Test: `tests/client/AuthView.test.tsx`

**Step 1: Write the failing test**
In `tests/client/AuthView.test.tsx`, add tests for:
- Clicking "Forgot password?" renders the email input form in English.
- Submitting email calls `requestPasswordReset(email)` and displays success notice.
- When rendered with a reset token, verifies token and allows resetting password.

**Step 2: Run test to verify it fails**
Run: `npm test tests/client/AuthView.test.tsx`
Expected: FAIL.

**Step 3: Implement frontend flow**
- In `src/client/src/api.ts`, add `requestPasswordReset(email)`, `verifyResetToken(token)`, and `submitPasswordReset(data)`.
- In `src/client/src/components/AuthView.tsx`, add `'forgot'` and `'reset'` modes with clean transitions, English error handling, and optional MFA code field.
- In `src/client/src/App.tsx`, read `reset_token` from `window.location.search` and pass to `AuthView`.

**Step 4: Run test to verify it passes**
Run: `npm test tests/client/AuthView.test.tsx`
Expected: PASS.

**Step 5: Commit**
```bash
git add src/client/src/api.ts src/client/src/components/AuthView.tsx src/client/src/App.tsx tests/client/AuthView.test.tsx
git commit -m "feat(client): add forgot password and reset password UI flow"
```

---

### Task 6: Full Verification & Remote Deployment Readiness

**Files:**
- Modify: `docs/plans/task.md`

**Step 1: Run complete test suite**
Run: `npm test`
Expected: All 35+ test files pass.

**Step 2: Run production build**
Run: `npm run build`
Expected: TypeScript and Vite production bundle build cleanly with exit code 0.

**Step 3: Update documentation and commit**
```bash
git add docs/plans/task.md
git commit -m "docs: update task.md with email password reset and english auth completion"
git push origin main
```
