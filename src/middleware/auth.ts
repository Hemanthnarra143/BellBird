import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';
import { eq, sql } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { users, profiles, userSessions } from '../db/schema.ts';
import { verifyLocalToken } from './security.ts';

const INITIAL_ADMIN_EMAIL = 'vanaraspices@gmail.com';

export interface AuthUser {
  id: number;
  uid: string;
  username: string;
  email: string;
  role: string;
  accountStatus: string;
  isSuspended: boolean;
  isBanned: boolean;
  isVerified: boolean;
  isPrivate: boolean;
  sessionId?: number | null;
}

declare global {
  namespace Express {
    interface Request {
      authUser?: AuthUser | null;
      requestId?: string;
    }
  }
}

export function hashSessionToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export async function recordUserSession(params: {
  userId: number;
  token: string;
  device?: string;
  ttlSeconds?: number;
}): Promise<number | null> {
  try {
    const tokenHash = hashSessionToken(params.token);
    const expiresAt = new Date(Date.now() + (params.ttlSeconds ?? 60 * 60 * 24 * 7) * 1000);
    const [row] = await db
      .insert(userSessions)
      .values({
        userId: params.userId,
        tokenHash,
        device: (params.device || 'Web browser').slice(0, 120),
        expiresAt,
      })
      .onConflictDoNothing()
      .returning({ id: userSessions.id });
    return row?.id ?? null;
  } catch {
    return null;
  }
}

function buildInitialsAvatar(name: string): string {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() || 'B')
    .join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160"><rect width="160" height="160" fill="#1769FF"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#ffffff" font-family="system-ui,sans-serif" font-size="60" font-weight="700">${initials}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

async function upsertFirebaseUser(decoded: {
  uid: string;
  email?: string;
  name?: string;
  picture?: string;
}): Promise<AuthUser> {
  const email = (decoded.email || `${decoded.uid}@bellbird.app`).toLowerCase();
  const displayName = decoded.name || email.split('@')[0].replace(/[._-]+/g, ' ') || 'BellBird Member';
  const shouldBeAdmin = email === INITIAL_ADMIN_EMAIL;

  const existing = await db
    .select()
    .from(users)
    .where(eq(users.uid, decoded.uid))
    .limit(1);

  if (existing[0]) {
    const u = existing[0];
    if (shouldBeAdmin && u.role !== 'admin') {
      await db.update(users).set({ role: 'admin', isVerified: true }).where(eq(users.id, u.id));
      u.role = 'admin';
      u.isVerified = true;
    }
    return {
      id: u.id,
      uid: u.uid,
      username: u.username,
      email: u.email,
      role: u.role,
      accountStatus: u.accountStatus || 'active',
      isSuspended: u.isSuspended,
      isBanned: u.isBanned,
      isVerified: u.isVerified,
      isPrivate: u.isPrivate,
    };
  }

  const byEmail = await db
    .select()
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (byEmail[0]) {
    const u = byEmail[0];
    const nextRole = shouldBeAdmin ? 'admin' : u.role;
    await db
      .update(users)
      .set({ uid: decoded.uid, provider: 'google', role: nextRole, isVerified: shouldBeAdmin || u.isVerified })
      .where(eq(users.id, u.id));
    return {
      id: u.id,
      uid: decoded.uid,
      username: u.username,
      email: u.email,
      role: nextRole,
      accountStatus: u.accountStatus || 'active',
      isSuspended: u.isSuspended,
      isBanned: u.isBanned,
      isVerified: shouldBeAdmin || u.isVerified,
      isPrivate: u.isPrivate,
    };
  }

  let baseHandle = email
    .split('@')[0]
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '_')
    .slice(0, 20);
  if (!baseHandle) baseHandle = 'member';

  const clash = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.username, baseHandle))
    .limit(1);
  const username = clash.length > 0 ? `${baseHandle}_${Math.floor(100 + Math.random() * 899)}` : baseHandle;

  const [created] = await db
    .insert(users)
    .values({
      uid: decoded.uid,
      username,
      email,
      provider: 'google',
      role: shouldBeAdmin ? 'admin' : 'user',
      accountStatus: 'active',
      isVerified: shouldBeAdmin,
    })
    .onConflictDoUpdate({
      target: users.uid,
      set: { email: sql`excluded.email` },
    })
    .returning();

  await db
    .insert(profiles)
    .values({
      userId: created.id,
      displayName,
      bio: 'Joined BellBird with Google.',
      profileImage: decoded.picture || buildInitialsAvatar(displayName),
      location: 'Global',
      website: 'https://bellbird.app',
    })
    .onConflictDoNothing();

  return {
    id: created.id,
    uid: created.uid,
    username: created.username,
    email: created.email,
    role: created.role,
    accountStatus: created.accountStatus || 'active',
    isSuspended: created.isSuspended,
    isBanned: created.isBanned,
    isVerified: created.isVerified,
    isPrivate: created.isPrivate,
  };
}

