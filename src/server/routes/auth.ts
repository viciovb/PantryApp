import { Router, Request, Response } from 'express';
import { randomBytes } from 'node:crypto';
import {
  getUserCount,
  getUserByUsername,
  getUserByEmail,
  getUserById,
  createUser,
  getAllUsers,
  updateUserMfa,
  updateUserPassword,
  createSession,
  getSession,
  deleteSession,
  createResetToken,
  getResetToken,
  markResetTokenUsed,
  deleteUserSessions,
  deleteUser
} from '../db/users.js';
import {
  generateSalt,
  hashPassword,
  verifyPassword,
  generateTotpSecret,
  generateOtpauthUrl,
  generateQrCodeDataUrl,
  verifyTotpCode
} from '../services/crypto.js';
import {
  sendPasswordResetEmail
} from '../services/emailService.js';
import {
  requireAuth,
  requireAdmin,
  extractSessionToken,
  toSafeUser,
  AuthenticatedRequest
} from '../middleware/auth.js';
import {
  authRateLimiter,
  forgotPasswordRateLimiter
} from '../middleware/rateLimit.js';

export const authRouter = Router();

// In-memory MFA challenge storage with 5 minute TTL
interface MfaChallenge {
  userId: number;
  expiresAt: number;
}
const mfaChallenges = new Map<string, MfaChallenge>();

// Clean expired challenges
function cleanupChallenges() {
  const now = Date.now();
  for (const [token, challenge] of mfaChallenges.entries()) {
    if (challenge.expiresAt < now) {
      mfaChallenges.delete(token);
    }
  }
}

function generateSessionToken(): string {
  return randomBytes(32).toString('hex');
}

// Check current auth status or setup requirement
authRouter.get('/status', (req, res) => {
  const token = extractSessionToken(req);
  if (token) {
    const session = getSession(token);
    if (session) {
      res.json({
        setupNeeded: false,
        user: {
          id: session.user_id,
          username: session.username,
          displayName: session.display_name,
          email: (session as any).email || null,
          role: session.role || 'member',
          mfaEnabled: session.mfa_enabled === 1
        }
      });
      return;
    }
  }

  const count = getUserCount();
  res.json({
    setupNeeded: count === 0,
    user: null
  });
});

function setSessionCookie(req: Request, res: Response, token: string): void {
  const isSecure = req.secure || req.protocol === 'https' || req.get('x-forwarded-proto') === 'https';
  res.cookie('session_token', token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 30 * 24 * 60 * 60 * 1000,
    secure: isSecure
  });
}

function clearSessionCookie(res: Response): void {
  res.clearCookie('session_token', {
    httpOnly: true,
    sameSite: 'lax',
    path: '/'
  });
}

