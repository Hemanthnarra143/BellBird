import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';

// Ephemeral fallback secret per process if SESSION_SECRET is unset (never hardcoded)
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 32
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

// --- PASSWORD HASHING (OWASP ASVS 5.0: Node crypto.scrypt + random salt + timingSafeEqual) ---

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('hex');
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, 64, { N: 16384, r: 8, p: 1 }, (err, derivedKey) => {
      if (err) return reject(err);
      resolve(`scrypt$${salt}$${derivedKey.toString('hex')}`);
    });
  });
}

export async function verifyPassword(password: string, storedHash: string | null): Promise<boolean> {
  if (!storedHash || !storedHash.startsWith('scrypt$')) return false;
  const parts = storedHash.split('$');
  if (parts.length !== 3) return false;
  const [, salt, hexKey] = parts;
  const expected = Buffer.from(hexKey, 'hex');
  return new Promise((resolve) => {
    crypto.scrypt(password, salt, 64, { N: 16384, r: 8, p: 1 }, (err, derivedKey) => {
      if (err || derivedKey.length !== expected.length) return resolve(false);
      resolve(crypto.timingSafeEqual(derivedKey, expected));
    });
  });
}

// --- HMAC-SHA256 SIGNED ACCESS TOKENS (Stored client-side in JS memory only) ---

export interface LocalTokenPayload {
  userId: number;
  uid: string;
  role: string;
  exp: number;
}

export function signLocalToken(payload: Omit<LocalTokenPayload, 'exp'>, ttlSeconds = 60 * 60 * 24): string {
  const fullPayload: LocalTokenPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `bb.${encoded}.${signature}`;
}

export function verifyLocalToken(token: string): LocalTokenPayload | null {
  if (!token || !token.startsWith('bb.')) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [, encoded, signature] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as LocalTokenPayload;
    if (!parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

// --- SLIDING-WINDOW RATE LIMITING ---

interface RateBucket {
  count: number;
  resetAt: number;
}

export function createRateLimiter(options: { windowMs: number; max: number; message: string }) {
  const buckets = new Map<string, RateBucket>();

  // Periodic cleanup to prevent memory growth
  const timer = setInterval(() => {
    const now = Date.now();
    for (const [key, bucket] of buckets.entries()) {
      if (bucket.resetAt <= now) buckets.delete(key);
    }
  }, Math.max(options.windowMs, 60000));
  timer.unref?.();

  return (req: Request, res: Response, next: NextFunction) => {
    const key = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const existing = buckets.get(key);

    if (!existing || existing.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + options.windowMs });
      return next();
    }

    if (existing.count >= options.max) {
      const retryAfterSec = Math.ceil((existing.resetAt - now) / 1000);
      res.setHeader('Retry-After', String(retryAfterSec));
      return res.status(429).json({ error: options.message });
    }

    existing.count += 1;
    return next();
  };
}

export const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: 'Too many authentication attempts. Please wait a few minutes and try again.',
});

export const otpLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  max: 10,
  message: 'Too many verification code requests. Please wait before requesting another code.',
});

export const postLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 20,
  message: 'You are posting too quickly. Please slow down.',
});

export const apiLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 180,
  message: 'Too many requests. Please slow down.',
});

// --- SECURITY HEADERS (Without X-Frame-Options so AI Studio preview iframe works) ---

export function securityHeaders(_req: Request, res: Response, next: NextFunction) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=()');
  next();
}

// --- URL & UPLOAD VALIDATION ---

