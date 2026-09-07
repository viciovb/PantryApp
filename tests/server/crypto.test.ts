import { describe, it, expect } from 'vitest';
import {
  generateSalt,
  hashPassword,
  verifyPassword,
  generateTotpSecret,
  generateTotpCode,
  verifyTotpCode,
  generateOtpauthUrl,
  generateQrCodeDataUrl
} from '../../src/server/services/crypto.js';

describe('Cryptography & TOTP Service', () => {
  it('generates salt and hashes/verifies passwords with scrypt', async () => {
    const salt = generateSalt();
    expect(salt).toHaveLength(32); // 16 bytes hex

    const hash = await hashPassword('SuperSecret123!', salt);
    expect(hash).toBeDefined();
    expect(typeof hash).toBe('string');
    expect(hash.length).toBeGreaterThan(30);

    const isMatch = await verifyPassword('SuperSecret123!', hash, salt);
    expect(isMatch).toBe(true);

    const isWrong = await verifyPassword('WrongPassword', hash, salt);
    expect(isWrong).toBe(false);
  });

  it('generates and verifies RFC 6238 TOTP codes', () => {
    const secret = generateTotpSecret();
    expect(secret).toMatch(/^[A-Z2-7]{32}$/); // Base32 160-bit key

    const now = Date.now();
    const code = generateTotpCode(secret, now);
    expect(code).toMatch(/^\d{6}$/);

    // Verifies current code
    const valid = verifyTotpCode(code, secret, now);
    expect(valid).toBe(true);

    // Verifies code from 25 seconds ago (window tolerance ±1)
    const validPast = verifyTotpCode(code, secret, now + 25000);
    expect(validPast).toBe(true);

    // Rejects bogus code
    const invalid = verifyTotpCode('000000', secret, now);
    if (code !== '000000') {
      expect(invalid).toBe(false);
    }

    // Rejects far past code (e.g. 5 minutes ago)
    const expiredCode = generateTotpCode(secret, now - 300000);
    expect(verifyTotpCode(expiredCode, secret, now)).toBe(false);
  });

  it('generates otpauth URL and QR code data URL', async () => {
    const secret = 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP';
    const url = generateOtpauthUrl('vicio', secret);
    expect(url).toContain('otpauth://totp/PantryHub:vicio?secret=' + secret);
    expect(url).toContain('issuer=PantryHub');

    const qrDataUrl = await generateQrCodeDataUrl(url);
    expect(qrDataUrl).toMatch(/^data:image\/png;base64,/);
  });
});
