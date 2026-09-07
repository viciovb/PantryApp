# Comprehensive Security Hardening & Remediation Implementation Plan

> **For Antigravity:** REQUIRED WORKFLOW: Use `.agent/workflows/execute-plan.md` to execute this plan in single-flow mode.

**Goal:** Eliminate all security vulnerabilities and architectural gaps across authentication, session management, token hashing, CORS, rate limiting, settings protection, Alexa auth, email sanitization, and container runtime.

**Architecture:** 
1. Protect authentication & sessions by hashing tokens with SHA-256 before SQLite storage, transmitting sessions via `httpOnly` `SameSite=Lax` cookies with header fallback, and eliminating the zero-user global bypass.
2. Secure API surface by enforcing constant-time key comparisons for Alexa (`crypto.timingSafeEqual`), strict CORS origin validation (mitigating CWE-942), spoof-proof rate limiting using trusted IP resolution, masking secrets on `GET /api/settings`, and an allow-list on `PUT /api/settings`.
3. Clean technical debt by removing hardcoded personal emails/rules from migrations, escaping usernames in emails, running Docker as a non-root user (`USER node`), and adding `.dockerignore`.

**Tech Stack:** Node.js 22, Express, TypeScript, SQLite (`node:sqlite`), `node:crypto`, Vitest, Supertest, Docker.

---

### Task 1: Timing-Safe Alexa Key Comparison & Rate Limiting IP Spoof Fix
**Files:**
- Modify: `src/server/routes/alexa.ts:8-32`
- Modify: `src/server/middleware/rateLimit.ts:15-35`
- Modify: `src/server/app.ts:16-25`
- Test: `tests/server/alexa.test.ts`
- Test: `tests/server/rateLimit.test.ts`

**Details:**
1. In `src/server/routes/alexa.ts`, compare `providedKey` and `expectedKey` using `crypto.timingSafeEqual` with matching buffer lengths.
2. In `src/server/middleware/rateLimit.ts`, remove blind `req.headers['x-forwarded-for']` extraction. Use `req.ip || req.socket.remoteAddress || 'unknown'`.
3. In `src/server/app.ts`, configure `app.set('trust proxy', ...)` controlled by `process.env.TRUST_PROXY` (supports boolean or hop count/CIDR).

---

### Task 2: CORS CWE-942 Remediation
**Files:**
- Modify: `src/server/app.ts:18-35`
- Test: `tests/server/securityHeaders.test.ts`

**Details:**
1. If `ALLOWED_ORIGINS` is not defined, do NOT return wildcard reflection with `credentials: true`. Reject arbitrary cross-origins or disallow credentials when reflecting arbitrary origins.
2. If `ALLOWED_ORIGINS` is configured, strictly match `origin` against the allowed origins before sending `credentials: true`.

---

### Task 3: Token Hashing in Database (Sessions & Reset Tokens)
**Files:**
- Modify: `src/server/db/users.ts:120-215`
- Test: `tests/server/authDb.test.ts`
- Test: `tests/server/authRoutes.test.ts`

**Details:**
1. In `src/server/db/users.ts`, introduce `hashToken(token: string): string` using SHA-256 (`crypto.createHash('sha256').update(token).digest('hex')`).
2. Store `hashToken(token)` in `sessions (token, ...)` and `password_reset_tokens (token, ...)`.
3. Lookup and delete by `hashToken(token)`.
4. Ensure unhashed token is returned to caller for bearer/cookie transmission.

---

### Task 4: HttpOnly Session Cookies with Header Fallback
**Files:**
- Modify: `src/server/routes/auth.ts:140-260`
- Modify: `src/server/middleware/auth.ts:18-40`
- Test: `tests/server/authRoutes.test.ts`

**Details:**
1. In `src/server/routes/auth.ts`, set `res.cookie('session_token', token, { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 30 * 24 * 3600 * 1000 })` on `/login`, `/verify-mfa`, and `/setup-initial`.
2. On `/logout`, call `res.clearCookie('session_token', { httpOnly: true, sameSite: 'lax', path: '/' })`.
3. Retain JSON `token` in responses for backward compatibility with mobile apps and existing test suites.

---