export async function resolveTokenToUser(rawToken: string | undefined): Promise<AuthUser | null> {
  if (!rawToken) return null;

  // 1. Local HMAC-SHA256 signed token with session revocation check
  if (rawToken.startsWith('bb.')) {
    const local = verifyLocalToken(rawToken);
    if (!local) return null;

    const tokenHash = hashSessionToken(rawToken);
    const [session] = await db
      .select()
      .from(userSessions)
      .where(eq(userSessions.tokenHash, tokenHash))
      .limit(1);

    if (session) {
      if (session.revokedAt || session.expiresAt.getTime() < Date.now()) {
        return null;
      }
      db.update(userSessions)
        .set({ lastSeenAt: new Date() })
        .where(eq(userSessions.id, session.id))
        .catch(() => {});
    }

    const [u] = await db.select().from(users).where(eq(users.id, local.userId)).limit(1);
    if (!u || u.deletedAt || u.accountStatus === 'deactivated') return null;

    return {
      id: u.id,
      uid: u.uid,
      username: u.username,
      email: u.email,
      role: u.role,
      accountStatus: u.accountStatus || 'active',
      isSuspended: u.isSuspended,
      isBanned: u.isBanned,
      isVerified: u.isVerified,
      isPrivate: u.isPrivate,
      sessionId: session?.id ?? null,
    };
  }

  // 2. Firebase ID token
  try {
    const decoded = await adminAuth.verifyIdToken(rawToken);
    return await upsertFirebaseUser({
      uid: decoded.uid,
      email: decoded.email,
      name: decoded.name,
      picture: decoded.picture,
    });
  } catch {
    return null;
  }
}

export function extractBearer(req: Request): string | undefined {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return undefined;
  return header.slice(7).trim();
}

export async function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const token = extractBearer(req);
    req.authUser = await resolveTokenToUser(token);
  } catch {
    req.authUser = null;
  }
  next();
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const token = extractBearer(req);
    const user = await resolveTokenToUser(token);
    if (!user) {
      return res.status(401).json({
        code: 'UNAUTHENTICATED',
        error: 'Authentication required. Please sign in.',
        requestId: req.requestId,
      });
    }
    if (user.isBanned) {
      return res.status(403).json({
        code: 'ACCOUNT_BANNED',
        error: 'This account has been banned for violating community guidelines.',
        requestId: req.requestId,
      });
    }
    if (user.isSuspended && req.method !== 'GET') {
      return res.status(403).json({
        code: 'ACCOUNT_SUSPENDED',
        error: 'Your account is temporarily suspended from performing this action.',
        requestId: req.requestId,
      });
    }
    req.authUser = user;
    return next();
  } catch (err) {
    console.error('[Auth] Verification failed:', err);
    return res.status(401).json({
      code: 'INVALID_SESSION',
      error: 'Invalid or expired session. Please sign in again.',
      requestId: req.requestId,
    });
  }
}

export async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  return requireAuth(req, res, () => {
    if (!req.authUser || (req.authUser.role !== 'admin' && req.authUser.role !== 'moderator')) {
      return res.status(403).json({
        code: 'FORBIDDEN',
        error: 'Administrator privileges required.',
        requestId: req.requestId,
      });
    }
    return next();
  });
}
