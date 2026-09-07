# Email Password Reset & Full English Authentication UI Design

## 1. Overview & Objectives

1. **Email-Based Password Reset**:
   - Allow users (`vicio` and `alessia`) to reset their password if forgotten.
   - Secure one-time magic link token sent via email using SMTP (`nodemailer`).
   - Associate user accounts with verified emails in SQLite:
     - User `vicio` $\rightarrow$ `viciovb@gmail.com`
     - User `alessia` $\rightarrow$ `alecip88@gmail.com`
   - Token expires after 30 minutes and can only be used once.
   - If MFA (TOTP) is enabled on the account, the reset form also requires the 6-digit TOTP code for dual-factor verification.

2. **100% English Authentication UI**:
   - Convert all Italian text in `AuthView.tsx`, `ErrorBoundary.tsx`, and authentication-related settings in `SettingsView.tsx` to clear, idiomatic English.
   - Standardize setup defaults to `vicio` and `alessia`.

---

## 2. Database Schema & Auto-Migration

### 2.1 Table `users` Updates
Add column `email TEXT UNIQUE COLLATE NOCASE`.
- Auto-migration in `src/server/db/index.ts`:
  ```sql
  ALTER TABLE users ADD COLUMN email TEXT;
  CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email ON users(email);
  ```
- Seed / Update existing users during DB startup:
  - If user `vicio` exists, ensure `email = 'viciovb@gmail.com'`.
  - If user `alessia` exists, ensure `email = 'alecip88@gmail.com'`.
  - If a user named `moglie` exists from earlier tests, rename or alias to `alessia` with `email = 'alecip88@gmail.com'`.

### 2.2 Table `password_reset_tokens`
```sql
CREATE TABLE IF NOT EXISTS password_reset_tokens (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  used INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_user ON password_reset_tokens(user_id);
CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_expires ON password_reset_tokens(expires_at);
```

---

## 3. SMTP Configuration & Email Delivery

### 3.1 Dependencies
- Add `nodemailer` and `@types/nodemailer` to `dependencies`.

### 3.2 Configuration Strategy
- Hybrid configuration stored in `settings` table with `.env` / environment variable fallbacks:
  - `smtp_host`: default `'smtp.gmail.com'`
  - `smtp_port`: default `'587'`
  - `smtp_secure`: `'false'` (uses STARTTLS on 587) or `'true'` (for 465)
  - `smtp_user`: username / email (e.g. `'viciovb@gmail.com'`)
  - `smtp_pass`: App Password (e.g. 16-character Google App Password)
  - `smtp_from`: sender display (e.g. `'Pantry Hub <viciovb@gmail.com>'`)
- In **Settings > Email & Alerts**:
  - Add SMTP credentials form with masked password field.
  - **Send Test Email** button to verify SMTP connectivity on demand.

### 3.3 Email Template
Professional responsive HTML email with plaintext fallback:
- Title: "Reset Your Pantry Hub Password"
- Message: "We received a request to reset your Pantry Hub account password. Click the button below to choose a new password. This link is valid for 30 minutes."
- Button: **Reset Password** pointing to `${origin}/?reset_token=${token}`
- Security warning: "If you did not request this, you can safely ignore this email."

---

## 4. API Endpoints

### 4.1 `POST /api/auth/forgot-password`
- **Request**: `{ email: string }`
- **Logic**:
  - Normalize and search user by email (`getUserByEmail`).
  - If found:
    - Generate 64-character secure hexadecimal token using `node:crypto`.
    - Invalidate/delete any previous active reset tokens for this user.
    - Save token with `expires_at = now + 30 minutes`.
    - Deliver email via SMTP service.
  - Always respond with HTTP 200:
    `{ success: true, message: "If an account matches this email, a reset link has been sent." }` (prevents user enumeration).

### 4.2 `GET /api/auth/verify-reset-token?token=XYZ`
- **Logic**:
  - Check if token exists, `used == 0`, and `expires_at > now`.
  - If invalid: `{ valid: false, message: "Reset link has expired or is invalid." }`.
  - If valid: `{ valid: true, username: user.username, email: user.email, mfaRequired: user.mfa_enabled === 1 }`.

### 4.3 `POST /api/auth/reset-password`
- **Request**: `{ token: string, newPassword: string, mfaCode?: string }`
- **Logic**:
  - Validate token validity and expiration.
  - If user has `mfa_enabled === 1`, verify `mfaCode` using `verifyTotpCode`. If code is missing or invalid, return HTTP 400 (`Invalid MFA code`).
  - Hash `newPassword` with new salt using `scrypt`.
  - Update user's `password_hash` and `salt`.
  - Mark token as `used = 1`.
  - Invalidate all existing active sessions for this user (force re-login everywhere).
  - Return `{ success: true, message: "Password updated successfully. You can now log in." }`.

### 4.4 `POST /api/settings/test-email`
- Protected by `requireAuth`.
- Sends a test email to the configured sender or test recipient to verify SMTP settings.

---

## 5. Frontend English Localization & UI Flow

### 5.1 Full English Translation
- `src/client/src/components/AuthView.tsx`:
  - Login tab:
    - Title: **Sign In to Pantry Hub**
    - Subtitle: **Manage your home inventory, shopping, and recipes**
    - Username label: **Username or Email**
    - Password label: **Password**
    - Link: **Forgot password?**
    - Submit button: **Sign In**
  - Setup tab:
    - Title: **Initial Setup — Create Your Accounts**
    - Primary user: **Primary Account (vicio)** with email `viciovb@gmail.com`
    - Secondary user: **Secondary Account (alessia)** with email `alecip88@gmail.com`
  - MFA Challenge:
    - Title: **Two-Factor Authentication**
    - Description: **Enter the 6-digit verification code from your authenticator app**
- `src/client/src/components/ErrorBoundary.tsx`:
  - Title: **Something went wrong**
  - Description: **The application encountered an unexpected error. Try refreshing or clearing your browser cache.**
  - Button: **Reload Pantry Hub**

### 5.2 Forgot Password & Reset Password UI States
- Within `AuthView.tsx`:
  - State `'forgot'`:
    - Title: **Reset Your Password**
    - Instructions: **Enter your registered email address to receive a secure password reset link.**
    - Input: Email
    - Button: **Send Reset Link**
    - Link: **← Back to Sign In**
  - State `'reset'`:
    - Automatically triggered if URL has `?reset_token=...`.
    - Fetches `/api/auth/verify-reset-token`.
    - Displays:
      - Title: **Create New Password**
      - Account badge: **Account: vicio (viciovb@gmail.com)**
      - New Password input (with show/hide toggle)
      - Confirm Password input
      - If `mfaRequired`: 6-digit TOTP input field with badge **2FA Verification Required**
      - Submit button: **Reset Password & Sign In**
    - On success: displays confirmation and redirects to Sign In.

---

## 6. Testing & Quality Assurance
- Backend unit & integration tests:
  - `tests/server/authRoutes.test.ts`: forgot password request, token verification, token expiration, password update, MFA verification requirement during reset.
  - `tests/server/emailService.test.ts`: test email sending with mocked nodemailer transport.
- Frontend tests:
  - `tests/client/AuthView.test.tsx`: test forgot password submission, token verification, and password reset form submission in full English.