### Task 5: Password Length Validation & Rate Limiting on Setup
**Files:**
- Modify: `src/server/routes/auth.ts:100-145, 450-490`
- Test: `tests/server/authRoutes.test.ts`
- Test: `tests/server/authRoles.test.ts`

**Details:**
1. On `POST /api/auth/setup-initial`, enforce `password.length >= 8` on both `primaryUser` and optional `secondaryUser`.
2. On `POST /api/auth/setup-initial`, apply `authRateLimiter`.
3. On `POST /api/auth/users` (admin user creation), enforce `password.length >= 8`.

---

### Task 6: Eliminate Zero-Users Global Auth Bypass & Fix `isAdmin` Trap
**Files:**
- Modify: `src/server/middleware/auth.ts:51-80`
- Modify: `src/server/routes/settings.ts:8-60`
- Create test helper: `tests/server/testAuthHelper.ts`
- Modify affected test suites: `tests/server/api.test.ts`, `tests/server/shoppingList.test.ts`, `tests/server/recipes.test.ts`, `tests/server/waste.test.ts`, `tests/server/telegram.test.ts`, `tests/server/locations.test.ts`, `tests/server/imageRecognizer.test.ts`, `tests/server/alexaSettings.test.ts`

**Details:**
1. In `src/server/middleware/auth.ts`, remove `if (getUserCount() === 0) return next();`. All protected routes strictly require a valid session.
2. In `src/server/routes/settings.ts`, replace `const isAdmin = req.user?.role === 'admin' || !req.user;` with strict `const isAdmin = req.user?.role === 'admin';`.
3. Provide a test helper `setupTestUserAndSession()` or test bypass header (`x-test-bypass-auth` in test mode only) so in-memory unit tests authenticate cleanly without compromising production routes.

---

### Task 7: Settings Secrets Masking & Strict Keys Allow-List
**Files:**
- Modify: `src/server/routes/settings.ts:8-65`
- Test: `tests/server/api.test.ts`
- Test: `tests/server/alexaSettings.test.ts`

**Details:**
1. Define `ALLOWED_SETTINGS_KEYS` set containing only authorized configuration keys (`default_low_stock_threshold`, `gemini_api_key`, `telegram_enabled`, `telegram_bot_token`, `telegram_chat_id`, `telegram_alert_days`, `telegram_alert_time`, `telegram_last_alert_at`, `alexa_enabled`, `alexa_api_key`, `smtp_host`, `smtp_port`, `smtp_secure`, `smtp_user`, `smtp_pass`, `smtp_from`, `theme`).
2. In `PUT /api/settings`, ignore/reject any key not in `ALLOWED_SETTINGS_KEYS`. If a secret is submitted as `••••••••` or empty string, preserve the existing value.
3. In `GET /api/settings`, mask sensitive secrets (`smtp_pass`, `telegram_bot_token`, `gemini_api_key`) with `••••••••` if they are set.

---

### Task 8: Username HTML Escaping in Email Templates
**Files:**
- Modify: `src/server/services/emailService.ts:49-125`
- Test: `tests/server/emailService.test.ts`

**Details:**
1. Add `escapeHtml` utility in `emailService.ts`.
2. Escape `params.username` before embedding in `sendPasswordResetEmail`.

---

### Task 9: Remove Hardcoded Personal Data & User Assumptions from DB Migration
**Files:**
- Modify: `src/server/db/index.ts:60-88`
- Test: `tests/server/db.test.ts`

**Details:**
1. In `src/server/db/index.ts`, delete hardcoded SQL updates referencing `viciovb@gmail.com`, `alecip88@gmail.com`, `moglie`, and hardcoded `WHERE username = 'vicio'`.
2. Keep schema definitions (`ALTER TABLE ... ADD COLUMN ...`, indexes) purely structural and user-agnostic.

---

### Task 10: Dockerfile Security & .dockerignore
**Files:**
- Modify: `Dockerfile`
- Create: `.dockerignore`

**Details:**
1. Create `.dockerignore` ignoring `node_modules`, `.git`, `.env*`, `tests`, `docs`, `*.db*`.
2. In `Dockerfile`, set permissions on `/app/data` for user `node` and switch to `USER node`.

---

### Task 11: Verification, Test Suite & Documentation
**Files:**
- Run: `npm test` (all suites)
- Run: `npm run build`
- Modify: `docs/plans/task.md`
- Git commit & push