// First-time onboarding setup
authRouter.post('/setup-initial', authRateLimiter, async (req, res) => {
  try {
    if (getUserCount() > 0) {
      res.status(400).json({ error: 'Setup already completed' });
      return;
    }

    const { primaryUser, secondaryUser } = req.body || {};
    if (!primaryUser || !primaryUser.username || !primaryUser.password) {
      res.status(400).json({ error: 'Primary user credentials required' });
      return;
    }

    if (typeof primaryUser.password !== 'string' || primaryUser.password.length < 8) {
      res.status(400).json({ error: 'Primary user password must be at least 8 characters long' });
      return;
    }

    if (secondaryUser && secondaryUser.username) {
      if (typeof secondaryUser.password !== 'string' || secondaryUser.password.length < 8) {
        res.status(400).json({ error: 'Secondary user password must be at least 8 characters long' });
        return;
      }
    }

    const primarySalt = generateSalt();
    const primaryHash = await hashPassword(primaryUser.password, primarySalt);
    const createdPrimary = createUser({
      username: primaryUser.username.trim(),
      displayName: (primaryUser.displayName || primaryUser.username).trim(),
      email: primaryUser.email ? primaryUser.email.trim() : null,
      role: 'admin',
      passwordHash: primaryHash,
      salt: primarySalt
    });

    if (secondaryUser && secondaryUser.username && secondaryUser.password) {
      const secSalt = generateSalt();
      const secHash = await hashPassword(secondaryUser.password, secSalt);
      createUser({
        username: secondaryUser.username.trim(),
        displayName: (secondaryUser.displayName || secondaryUser.username).trim(),
        email: secondaryUser.email ? secondaryUser.email.trim() : null,
        role: 'member',
        passwordHash: secHash,
        salt: secSalt
      });
    }

    const token = generateSessionToken();
    createSession(createdPrimary.id, token, 30);
    setSessionCookie(req, res, token);

    res.status(201).json({
      success: true,
      token,
      user: toSafeUser(createdPrimary)
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Error during initial setup' });
  }
});

// Login (supports username or email)
authRouter.post('/login', authRateLimiter, async (req, res) => {
  try {
    cleanupChallenges();
    const { username, password } = req.body || {};
    if (!username || !password) {
      res.status(400).json({ error: 'Username and password required' });
      return;
    }

    const identifier = username.trim();
    let user = getUserByUsername(identifier);
    if (!user) {
      user = getUserByEmail(identifier);
    }

    if (!user) {
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }

    const isValid = await verifyPassword(password, user.password_hash, user.salt);
    if (!isValid) {
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }

    if (user.mfa_enabled === 1) {
      const challengeToken = 'challenge_' + randomBytes(24).toString('hex');
      mfaChallenges.set(challengeToken, {
        userId: user.id,
        expiresAt: Date.now() + 5 * 60 * 1000 // 5 minutes
      });

      res.json({
        mfaRequired: true,
        challengeToken
      });
      return;
    }

    const token = generateSessionToken();
    createSession(user.id, token, 30);
    setSessionCookie(req, res, token);

    res.json({
      mfaRequired: false,
      token,
      user: toSafeUser(user)
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Error during login' });
  }
});

// Verify MFA challenge during login
authRouter.post('/verify-mfa', authRateLimiter, (req, res) => {
  try {
    cleanupChallenges();
    const { challengeToken, code } = req.body || {};
    if (!challengeToken || !code) {
      res.status(400).json({ error: 'Challenge token and code required' });
      return;
    }

    const challenge = mfaChallenges.get(challengeToken);
    if (!challenge || challenge.expiresAt < Date.now()) {
      if (challenge) mfaChallenges.delete(challengeToken);
      res.status(401).json({ error: 'Verification request expired or invalid' });
      return;
    }

    const user = getUserById(challenge.userId);
    if (!user || !user.mfa_secret) {
      res.status(401).json({ error: 'Invalid MFA configuration' });
      return;
    }

    const isValid = verifyTotpCode(code.trim(), user.mfa_secret);
    if (!isValid) {
      res.status(401).json({ error: 'Invalid verification code' });
      return;
    }

    mfaChallenges.delete(challengeToken);
    const token = generateSessionToken();
    createSession(user.id, token, 30);
    setSessionCookie(req, res, token);

    res.json({
      success: true,
      token,
      user: toSafeUser(user)
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Error during MFA verification' });
  }
});

// Logout
authRouter.post('/logout', (req, res) => {
  const token = extractSessionToken(req);
  if (token) {
    deleteSession(token);
  }
  clearSessionCookie(res);
  res.json({ success: true });
});

// Forgot password request
authRouter.post('/forgot-password', forgotPasswordRateLimiter, async (req, res) => {
  try {
    const { email } = req.body || {};
    if (!email || typeof email !== 'string') {
      res.status(400).json({ error: 'Email is required' });
      return;
    }

    const user = getUserByEmail(email.trim());
    if (user && user.email) {
      const token = randomBytes(32).toString('hex');
      const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
      createResetToken(user.id, token, expiresAt);

      const host = req.get('x-forwarded-host') || req.get('host') || 'localhost:3000';
      const protocol = req.protocol === 'https' || req.get('x-forwarded-proto') === 'https' ? 'https' : 'http';
      const resetUrl = `${protocol}://${host}/?reset_token=${token}`;

      try {
        await sendPasswordResetEmail({
          to: user.email,
          username: user.display_name || user.username,
          resetUrl
        });
      } catch (err) {
        console.error('Failed to send password reset email:', err);
      }
    }

    res.json({
      success: true,
      message: 'If an account matches this email, a reset link has been sent.'
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Error processing password reset request' });
  }
});

// Verify reset token validity
authRouter.get('/verify-reset-token', (req, res) => {
  try {
    const token = req.query.token as string;
    if (!token) {
      res.status(400).json({ valid: false, error: 'Reset token is required' });
      return;
    }

    const resetTokenRow = getResetToken(token.trim());
    if (!resetTokenRow || resetTokenRow.used === 1 || new Date(resetTokenRow.expires_at) <= new Date()) {
      res.status(400).json({ valid: false, error: 'Reset token is invalid or expired' });
      return;
    }

    const user = getUserById(resetTokenRow.user_id);
    if (!user) {
      res.status(400).json({ valid: false, error: 'User not found' });
      return;
    }

    res.json({
      valid: true,
      username: user.username,
      email: user.email,
      mfaRequired: user.mfa_enabled === 1
    });
  } catch (err: any) {
    res.status(500).json({ valid: false, error: err.message || 'Error verifying reset token' });
  }
});

// Reset password with valid token
authRouter.post('/reset-password', authRateLimiter, async (req, res) => {
  try {
    const { token, newPassword, mfaCode } = req.body || {};
    if (!token || !newPassword) {
      res.status(400).json({ error: 'Token and new password are required' });
      return;
    }

    if (typeof newPassword !== 'string' || newPassword.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters long' });
      return;
    }

    const resetTokenRow = getResetToken(token.trim());
    if (!resetTokenRow || resetTokenRow.used === 1 || new Date(resetTokenRow.expires_at) <= new Date()) {
      res.status(400).json({ error: 'Reset token is invalid or expired' });
      return;
    }

    const user = getUserById(resetTokenRow.user_id);
    if (!user) {
      res.status(400).json({ error: 'User not found' });
      return;
    }

    if (user.mfa_enabled === 1) {
      if (!mfaCode) {
        res.status(400).json({ error: 'MFA verification code is required', mfaRequired: true });
        return;
      }
      if (!user.mfa_secret || !verifyTotpCode(mfaCode.trim(), user.mfa_secret)) {
        res.status(401).json({ error: 'Invalid MFA verification code' });
        return;
      }
    }

    const salt = generateSalt();
    const hash = await hashPassword(newPassword, salt);
    updateUserPassword(user.id, hash, salt);

    markResetTokenUsed(token.trim());
    deleteUserSessions(user.id);

    res.json({
      success: true,
      message: 'Password reset successfully. You can now log in with your new password.'
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Error resetting password' });
  }
});

// Get MFA Setup details (QR code + secret)
authRouter.get('/mfa/setup', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.user!;
    const secret = generateTotpSecret();
    const otpauthUrl = generateOtpauthUrl(user.username, secret);
    const qrCodeDataUrl = await generateQrCodeDataUrl(otpauthUrl);

    res.json({
      secret,
      qrCodeDataUrl,
      otpauthUrl
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Error configuring MFA' });
  }
});

// Enable MFA after verifying code with newly generated secret
authRouter.post('/mfa/enable', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const user = req.user!;
    const { secret, code } = req.body || {};
    if (!secret || !code) {
      res.status(400).json({ error: 'Secret and TOTP code required' });
      return;
    }

    const isValid = verifyTotpCode(code.trim(), secret.trim());
    if (!isValid) {
      res.status(400).json({ error: 'Invalid verification code for the provided secret' });
      return;
    }

    updateUserMfa(user.id, secret.trim(), true);
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Error enabling MFA' });
  }
});

// Disable MFA requiring current password
authRouter.post('/mfa/disable', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.user!;
    const { password } = req.body || {};
    if (!password) {
      res.status(400).json({ error: 'Password required to disable MFA' });
      return;
    }

    const dbUser = getUserById(user.id);
    if (!dbUser) {
      res.status(401).json({ error: 'User not found' });
      return;
    }

    const isValid = await verifyPassword(password, dbUser.password_hash, dbUser.salt);
    if (!isValid) {
      res.status(401).json({ error: 'Incorrect password' });
      return;
    }

    updateUserMfa(user.id, null, false);
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Error disabling MFA' });
  }
});

// Get user list (for management)
authRouter.get('/users', requireAuth, (_req, res) => {
  const users = getAllUsers().map(toSafeUser);
  res.json(users);
});

// Add spouse / new user (admin only)
authRouter.post('/users', requireAdmin, async (req, res) => {
  try {
    const { username, displayName, email, password, role } = req.body || {};
    if (!username || !password) {
      res.status(400).json({ error: 'Username and password required' });
      return;
    }

    if (typeof password !== 'string' || password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters long' });
      return;
    }

    if (getUserByUsername(username.trim())) {
      res.status(400).json({ error: 'Username already exists' });
      return;
    }

    if (email && getUserByEmail(email.trim())) {
      res.status(400).json({ error: 'Email already in use' });
      return;
    }

    const userRole: 'admin' | 'member' = role === 'admin' ? 'admin' : 'member';
    const salt = generateSalt();
    const hash = await hashPassword(password, salt);
    const newUser = createUser({
      username: username.trim(),
      displayName: (displayName || username).trim(),
      email: email ? email.trim() : null,
      role: userRole,
      passwordHash: hash,
      salt
    });

    res.status(201).json({
      success: true,
      user: toSafeUser(newUser)
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Error creating user' });
  }
});

// Delete user (admin only)
authRouter.delete('/users/:id', requireAdmin, (req: AuthenticatedRequest, res) => {
  try {
    const targetId = parseInt(req.params.id, 10);
    if (isNaN(targetId)) {
      res.status(400).json({ error: 'Invalid user ID' });
      return;
    }

    if (req.user && req.user.id === targetId) {
      res.status(400).json({ error: 'Cannot delete your own account' });
      return;
    }

    const targetUser = getUserById(targetId);
    if (!targetUser) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    if (targetUser.role === 'admin') {
      const allUsers = getAllUsers();
      const adminCount = allUsers.filter(u => u.role === 'admin').length;
      if (adminCount <= 1) {
        res.status(400).json({ error: 'Cannot delete the only administrator' });
        return;
      }
    }

    const deleted = deleteUser(targetId);
    if (!deleted) {
      res.status(500).json({ error: 'Failed to delete user' });
      return;
    }

    res.json({ success: true, id: targetId });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Error deleting user' });
  }
});
