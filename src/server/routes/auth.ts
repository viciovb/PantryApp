import { Router } from 'express';
import { randomBytes } from 'node:crypto';
import {
  getUserCount,
  getUserByUsername,
  getUserById,
  createUser,
  getAllUsers,
  updateUserMfa,
  createSession,
  getSession,
  deleteSession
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
  requireAuth,
  extractSessionToken,
  toSafeUser,
  AuthenticatedRequest
} from '../middleware/auth.js';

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

// First-time onboarding setup
authRouter.post('/setup-initial', async (req, res) => {
  try {
    if (getUserCount() > 0) {
      res.status(400).json({ error: 'Setup già completato' });
      return;
    }

    const { primaryUser, secondaryUser } = req.body || {};
    if (!primaryUser || !primaryUser.username || !primaryUser.password) {
      res.status(400).json({ error: 'Credenziali utente principale richieste' });
      return;
    }

    const primarySalt = generateSalt();
    const primaryHash = await hashPassword(primaryUser.password, primarySalt);
    const createdPrimary = createUser({
      username: primaryUser.username.trim(),
      displayName: (primaryUser.displayName || primaryUser.username).trim(),
      passwordHash: primaryHash,
      salt: primarySalt
    });

    if (secondaryUser && secondaryUser.username && secondaryUser.password) {
      const secSalt = generateSalt();
      const secHash = await hashPassword(secondaryUser.password, secSalt);
      createUser({
        username: secondaryUser.username.trim(),
        displayName: (secondaryUser.displayName || secondaryUser.username).trim(),
        passwordHash: secHash,
        salt: secSalt
      });
    }

    const token = generateSessionToken();
    createSession(createdPrimary.id, token, 30);

    res.status(201).json({
      success: true,
      token,
      user: toSafeUser(createdPrimary)
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Errore durante la configurazione iniziale' });
  }
});

// Login
authRouter.post('/login', async (req, res) => {
  try {
    cleanupChallenges();
    const { username, password } = req.body || {};
    if (!username || !password) {
      res.status(400).json({ error: 'Nome utente e password richiesti' });
      return;
    }

    const user = getUserByUsername(username.trim());
    if (!user) {
      res.status(401).json({ error: 'Credenziali non valide' });
      return;
    }

    const isValid = await verifyPassword(password, user.password_hash, user.salt);
    if (!isValid) {
      res.status(401).json({ error: 'Credenziali non valide' });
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

    res.json({
      mfaRequired: false,
      token,
      user: toSafeUser(user)
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Errore durante il login' });
  }
});

// Verify MFA challenge during login
authRouter.post('/verify-mfa', (req, res) => {
  try {
    cleanupChallenges();
    const { challengeToken, code } = req.body || {};
    if (!challengeToken || !code) {
      res.status(400).json({ error: 'Challenge token e codice richiesti' });
      return;
    }

    const challenge = mfaChallenges.get(challengeToken);
    if (!challenge || challenge.expiresAt < Date.now()) {
      if (challenge) mfaChallenges.delete(challengeToken);
      res.status(401).json({ error: 'Richiesta di verifica scaduta o non valida' });
      return;
    }

    const user = getUserById(challenge.userId);
    if (!user || !user.mfa_secret) {
      res.status(401).json({ error: 'Configurazione MFA non valida' });
      return;
    }

    const isValid = verifyTotpCode(code.trim(), user.mfa_secret);
    if (!isValid) {
      res.status(401).json({ error: 'Codice di verifica non valido' });
      return;
    }

    mfaChallenges.delete(challengeToken);
    const token = generateSessionToken();
    createSession(user.id, token, 30);

    res.json({
      success: true,
      token,
      user: toSafeUser(user)
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Errore durante la verifica MFA' });
  }
});

// Logout
authRouter.post('/logout', (req, res) => {
  const token = extractSessionToken(req);
  if (token) {
    deleteSession(token);
  }
  res.json({ success: true });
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
    res.status(500).json({ error: err.message || 'Errore configurazione MFA' });
  }
});

// Enable MFA after verifying code with newly generated secret
authRouter.post('/mfa/enable', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const user = req.user!;
    const { secret, code } = req.body || {};
    if (!secret || !code) {
      res.status(400).json({ error: 'Secret e codice TOTP richiesti' });
      return;
    }

    const isValid = verifyTotpCode(code.trim(), secret.trim());
    if (!isValid) {
      res.status(400).json({ error: 'Codice non valido per il secret fornito' });
      return;
    }

    updateUserMfa(user.id, secret.trim(), true);
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Errore abilitazione MFA' });
  }
});

// Disable MFA requiring current password
authRouter.post('/mfa/disable', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.user!;
    const { password } = req.body || {};
    if (!password) {
      res.status(400).json({ error: 'Password richiesta per disabilitare MFA' });
      return;
    }

    const dbUser = getUserById(user.id);
    if (!dbUser) {
      res.status(401).json({ error: 'Utente non trovato' });
      return;
    }

    const isValid = await verifyPassword(password, dbUser.password_hash, dbUser.salt);
    if (!isValid) {
      res.status(401).json({ error: 'Password errata' });
      return;
    }

    updateUserMfa(user.id, null, false);
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Errore disabilitazione MFA' });
  }
});

// Get user list (for management)
authRouter.get('/users', requireAuth, (_req, res) => {
  const users = getAllUsers().map(toSafeUser);
  res.json(users);
});

// Add spouse / new user
authRouter.post('/users', requireAuth, async (req, res) => {
  try {
    const { username, displayName, password } = req.body || {};
    if (!username || !password) {
      res.status(400).json({ error: 'Nome utente e password richiesti' });
      return;
    }

    if (getUserByUsername(username.trim())) {
      res.status(400).json({ error: 'Nome utente già esistente' });
      return;
    }

    const salt = generateSalt();
    const hash = await hashPassword(password, salt);
    const newUser = createUser({
      username: username.trim(),
      displayName: (displayName || username).trim(),
      passwordHash: hash,
      salt
    });

    res.status(201).json({
      success: true,
      user: toSafeUser(newUser)
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Errore creazione utente' });
  }
});