export function isSafeHttpUrl(raw: string | null | undefined): boolean {
  if (!raw) return true;
  const trimmed = raw.trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

const ALLOWED_IMAGE_DATA_PREFIXES = [
  'data:image/jpeg;base64,',
  'data:image/jpg;base64,',
  'data:image/png;base64,',
  'data:image/webp;base64,',
  'data:image/gif;base64,',
];

const ALLOWED_VIDEO_DATA_PREFIXES = [
  'data:video/mp4;base64,',
  'data:video/webm;base64,',
  'data:video/quicktime;base64,',
];

export function validateMediaPayload(
  rawUrl: string | null | undefined,
  mediaType: 'image' | 'video' | 'gif' = 'image'
): { valid: boolean; error?: string } {
  if (!rawUrl || !rawUrl.trim()) return { valid: true };
  const val = rawUrl.trim();

  if (val.startsWith('data:')) {
    const allowed = mediaType === 'video' ? ALLOWED_VIDEO_DATA_PREFIXES : ALLOWED_IMAGE_DATA_PREFIXES;
    const matched = allowed.some((prefix) => val.toLowerCase().startsWith(prefix));
    if (!matched) {
      return {
        valid: false,
        error:
          mediaType === 'video'
            ? 'Unsupported video format. Please upload MP4 or WebM.'
            : 'Unsupported image format. Please upload JPEG, PNG, WebP, or GIF.',
      };
    }
    const maxBytes = mediaType === 'video' ? 12 * 1024 * 1024 : 5 * 1024 * 1024;
    if (val.length > maxBytes * 1.38) {
      return {
        valid: false,
        error: mediaType === 'video' ? 'Video exceeds the 12 MB limit.' : 'Image exceeds the 5 MB limit.',
      };
    }
    return { valid: true };
  }

  if (val.startsWith('/')) {
    return { valid: true };
  }

  if (!isSafeHttpUrl(val)) {
    return { valid: false, error: 'Media URL must use http or https.' };
  }

  return { valid: true };
}

// --- IN-MEMORY OTP & PASSWORD RESET STORE (Hashed codes with TTL) ---

interface OtpEntry {
  hash: string;
  expiresAt: number;
  attempts: number;
}

const otpStore = new Map<string, OtpEntry>();

function issueScopedCode(scopeKey: string, ttlSeconds = 300): { code: string; expiresInSeconds: number } {
  const code = String(crypto.randomInt(100000, 999999));
  const hash = crypto.createHash('sha256').update(`${scopeKey}:${code}`).digest('hex');
  otpStore.set(scopeKey, {
    hash,
    expiresAt: Date.now() + ttlSeconds * 1000,
    attempts: 0,
  });
  return { code, expiresInSeconds: ttlSeconds };
}

function verifyScopedCode(scopeKey: string, code: string): { ok: boolean; error?: string } {
  const entry = otpStore.get(scopeKey);
  if (!entry) return { ok: false, error: 'No verification code found. Please request a new code.' };
  if (entry.expiresAt < Date.now()) {
    otpStore.delete(scopeKey);
    return { ok: false, error: 'Verification code expired. Please request a new code.' };
  }
  if (entry.attempts >= 5) {
    otpStore.delete(scopeKey);
    return { ok: false, error: 'Too many failed attempts. Please request a new code.' };
  }

  entry.attempts += 1;
  const candidate = crypto.createHash('sha256').update(`${scopeKey}:${code.trim()}`).digest('hex');
  const match = crypto.timingSafeEqual(Buffer.from(candidate, 'hex'), Buffer.from(entry.hash, 'hex'));
  if (!match) {
    return { ok: false, error: 'Invalid verification code.' };
  }
  otpStore.delete(scopeKey);
  return { ok: true };
}

export function issueOtp(phone: string): { code: string; expiresInSeconds: number } {
  const normalized = phone.replace(/[^\d+]/g, '');
  return issueScopedCode(`phone:${normalized}`, 300);
}

export function verifyOtpCode(phone: string, code: string): { ok: boolean; error?: string } {
  const normalized = phone.replace(/[^\d+]/g, '');
  return verifyScopedCode(`phone:${normalized}`, code);
}

export function issueResetCode(email: string): { code: string; expiresInSeconds: number } {
  const normalized = email.trim().toLowerCase();
  return issueScopedCode(`reset:${normalized}`, 600);
}

export function verifyResetCode(email: string, code: string): { ok: boolean; error?: string } {
  const normalized = email.trim().toLowerCase();
  return verifyScopedCode(`reset:${normalized}`, code);
}
