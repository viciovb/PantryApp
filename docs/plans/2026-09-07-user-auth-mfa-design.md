# User Authentication & MFA (2FA) Design Document

## 1. Problem & Threat Model
With Tailscale Funnel enabled, `https://pantryapp.taila29d0.ts.net` is exposed to the public internet so that Amazon Alexa can deliver voice shopping list requests to `/api/alexa/shopping-list`.
However, because all other web routes (`/api/items`, `/api/shopping-list`, etc.) and the web application itself were unauthenticated, anyone on the internet with the Funnel URL could view or alter pantry data.
This design introduces:
1. Multi-user authentication (for the user and their spouse).
2. TOTP-based Multi-Factor Authentication (compatible with Google Authenticator, Apple Keychain/Passwords, 1Password, Bitwarden).
3. First-run onboarding wizard if 0 users exist in the database.
4. Persistent 30-day session management for iOS Home Screen PWA.
5. Strict API route protection while preserving authenticated API-key access for Alexa.

## 2. Database Schema (SQLite)

### Table: `users`
- `id`: INTEGER PRIMARY KEY AUTOINCREMENT
- `username`: TEXT NOT NULL UNIQUE (case-insensitive)
- `display_name`: TEXT NOT NULL
- `password_hash`: TEXT NOT NULL (scrypt derived key)
- `salt`: TEXT NOT NULL (16-byte random hex)
- `mfa_secret`: TEXT NULL (Base32 encoded RFC 6238 secret)
- `mfa_enabled`: INTEGER NOT NULL DEFAULT 0 (0 = disabled, 1 = active)
- `created_at`: TEXT NOT NULL
- `updated_at`: TEXT NOT NULL

### Table: `sessions`
- `token`: TEXT PRIMARY KEY (256-bit cryptographically secure hex)
- `user_id`: INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE
- `expires_at`: TEXT NOT NULL (ISO 8601, 30 days from creation)
- `created_at`: TEXT NOT NULL

## 3. Cryptography & Security Principles
- **Password Hashing:** Native `node:crypto.scrypt` with per-user 16-byte random salt, key length 64 bytes, N=16384, r=8, p=1.
- **TOTP (RFC 6238):** Standard HMAC-SHA1 algorithm with 30-second time steps, 6-digit codes, and ±1 time window tolerance (allowing 30s clock drift).
- **Session Tokens:** 32 bytes (256 bits) of high-entropy random bytes generated via `node:crypto.randomBytes(32).toString('hex')`.
- **API Protection:**
  - `requireAuth` Express middleware checks `Authorization: Bearer <token>` or `Cookie: session_token=<token>`.
  - Unauthenticated requests receive `401 Unauthorized`.
  - Public routes:
    - `/api/auth/status` (checks if initial setup is needed and returns current user if logged in)
    - `/api/auth/setup-initial` (allowed ONLY when users count is 0)
    - `/api/auth/login` (username + password; if MFA enabled, returns `mfa_required: true` and temporary challenge token)
    - `/api/auth/verify-mfa` (validates 6-digit TOTP code against challenge token)
    - `/api/auth/logout`
    - `/api/alexa/shopping-list` (authenticated separately via `x-api-key`)
    - `/api/health`

## 4. Frontend & User Experience
- **Auth State Provider:** `useAuth()` hook in React maintaining `currentUser`, `isAuthenticated`, `isLoading`, and `setupNeeded`.
- **Initial Setup Wizard Modal/View:** If `setupNeeded === true`, displays a clean welcoming setup card to create Account 1 (Admin) and optionally Account 2 (Spouse).
- **Login Modal/View:** Clean Emerald-themed card for username + password. If MFA is enabled on that account, transitions seamlessly to the 6-digit TOTP prompt.
- **User Header / Profile Bar:** Shows current active user ("Ciao, Vincenzo" / "Ciao, Moglie") with single-click Logout.
- **MFA Configuration in Settings:**
  - User can toggle MFA on/off.
  - When enabling, displays a generated QR Code (or secret key) and requires typing a valid 6-digit verification code before committing activation.
  - Capability to manage/add the spouse's account directly from Settings.

## 5. Testing & Verification
- Unit & integration tests for password hashing, TOTP generation & verification, session lifecycle.
- Express route tests: verifying `requireAuth` blocks unauthorized calls, setup logic, login flow, MFA enforcement, and Alexa endpoint exemption.
- Frontend component tests for Login, Setup Wizard, and Settings MFA management.
