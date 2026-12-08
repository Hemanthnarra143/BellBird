import type { Request, Response, NextFunction } from 'express';
import { eq, sql } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { users, profiles } from '../db/schema.ts';
import { verifyLocalToken } from './security.ts';

const INITIAL_ADMIN_EMAIL = 'vanaraspices@gmail.com';

export interface AuthUser {
  id: number;
  uid: string;
  username: string;
  email: string;
  role: string;
  isSuspended: boolean;
  isBanned: boolean;
  isVerified: boolean;
  isPrivate: boolean;
}

declare global {
  namespace Express {
    interface Request {
      authUser?: AuthUser | null;
    }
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

  // Look up existing user by uid or email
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
      isSuspended: u.isSuspended,
      isBanned: u.isBanned,
      isVerified: u.isVerified,
      isPrivate: u.isPrivate,
    };
  }

  // Check if email exists (link Firebase UID to existing email account)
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
      isSuspended: u.isSuspended,
      isBanned: u.isBanned,
      isVerified: shouldBeAdmin || u.isVerified,
      isPrivate: u.isPrivate,
    };
  }

  // Generate unique handle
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
    isSuspended: created.isSuspended,
    isBanned: created.isBanned,
    isVerified: created.isVerified,
    isPrivate: created.isPrivate,
  };
}

export async function resolveTokenToUser(rawToken: string | undefined): Promise<AuthUser | null> {
  if (!rawToken) return null;

  // 1. Local HMAC-SHA256 signed token
  if (rawToken.startsWith('bb.')) {
    const local = verifyLocalToken(rawToken);
    if (!local) return null;
    const [u] = await db.select().from(users).where(eq(users.id, local.userId)).limit(1);
    if (!u || u.deletedAt) return null;
    return {
      id: u.id,
      uid: u.uid,
      username: u.username,
      email: u.email,
      role: u.role,
      isSuspended: u.isSuspended,
      isBanned: u.isBanned,
      isVerified: u.isVerified,
      isPrivate: u.isPrivate,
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

function extractBearer(req: Request): string | undefined {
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
      return res.status(401).json({ error: 'Authentication required. Please sign in.' });
    }
    if (user.isBanned) {
      return res.status(403).json({ error: 'This account has been banned for violating community guidelines.' });
    }
    if (user.isSuspended && req.method !== 'GET') {
      return res.status(403).json({ error: 'Your account is temporarily suspended from performing this action.' });
    }
    req.authUser = user;
    return next();
  } catch (err) {
    console.error('[Auth] Verification failed:', err);
    return res.status(401).json({ error: 'Invalid or expired session. Please sign in again.' });
  }
}

export async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  return requireAuth(req, res, () => {
    if (!req.authUser || (req.authUser.role !== 'admin' && req.authUser.role !== 'moderator')) {
      return res.status(403).json({ error: 'Administrator privileges required.' });
    }
    return next();
  });
}
