import crypto from 'node:crypto';
import QRCode from 'qrcode';

// Base32 RFC 4648 alphabet
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function generateSalt(): string {
  return crypto.randomBytes(16).toString('hex');
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export function hashPassword(password: string, salt: string): Promise<string> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, 64, { N: 16384, r: 8, p: 1 }, (err, derivedKey) => {
      if (err) return reject(err);
      resolve(derivedKey.toString('hex'));
    });
  });
}

export async function verifyPassword(password: string, storedHash: string, salt: string): Promise<boolean> {
  try {
    const computedHash = await hashPassword(password, salt);
    const a = Buffer.from(computedHash, 'hex');
    const b = Buffer.from(storedHash, 'hex');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

// Base32 encode buffer
export function base32Encode(buffer: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = '';

  for (let i = 0; i < buffer.length; i++) {
    value = (value << 8) | buffer[i];
    bits += 8;

    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }

  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }

  return output;
}

// Base32 decode string to buffer
export function base32Decode(input: string): Buffer {
  const clean = input.toUpperCase().replace(/=+$/, '').replace(/\s+/g, '');
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];

  for (let i = 0; i < clean.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(clean[i]);
    if (idx === -1) continue;

    value = (value << 5) | idx;
    bits += 5;

    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }

  return Buffer.from(bytes);
}

// Generate 160-bit (20 bytes) Base32 secret for TOTP (32 chars)
export function generateTotpSecret(): string {
  const randomBytes = crypto.randomBytes(20);
  return base32Encode(randomBytes);
}

// Calculate RFC 6238 TOTP code for a specific timestamp
export function generateTotpCode(secret: string, timestamp: number = Date.now(), periodSeconds: number = 30): string {
  const counter = Math.floor(timestamp / 1000 / periodSeconds);
  const secretBuffer = base32Decode(secret);

  // 8-byte big-endian counter buffer
  const counterBuffer = Buffer.alloc(8);
  counterBuffer.writeBigInt64BE(BigInt(counter));

  const hmac = crypto.createHmac('sha1', secretBuffer).update(counterBuffer).digest();

  // Dynamic truncation
  const offset = hmac[hmac.length - 1] & 0x0f;
  const codeInt =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);

  const code = (codeInt % 1000000).toString().padStart(6, '0');
  return code;
}

// Verify TOTP code with time window tolerance
export function verifyTotpCode(
  inputCode: string,
  secret: string,
  timestamp: number = Date.now(),
  window: number = 1,
  periodSeconds: number = 30
): boolean {
  const normalizedCode = inputCode.trim().replace(/\s+/g, '');
  if (!/^\d{6}$/.test(normalizedCode)) return false;

  for (let i = -window; i <= window; i++) {
    const t = timestamp + i * periodSeconds * 1000;
    const generated = generateTotpCode(secret, t, periodSeconds);
    if (crypto.timingSafeEqual(Buffer.from(normalizedCode), Buffer.from(generated))) {
      return true;
    }
  }

  return false;
}

export function generateOtpauthUrl(username: string, secret: string, issuer: string = 'PantryHub'): string {
  const cleanIssuer = encodeURIComponent(issuer.trim());
  const cleanUsername = encodeURIComponent(username.trim());
  return `otpauth://totp/${cleanIssuer}:${cleanUsername}?secret=${secret}&issuer=${cleanIssuer}&algorithm=SHA1&digits=6&period=30`;
}

export async function generateQrCodeDataUrl(otpauthUrl: string): Promise<string> {
  return QRCode.toDataURL(otpauthUrl, {
    errorCorrectionLevel: 'M',
    margin: 2,
    width: 256,
    color: {
      dark: '#0f172a',
      light: '#ffffff'
    }
  });
}
