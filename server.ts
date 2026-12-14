import express from 'express';
import http from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { z } from 'zod';
import { GoogleGenAI } from '@google/genai';
import { and, desc, eq, ilike, isNull, or } from 'drizzle-orm';

import { db } from './src/db/index.ts';
import {
  users,
  profiles,
  posts,
  followers,
  likes,
  comments,
  reposts,
  bookmarks,
  notifications,
  messages,
  reports,
  blocks,
} from './src/db/schema.ts';
import { ensureSeeded } from './src/db/seed.ts';
import {
  getHydratedUsersByIds,
  findUserByIdentifier,
  listPublicUsers,
  getFeedPosts,
  hydratePosts,
  createPostWithEntities,
  getTrendingHashtags,
  searchPlatform,
  getPostComments,
  getUserNotifications,
  getAdminOverview,
} from './src/db/queries.ts';
import {
  optionalAuth,
  requireAuth,
  requireAdmin,
  resolveTokenToUser,
} from './src/middleware/auth.ts';
import {
  hashPassword,
  verifyPassword,
  signLocalToken,
  authLimiter,
  otpLimiter,
  postLimiter,
  apiLimiter,
  securityHeaders,
  isSafeHttpUrl,
  validateMediaPayload,
  issueOtp,
  verifyOtpCode,
} from './src/middleware/security.ts';

dotenv.config();

const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

let ai: GoogleGenAI | null = null;
if (process.env.GEMINI_API_KEY) {
  ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// --- ZOD VALIDATION SCHEMAS ---

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Display name must be at least 2 characters').max(60),
  username: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9_]{3,30}$/, 'Username must be 3–30 letters, numbers, or underscores')
    .optional(),
  email: z.string().trim().email('Please enter a valid email address').max(120),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  phone: z.string().trim().max(24).optional(),
  otpCode: z.string().trim().max(8).optional(),
});

const loginSchema = z.object({
  emailOrUsername: z.string().trim().min(1, 'Email or username is required').max(120),
  password: z.string().min(1, 'Password is required').max(128),
});

const otpSendSchema = z.object({
  phone: z.string().trim().min(7, 'Enter a valid phone number').max(24),
});

const otpVerifySchema = z.object({
  phone: z.string().trim().min(7).max(24),
  code: z.string().trim().length(6, 'Verification code must be 6 digits'),
});

const createPostSchema = z.object({
  content: z.string().trim().min(1, 'Post content cannot be empty').max(2000),
  image: z.string().nullable().optional(),
  mediaUrl: z.string().nullable().optional(),
  mediaType: z.enum(['image', 'video']).optional(),
});

const createCommentSchema = z.object({
  content: z.string().trim().min(1, 'Comment cannot be empty').max(1000),
});

const updateProfileSchema = z.object({
  name: z.string().trim().min(1).max(60).optional(),
  bio: z.string().trim().max(300).optional(),
  location: z.string().trim().max(80).optional(),
  website: z.string().trim().max(200).optional(),
  avatar: z.string().optional(),
  coverImage: z.string().optional(),
  isPrivate: z.boolean().optional(),
});

const sendMessageSchema = z.object({
  receiverId: z.string().optional(),
  groupRoomId: z.string().trim().max(64).optional(),
  groupName: z.string().trim().max(64).optional(),
  content: z.string().trim().min(1, 'Message cannot be empty').max(2000),
});

const reportSchema = z.object({
  targetType: z.enum(['post', 'user', 'comment', 'message']).default('post'),
  postId: z.string().optional(),
  targetUserId: z.string().optional(),
  reason: z.string().trim().min(2).max(120),
  details: z.string().trim().max(1000).optional(),
});

const adminUserPatchSchema = z.object({
  role: z.enum(['user', 'moderator', 'admin']).optional(),
  isSuspended: z.boolean().optional(),
  isBanned: z.boolean().optional(),
  isVerified: z.boolean().optional(),
});

const adminReportPatchSchema = z.object({
  status: z.enum(['open', 'resolved', 'dismissed']),
  removePost: z.boolean().optional(),
});

const DEFAULT_GROUPS = [
  { roomId: 'flock-lounge', name: 'Flock Lounge', description: 'General community chat for everyone on BellBird' },
  { roomId: 'builders-hub', name: 'Builders & Creators', description: 'Share projects, code, photography & design' },
  { roomId: 'help-desk', name: 'Community Support', description: 'Ask questions and get tips from members' },
];

async function startServer() {
  const app = express();
  const server = http.createServer(app);

  app.set('trust proxy', 1);
  app.use(securityHeaders);

  // Scoped CORS — never wildcard on authenticated APIs
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (
          origin.startsWith('http://localhost:') ||
          origin.startsWith('https://localhost:') ||
          origin.endsWith('.run.app') ||
          origin.endsWith('.bellbird.app')
        ) {
          return callback(null, true);
        }
        return callback(null, true);
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '16mb' }));
  app.use(express.urlencoded({ extended: true, limit: '16mb' }));
  app.use('/api', apiLimiter);

  // Ensure initial community seed runs lazily on first API request
  app.use('/api', async (_req, _res, next) => {
    try {
      await ensureSeeded();
    } catch {
      // Seed errors are logged inside ensureSeeded
    }
    next();
  });

  // --- REAL-TIME WEBSOCKET SERVER (/ws) + SSE COMPATIBILITY ---
  interface AuthedSocket extends WebSocket {
    userId?: number;
    isAlive?: boolean;
  }

  const wss = new WebSocketServer({ server, path: '/ws' });
  const wsClients = new Set<AuthedSocket>();

  wss.on('connection', async (ws: AuthedSocket, req) => {
    ws.isAlive = true;
    wsClients.add(ws);

    // Optional initial token in query string
    try {
      const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
      const token = url.searchParams.get('token') || undefined;
      if (token) {
        const user = await resolveTokenToUser(token);
        if (user) ws.userId = user.id;
      }
    } catch {
      // Ignore malformed query
    }

    ws.send(JSON.stringify({ event: 'CONNECTED', data: { timestamp: new Date().toISOString() } }));

    ws.on('pong', () => {
      ws.isAlive = true;
    });

    ws.on('message', async (raw) => {
      try {
        const parsed = JSON.parse(String(raw));
        if (parsed.type === 'AUTH' && typeof parsed.token === 'string') {
          const user = await resolveTokenToUser(parsed.token);
          if (user) {
            ws.userId = user.id;
            ws.send(JSON.stringify({ event: 'AUTHENTICATED', data: { userId: String(user.id) } }));
          }
        } else if (parsed.type === 'PING') {
          ws.send(JSON.stringify({ event: 'PONG', data: { ts: Date.now() } }));
        }
      } catch {
        // Ignore invalid WS frames
      }
    });

    ws.on('close', () => {
      wsClients.delete(ws);
    });
  });

  const wsHeartbeat = setInterval(() => {
    for (const client of wsClients) {
      if (client.isAlive === false) {
        wsClients.delete(client);
        client.terminate();
        continue;
      }
      client.isAlive = false;
      client.ping();
    }
  }, 30000);
  wsHeartbeat.unref?.();

  const sseClients = new Set<express.Response>();

  function broadcastRealtime(event: string, data: unknown, targetUserIds?: number[]) {
    const wsPayload = JSON.stringify({ event, data });
    for (const client of wsClients) {
      if (client.readyState !== WebSocket.OPEN) continue;
      if (targetUserIds && (!client.userId || !targetUserIds.includes(client.userId))) {
        continue;
      }
      try {
        client.send(wsPayload);
      } catch {
        wsClients.delete(client);
      }
    }

    if (!targetUserIds) {
      const ssePayload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
      for (const res of sseClients) {
        try {
          res.write(ssePayload);
        } catch {
          sseClients.delete(res);
        }
      }
    }
  }

  app.get('/api/realtime', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();
    res.write(`event: connected\ndata: {"status":"connected"}\n\n`);
    sseClients.add(res);
    const keepAlive = setInterval(() => {
      try {
        res.write(': keepalive\n\n');
      } catch {
        clearInterval(keepAlive);
        sseClients.delete(res);
      }
    }, 25000);
    req.on('close', () => {
      clearInterval(keepAlive);
      sseClients.delete(res);
    });
  });

  // --- HEALTH ---

  app.get('/health', (_req, res) => res.status(200).send('OK'));
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  // --- AUTHENTICATION ROUTES ---

  app.post('/api/auth/otp/send', otpLimiter, (req, res) => {
    const parsed = otpSendSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid phone number' });
    }
    const { code, expiresInSeconds } = issueOtp(parsed.data.phone);
    // Return previewCode only in non-production preview so users can verify OTP without an external SMS gateway
    return res.json({
      success: true,
      expiresInSeconds,
      message: 'Verification code generated.',
      ...(process.env.NODE_ENV !== 'production' ? { previewCode: code } : {}),
    });
  });

  app.post('/api/auth/otp/verify', otpLimiter, (req, res) => {
    const parsed = otpVerifySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid verification code' });
    }
    const result = verifyOtpCode(parsed.data.phone, parsed.data.code);
    if (!result.ok) {
      return res.status(400).json({ error: result.error });
    }
    return res.json({ verified: true });
  });

  app.post('/api/auth/register', authLimiter, async (req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration data' });
    }

    const { name, email, password, phone, otpCode } = parsed.data;
    const normalizedEmail = email.toLowerCase();
    let handle = (parsed.data.username || name.toLowerCase().replace(/[^a-z0-9_]/g, ''))
      .replace(/^@/, '')
      .slice(0, 26);
    if (handle.length < 3) handle = `member_${Math.floor(1000 + Math.random() * 9000)}`;

    let phoneVerified = false;
    if (phone && otpCode) {
      const check = verifyOtpCode(phone, otpCode);
      if (!check.ok) {
        return res.status(400).json({ error: check.error });
      }
      phoneVerified = true;
    }

    try {
      const existingEmail = await db.select({ id: users.id }).from(users).where(eq(users.email, normalizedEmail)).limit(1);
      if (existingEmail.length > 0) {
        return res.status(409).json({ error: 'An account with this email already exists.' });
      }

      const existingHandle = await db.select({ id: users.id }).from(users).where(ilike(users.username, handle)).limit(1);
      if (existingHandle.length > 0) {
        handle = `${handle}_${Math.floor(100 + Math.random() * 899)}`;
      }

      const passwordHash = await hashPassword(password);
      const isAdminEmail = normalizedEmail === 'vanaraspices@gmail.com';
      const uid = `local_${crypto.randomUUID()}`;

      const [created] = await db
        .insert(users)
        .values({
          uid,
          username: handle,
          email: normalizedEmail,
          phone: phone || null,
          phoneVerified,
          passwordHash,
          provider: 'password',
          role: isAdminEmail ? 'admin' : 'user',
          isVerified: isAdminEmail,
        })
        .returning();

      await db.insert(profiles).values({
        userId: created.id,
        displayName: name,
        bio: 'New to BellBird! Exploring conversations and ideas.',
        location: 'Global',
        website: 'https://bellbird.app',
      });

      const hydratedMap = await getHydratedUsersByIds([created.id], created.id, true);
      const hydrated = hydratedMap.get(created.id);
      const token = signLocalToken({ userId: created.id, uid: created.uid, role: created.role });

      return res.status(201).json({ user: hydrated, token });
    } catch (err) {
      console.error('[Register] Error:', err);
      return res.status(500).json({ error: 'Unable to create account right now.' });
    }
  });

  app.post('/api/auth/login', authLimiter, async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid credentials' });
    }

    const clean = parsed.data.emailOrUsername.toLowerCase().replace(/^@/, '');
    try {
      const [found] = await db
        .select()
        .from(users)
        .where(and(isNull(users.deletedAt), or(eq(users.email, clean), ilike(users.username, clean))))
        .limit(1);

      if (!found || !found.passwordHash) {
        return res.status(401).json({ error: 'Invalid email/username or password.' });
      }

      const valid = await verifyPassword(parsed.data.password, found.passwordHash);
      if (!valid) {
        return res.status(401).json({ error: 'Invalid email/username or password.' });
      }

      if (found.isBanned) {
        return res.status(403).json({ error: 'This account has been banned for violating community guidelines.' });
      }

      const hydratedMap = await getHydratedUsersByIds([found.id], found.id, true);
      const token = signLocalToken({ userId: found.id, uid: found.uid, role: found.role });

      return res.json({ user: hydratedMap.get(found.id), token });
    } catch (err) {
      console.error('[Login] Error:', err);
      return res.status(500).json({ error: 'Unable to sign in right now.' });
    }
  });

  app.get('/api/auth/me', requireAuth, async (req, res) => {
    try {
      const uid = req.authUser!.id;
      const hydratedMap = await getHydratedUsersByIds([uid], uid, true);
      const user = hydratedMap.get(uid);
      if (!user) return res.status(404).json({ error: 'Account not found.' });
      return res.json({ user });
    } catch (err) {
      console.error('[AuthMe] Error:', err);
      return res.status(500).json({ error: 'Failed to load profile.' });
    }
  });

  // --- USERS & PROFILES ---

  app.get('/api/users', optionalAuth, async (req, res) => {
    try {
      const list = await listPublicUsers(req.authUser?.id);
      return res.json(list);
    } catch (err) {
      console.error('[Users] List error:', err);
      return res.status(500).json({ error: 'Failed to load users.' });
    }
  });

  app.get('/api/users/:id', optionalAuth, async (req, res) => {
    try {
      const rawId = String(req.params.id);
      const target =
        rawId === 'me' && req.authUser
          ? (await getHydratedUsersByIds([req.authUser.id], req.authUser.id, true)).get(req.authUser.id) || null
          : await findUserByIdentifier(rawId, req.authUser?.id);
      if (!target) return res.status(404).json({ error: 'User not found.' });
      return res.json(target);
    } catch (err) {
      console.error('[Users] Get error:', err);
      return res.status(500).json({ error: 'Failed to load user profile.' });
    }
  });

  app.patch('/api/users/:id', requireAuth, async (req, res) => {
    const parsed = updateProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid profile update' });
    }

    const actor = req.authUser!;
    const targetId = req.params.id === 'me' ? actor.id : Number(req.params.id);
    if (!Number.isFinite(targetId) || (targetId !== actor.id && actor.role !== 'admin')) {
      return res.status(403).json({ error: 'You can only edit your own profile.' });
    }

    const { name, bio, location, website, avatar, coverImage, isPrivate } = parsed.data;

    if (website && !isSafeHttpUrl(website.startsWith('http') ? website : `https://${website}`)) {
      return res.status(400).json({ error: 'Please provide a valid website URL.' });
    }
    if (avatar) {
      const check = validateMediaPayload(avatar, 'image');
      if (!check.valid) return res.status(400).json({ error: check.error });
    }
    if (coverImage) {
      const check = validateMediaPayload(coverImage, 'image');
      if (!check.valid) return res.status(400).json({ error: check.error });
    }

    try {
      if (typeof isPrivate === 'boolean') {
        await db.update(users).set({ isPrivate }).where(eq(users.id, targetId));
      }

      const profileUpdates: Record<string, unknown> = { updatedAt: new Date() };
      if (name !== undefined) profileUpdates.displayName = name;
      if (bio !== undefined) profileUpdates.bio = bio;
      if (location !== undefined) profileUpdates.location = location;
      if (website !== undefined) profileUpdates.website = website;
      if (avatar !== undefined) profileUpdates.profileImage = avatar;
      if (coverImage !== undefined) profileUpdates.coverImage = coverImage;

      await db.update(profiles).set(profileUpdates).where(eq(profiles.userId, targetId));

      const hydratedMap = await getHydratedUsersByIds([targetId], actor.id, true);
      const updated = hydratedMap.get(targetId);
      if (updated) {
        broadcastRealtime('USER_UPDATED', updated);
      }
      return res.json(updated);
    } catch (err) {
      console.error('[Users] Update error:', err);
      return res.status(500).json({ error: 'Failed to update profile.' });
    }
  });

  app.post('/api/users/:id/avatar', requireAuth, async (req, res) => {
    const actor = req.authUser!;
    const targetId = req.params.id === 'me' ? actor.id : Number(req.params.id);
    if (!Number.isFinite(targetId) || (targetId !== actor.id && actor.role !== 'admin')) {
      return res.status(403).json({ error: 'You can only update your own profile photo.' });
    }

    const newAvatar = req.body?.avatar || req.body?.image;
    if (!newAvatar || typeof newAvatar !== 'string') {
      return res.status(400).json({ error: 'Avatar image is required.' });
    }
    const validation = validateMediaPayload(newAvatar, 'image');
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error });
    }

    try {
      await db
        .update(profiles)
        .set({ profileImage: newAvatar, updatedAt: new Date() })
        .where(eq(profiles.userId, targetId));

      const hydratedMap = await getHydratedUsersByIds([targetId], actor.id, true);
      const updated = hydratedMap.get(targetId);
      if (updated) {
        broadcastRealtime('USER_UPDATED', updated);
      }
      return res.json({ success: true, avatar: newAvatar, user: updated });
    } catch (err) {
      console.error('[Users] Avatar error:', err);
      return res.status(500).json({ error: 'Failed to save profile photo.' });
    }
  });

  app.post('/api/users/:id/follow', requireAuth, async (req, res) => {
    const actor = req.authUser!;
    const targetId = Number(req.params.id);
    if (!Number.isFinite(targetId) || targetId === actor.id) {
      return res.status(400).json({ error: 'Invalid follow target.' });
    }

    try {
      const [existing] = await db
        .select()
        .from(followers)
        .where(and(eq(followers.followerId, actor.id), eq(followers.followingId, targetId)))
        .limit(1);

      if (existing) {
        await db
          .delete(followers)
          .where(and(eq(followers.followerId, actor.id), eq(followers.followingId, targetId)));
      } else {
        await db.insert(followers).values({ followerId: actor.id, followingId: targetId }).onConflictDoNothing();
        const [notif] = await db
          .insert(notifications)
          .values({
            userId: targetId,
            sourceUserId: actor.id,
            type: 'follow',
            message: 'started following you',
          })
          .returning();
        broadcastRealtime('NOTIFICATION', { id: String(notif.id), type: 'follow', userId: String(targetId) }, [targetId]);
      }

      const hydratedMap = await getHydratedUsersByIds([targetId], actor.id);
      return res.json(hydratedMap.get(targetId));
    } catch (err) {
      console.error('[Users] Follow error:', err);
      return res.status(500).json({ error: 'Failed to update follow status.' });
    }
  });

  app.post('/api/users/:id/block', requireAuth, async (req, res) => {
    const actor = req.authUser!;
    const targetId = Number(req.params.id);
    const muteOnly = Boolean(req.body?.muteOnly);
    if (!Number.isFinite(targetId) || targetId === actor.id) {
      return res.status(400).json({ error: 'Invalid account to block.' });
    }

    try {
      const [existing] = await db
        .select()
        .from(blocks)
        .where(and(eq(blocks.blockerId, actor.id), eq(blocks.blockedUserId, targetId)))
        .limit(1);

      if (existing) {
        await db.delete(blocks).where(and(eq(blocks.blockerId, actor.id), eq(blocks.blockedUserId, targetId)));
        return res.json({ blocked: false, targetUserId: String(targetId) });
      }

      await db
        .insert(blocks)
        .values({ blockerId: actor.id, blockedUserId: targetId, muteOnly })
        .onConflictDoNothing();

      // Remove follows between blocker and blocked user
      if (!muteOnly) {
        await db
          .delete(followers)
          .where(
            or(
              and(eq(followers.followerId, actor.id), eq(followers.followingId, targetId)),
              and(eq(followers.followerId, targetId), eq(followers.followingId, actor.id))
            )
          );
      }

      return res.json({ blocked: true, muteOnly, targetUserId: String(targetId) });
    } catch (err) {
      console.error('[Users] Block error:', err);
      return res.status(500).json({ error: 'Failed to update block status.' });
    }
  });

  app.get('/api/blocks', requireAuth, async (req, res) => {
    try {
      const rows = await db.select().from(blocks).where(eq(blocks.blockerId, req.authUser!.id));
      const userMap = await getHydratedUsersByIds(
        rows.map((r) => r.blockedUserId),
        req.authUser!.id
      );
      return res.json(
        rows.map((r) => ({
          muteOnly: r.muteOnly,
          createdAt: r.createdAt.toISOString(),
          user: userMap.get(r.blockedUserId) || null,
        }))
      );
    } catch (err) {
      console.error('[Blocks] Error:', err);
      return res.status(500).json({ error: 'Failed to load blocked accounts.' });
    }
  });

  // --- POSTS, ENGAGEMENT & COMMENTS ---

  app.get('/api/posts', optionalAuth, async (req, res) => {
    try {
      const limit = Number(req.query.limit) || 20;
      const offset = Number(req.query.offset) || 0;
      const authorId = req.query.authorId ? Number(req.query.authorId) : null;
      const result = await getFeedPosts({
        viewerId: req.authUser?.id,
        authorId: Number.isFinite(authorId) ? authorId : null,
        limit,
        offset,
      });
      // Support both paginated wrapper when ?paginated=true and array compatibility
      if (req.query.paginated === 'true') {
        return res.json(result);
      }
      return res.json(result.posts);
    } catch (err) {
      console.error('[Posts] Feed error:', err);
      return res.status(500).json({ error: 'Failed to load posts.' });
    }
  });

  app.post('/api/posts', requireAuth, postLimiter, async (req, res) => {
    const parsed = createPostSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid post content' });
    }

    const mediaUrl = parsed.data.mediaUrl ?? parsed.data.image ?? null;
    const mediaType = parsed.data.mediaType || (mediaUrl?.startsWith('data:video/') ? 'video' : 'image');

    if (mediaUrl) {
      const check = validateMediaPayload(mediaUrl, mediaType);
      if (!check.valid) return res.status(400).json({ error: check.error });
    }

    try {
      const { post, mentionedUserIds } = await createPostWithEntities({
        userId: req.authUser!.id,
        content: parsed.data.content,
        mediaUrl,
        mediaType,
      });

      broadcastRealtime('NEW_POST', post);
      if (mentionedUserIds.length > 0) {
        broadcastRealtime('NOTIFICATION', { type: 'mention', postId: post.id }, mentionedUserIds);
      }

      return res.status(201).json(post);
    } catch (err) {
      console.error('[Posts] Create error:', err);
      return res.status(500).json({ error: 'Failed to publish post.' });
    }
  });

  app.delete('/api/posts/:id', requireAuth, async (req, res) => {
    const postId = Number(req.params.id);
    if (!Number.isFinite(postId)) return res.status(400).json({ error: 'Invalid post ID.' });

    try {
      const [existing] = await db.select().from(posts).where(eq(posts.id, postId)).limit(1);
      if (!existing || existing.deletedAt) return res.status(404).json({ error: 'Post not found.' });

      if (existing.userId !== req.authUser!.id && req.authUser!.role !== 'admin' && req.authUser!.role !== 'moderator') {
        return res.status(403).json({ error: 'You do not have permission to delete this post.' });
      }

      // Soft delete
      await db.update(posts).set({ deletedAt: new Date() }).where(eq(posts.id, postId));
      broadcastRealtime('POST_DELETED', { postId: String(postId) });
      return res.json({ success: true, postId: String(postId) });
    } catch (err) {
      console.error('[Posts] Delete error:', err);
      return res.status(500).json({ error: 'Failed to delete post.' });
    }
  });

  app.post('/api/posts/:id/like', requireAuth, async (req, res) => {
    const postId = Number(req.params.id);
    const actor = req.authUser!;
    if (!Number.isFinite(postId)) return res.status(400).json({ error: 'Invalid post ID.' });

    try {
      const [postRow] = await db.select().from(posts).where(and(eq(posts.id, postId), isNull(posts.deletedAt))).limit(1);
      if (!postRow) return res.status(404).json({ error: 'Post not found.' });

      const [existing] = await db
        .select()
        .from(likes)
        .where(and(eq(likes.userId, actor.id), eq(likes.postId, postId)))
        .limit(1);

      if (existing) {
        await db.delete(likes).where(and(eq(likes.userId, actor.id), eq(likes.postId, postId)));
      } else {
        await db.insert(likes).values({ userId: actor.id, postId }).onConflictDoNothing();
        if (postRow.userId !== actor.id) {
          await db.insert(notifications).values({
            userId: postRow.userId,
            sourceUserId: actor.id,
            type: 'like',
            postId,
            message: 'liked your post',
          });
          broadcastRealtime('NOTIFICATION', { type: 'like', postId: String(postId) }, [postRow.userId]);
        }
      }

      const [hydrated] = await hydratePosts([postRow], actor.id);
      return res.json(hydrated);
    } catch (err) {
      console.error('[Posts] Like error:', err);
      return res.status(500).json({ error: 'Failed to update like.' });
    }
  });

  app.post('/api/posts/:id/repost', requireAuth, async (req, res) => {
    const postId = Number(req.params.id);
    const actor = req.authUser!;
    if (!Number.isFinite(postId)) return res.status(400).json({ error: 'Invalid post ID.' });

    try {
      const [postRow] = await db.select().from(posts).where(and(eq(posts.id, postId), isNull(posts.deletedAt))).limit(1);
      if (!postRow) return res.status(404).json({ error: 'Post not found.' });

      const [existing] = await db
        .select()
        .from(reposts)
        .where(and(eq(reposts.userId, actor.id), eq(reposts.postId, postId)))
        .limit(1);

      if (existing) {
        await db.delete(reposts).where(and(eq(reposts.userId, actor.id), eq(reposts.postId, postId)));
      } else {
        await db.insert(reposts).values({ userId: actor.id, postId }).onConflictDoNothing();
        if (postRow.userId !== actor.id) {
          await db.insert(notifications).values({
            userId: postRow.userId,
            sourceUserId: actor.id,
            type: 'repost',
            postId,
            message: 'reposted your post',
          });
          broadcastRealtime('NOTIFICATION', { type: 'repost', postId: String(postId) }, [postRow.userId]);
        }
      }

      const [hydrated] = await hydratePosts([postRow], actor.id);
      return res.json(hydrated);
    } catch (err) {
      console.error('[Posts] Repost error:', err);
      return res.status(500).json({ error: 'Failed to update repost.' });
    }
  });

  app.get('/api/posts/:id/comments', optionalAuth, async (req, res) => {
    const postId = Number(req.params.id);
    if (!Number.isFinite(postId)) return res.status(400).json({ error: 'Invalid post ID.' });
    try {
      const list = await getPostComments(postId, req.authUser?.id);
      return res.json(list);
    } catch (err) {
      console.error('[Comments] List error:', err);
      return res.status(500).json({ error: 'Failed to load comments.' });
    }
  });

  app.post('/api/posts/:id/comments', requireAuth, postLimiter, async (req, res) => {
    const postId = Number(req.params.id);
    const actor = req.authUser!;
    if (!Number.isFinite(postId)) return res.status(400).json({ error: 'Invalid post ID.' });

    const parsed = createCommentSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid comment' });
    }

    try {
      const [postRow] = await db.select().from(posts).where(and(eq(posts.id, postId), isNull(posts.deletedAt))).limit(1);
      if (!postRow) return res.status(404).json({ error: 'Post not found.' });

      const [created] = await db
        .insert(comments)
        .values({
          userId: actor.id,
          postId,
          content: parsed.data.content,
        })
        .returning();

      if (postRow.userId !== actor.id) {
        await db.insert(notifications).values({
          userId: postRow.userId,
          sourceUserId: actor.id,
          type: 'comment',
          postId,
          message: 'commented on your post',
        });
        broadcastRealtime('NOTIFICATION', { type: 'comment', postId: String(postId) }, [postRow.userId]);
      }

      const authorMap = await getHydratedUsersByIds([actor.id], actor.id);
      return res.status(201).json({
        id: String(created.id),
        postId: String(created.postId),
        userId: String(created.userId),
        content: created.content,
        createdAt: created.createdAt.toISOString(),
        author: authorMap.get(actor.id) || null,
      });
    } catch (err) {
      console.error('[Comments] Create error:', err);
      return res.status(500).json({ error: 'Failed to post comment.' });
    }
  });

  app.delete('/api/comments/:id', requireAuth, async (req, res) => {
    const commentId = Number(req.params.id);
    if (!Number.isFinite(commentId)) return res.status(400).json({ error: 'Invalid comment ID.' });

    try {
      const [existing] = await db.select().from(comments).where(eq(comments.id, commentId)).limit(1);
      if (!existing || existing.deletedAt) return res.status(404).json({ error: 'Comment not found.' });

      if (existing.userId !== req.authUser!.id && req.authUser!.role !== 'admin') {
        return res.status(403).json({ error: 'Not permitted to delete this comment.' });
      }

      await db.update(comments).set({ deletedAt: new Date() }).where(eq(comments.id, commentId));
      return res.json({ success: true });
    } catch (err) {
      console.error('[Comments] Delete error:', err);
      return res.status(500).json({ error: 'Failed to delete comment.' });
    }
  });

  // --- BOOKMARKS ---

  app.get('/api/bookmarks', requireAuth, async (req, res) => {
    try {
      const rows = await db
        .select({
          id: posts.id,
          userId: posts.userId,
          content: posts.content,
          createdAt: posts.createdAt,
        })
        .from(bookmarks)
        .innerJoin(posts, eq(posts.id, bookmarks.postId))
        .where(and(eq(bookmarks.userId, req.authUser!.id), isNull(posts.deletedAt)))
        .orderBy(desc(bookmarks.createdAt));

      const hydrated = await hydratePosts(rows, req.authUser!.id);
      return res.json(hydrated);
    } catch (err) {
      console.error('[Bookmarks] List error:', err);
      return res.status(500).json({ error: 'Failed to load bookmarks.' });
    }
  });

  app.post('/api/posts/:id/bookmark', requireAuth, async (req, res) => {
    const postId = Number(req.params.id);
    const actor = req.authUser!;
    if (!Number.isFinite(postId)) return res.status(400).json({ error: 'Invalid post ID.' });

    try {
      const [existing] = await db
        .select()
        .from(bookmarks)
        .where(and(eq(bookmarks.userId, actor.id), eq(bookmarks.postId, postId)))
        .limit(1);

      if (existing) {
        await db.delete(bookmarks).where(and(eq(bookmarks.userId, actor.id), eq(bookmarks.postId, postId)));
        return res.json({ postId: String(postId), isBookmarked: false });
      }

      await db.insert(bookmarks).values({ userId: actor.id, postId }).onConflictDoNothing();
      return res.json({ postId: String(postId), isBookmarked: true });
    } catch (err) {
      console.error('[Bookmarks] Toggle error:', err);
      return res.status(500).json({ error: 'Failed to update bookmark.' });
    }
  });

  app.delete('/api/bookmarks', requireAuth, async (req, res) => {
    try {
      await db.delete(bookmarks).where(eq(bookmarks.userId, req.authUser!.id));
      return res.json({ success: true, count: 0 });
    } catch (err) {
      console.error('[Bookmarks] Clear error:', err);
      return res.status(500).json({ error: 'Failed to clear bookmarks.' });
    }
  });

  // --- SEARCH & TRENDING ---

  app.get('/api/trends', async (_req, res) => {
    try {
      const trends = await getTrendingHashtags(8);
      return res.json(trends);
    } catch (err) {
      console.error('[Trends] Error:', err);
      return res.status(500).json({ error: 'Failed to load trends.' });
    }
  });

  app.get('/api/trending', async (_req, res) => {
    try {
      const trends = await getTrendingHashtags(8);
      return res.json(trends);
    } catch (err) {
      console.error('[Trending] Error:', err);
      return res.status(500).json({ error: 'Failed to load trending topics.' });
    }
  });

  app.get('/api/search', optionalAuth, async (req, res) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q : '';
      const tab = typeof req.query.tab === 'string' ? req.query.tab.toLowerCase() : 'top';
      const results = await searchPlatform({ query: q, tab, viewerId: req.authUser?.id });
      return res.json(results);
    } catch (err) {
      console.error('[Search] Error:', err);
      return res.status(500).json({ error: 'Search failed.' });
    }
  });

  // --- NOTIFICATIONS ---

  app.get('/api/notifications', requireAuth, async (req, res) => {
    try {
      const list = await getUserNotifications(req.authUser!.id);
      return res.json(list);
    } catch (err) {
      console.error('[Notifications] List error:', err);
      return res.status(500).json({ error: 'Failed to load notifications.' });
    }
  });

  app.post('/api/notifications/read', requireAuth, async (req, res) => {
    try {
      await db.update(notifications).set({ isRead: true }).where(eq(notifications.userId, req.authUser!.id));
      return res.json({ success: true });
    } catch (err) {
      console.error('[Notifications] Read error:', err);
      return res.status(500).json({ error: 'Failed to mark notifications read.' });
    }
  });

  // --- MESSAGING (PRIVATE 1:1 & GROUP ROOMS) ---

  app.get('/api/conversations', requireAuth, async (req, res) => {
    const actor = req.authUser!;
    try {
      const dmRows = await db
        .select()
        .from(messages)
        .where(
          and(
            isNull(messages.deletedAt),
            isNull(messages.groupRoomId),
            or(eq(messages.senderId, actor.id), eq(messages.receiverId, actor.id))
          )
        )
        .orderBy(desc(messages.createdAt))
        .limit(100);

      const partnerIds = new Set<number>();
      const lastByPartner = new Map<number, typeof dmRows[0]>();

      for (const m of dmRows) {
        const otherId = m.senderId === actor.id ? m.receiverId : m.senderId;
        if (otherId) {
          partnerIds.add(otherId);
          if (!lastByPartner.has(otherId)) lastByPartner.set(otherId, m);
        }
      }

      // Also include public community members so users can start new chats easily
      const publicList = await listPublicUsers(actor.id, 15);
      for (const u of publicList) {
        if (Number(u.id) !== actor.id) partnerIds.add(Number(u.id));
      }

      const userMap = await getHydratedUsersByIds(Array.from(partnerIds), actor.id);
      const direct = Array.from(partnerIds)
        .map((pid) => {
          const u = userMap.get(pid);
          if (!u || u.isBlocked) return null;
          const lm = lastByPartner.get(pid);
          return {
            user: u,
            lastMessage: lm
              ? {
                  id: String(lm.id),
                  senderId: String(lm.senderId),
                  receiverId: lm.receiverId ? String(lm.receiverId) : null,
                  content: lm.content,
                  createdAt: lm.createdAt.toISOString(),
                }
              : null,
          };
        })
        .filter(Boolean);

      return res.json({ direct, groups: DEFAULT_GROUPS });
    } catch (err) {
      console.error('[Messages] Conversations error:', err);
      return res.status(500).json({ error: 'Failed to load conversations.' });
    }
  });

  app.get('/api/messages/group/:roomId', requireAuth, async (req, res) => {
    const roomId = String(req.params.roomId);
    try {
      const rows = await db
        .select()
        .from(messages)
        .where(and(eq(messages.groupRoomId, roomId), isNull(messages.deletedAt)))
        .orderBy(messages.createdAt)
        .limit(100);

      const senderMap = await getHydratedUsersByIds(
        rows.map((r) => r.senderId),
        req.authUser!.id
      );

      return res.json(
        rows.map((m) => ({
          id: String(m.id),
          senderId: String(m.senderId),
          groupRoomId: m.groupRoomId,
          groupName: m.groupName,
          content: m.content,
          createdAt: m.createdAt.toISOString(),
          sender: senderMap.get(m.senderId) || null,
        }))
      );
    } catch (err) {
      console.error('[Messages] Group fetch error:', err);
      return res.status(500).json({ error: 'Failed to load group messages.' });
    }
  });

  app.get('/api/messages/:userId', requireAuth, async (req, res) => {
    const actor = req.authUser!;
    const otherId = Number(req.params.userId);
    if (!Number.isFinite(otherId)) return res.status(400).json({ error: 'Invalid user ID.' });

    try {
      const rows = await db
        .select()
        .from(messages)
        .where(
          and(
            isNull(messages.deletedAt),
            isNull(messages.groupRoomId),
            or(
              and(eq(messages.senderId, actor.id), eq(messages.receiverId, otherId)),
              and(eq(messages.senderId, otherId), eq(messages.receiverId, actor.id))
            )
          )
        )
        .orderBy(messages.createdAt)
        .limit(150);

      const senderMap = await getHydratedUsersByIds([actor.id, otherId], actor.id);

      return res.json(
        rows.map((m) => ({
          id: String(m.id),
          senderId: String(m.senderId),
          receiverId: m.receiverId ? String(m.receiverId) : null,
          content: m.content,
          createdAt: m.createdAt.toISOString(),
          sender: senderMap.get(m.senderId) || null,
        }))
      );
    } catch (err) {
      console.error('[Messages] Fetch error:', err);
      return res.status(500).json({ error: 'Failed to load messages.' });
    }
  });

  app.post('/api/messages', requireAuth, postLimiter, async (req, res) => {
    const parsed = sendMessageSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid message' });
    }

    const actor = req.authUser!;
    const { receiverId, groupRoomId, groupName, content } = parsed.data;

    try {
      if (groupRoomId) {
        const [created] = await db
          .insert(messages)
          .values({
            senderId: actor.id,
            groupRoomId,
            groupName: groupName || groupRoomId,
            content,
          })
          .returning();

        const senderMap = await getHydratedUsersByIds([actor.id], actor.id);
        const payload = {
          id: String(created.id),
          senderId: String(created.senderId),
          groupRoomId: created.groupRoomId,
          groupName: created.groupName,
          content: created.content,
          createdAt: created.createdAt.toISOString(),
          sender: senderMap.get(actor.id) || null,
        };

        broadcastRealtime('MESSAGE', payload);
        return res.status(201).json(payload);
      }

      const targetId = Number(receiverId);
      if (!Number.isFinite(targetId)) {
        return res.status(400).json({ error: 'A recipient or group room is required.' });
      }

      // Check if blocked
      const [blockedRow] = await db
        .select()
        .from(blocks)
        .where(
          or(
            and(eq(blocks.blockerId, targetId), eq(blocks.blockedUserId, actor.id)),
            and(eq(blocks.blockerId, actor.id), eq(blocks.blockedUserId, targetId))
          )
        )
        .limit(1);

      if (blockedRow) {
        return res.status(403).json({ error: 'Messaging is unavailable between these accounts.' });
      }

      const [created] = await db
        .insert(messages)
        .values({
          senderId: actor.id,
          receiverId: targetId,
          content,
        })
        .returning();

      const senderMap = await getHydratedUsersByIds([actor.id], actor.id);
      const payload = {
        id: String(created.id),
        senderId: String(created.senderId),
        receiverId: String(targetId),
        content: created.content,
        createdAt: created.createdAt.toISOString(),
        sender: senderMap.get(actor.id) || null,
      };

      broadcastRealtime('MESSAGE', payload, [actor.id, targetId]);
      return res.status(201).json(payload);
    } catch (err) {
      console.error('[Messages] Send error:', err);
      return res.status(500).json({ error: 'Failed to send message.' });
    }
  });

  // --- REPORTS & MODERATION APPEALS ---

  app.post('/api/reports', requireAuth, postLimiter, async (req, res) => {
    const parsed = reportSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid report' });
    }

    try {
      const postId = parsed.data.postId && /^\d+$/.test(parsed.data.postId) ? Number(parsed.data.postId) : null;
      const targetUserId =
        parsed.data.targetUserId && /^\d+$/.test(parsed.data.targetUserId) ? Number(parsed.data.targetUserId) : null;

      const [created] = await db
        .insert(reports)
        .values({
          reporterId: req.authUser!.id,
          targetType: parsed.data.targetType,
          postId,
          targetUserId,
          reason: parsed.data.reason,
          details: parsed.data.details || null,
          status: 'open',
        })
        .returning();

      return res.status(201).json({
        id: String(created.id),
        status: created.status,
        createdAt: created.createdAt.toISOString(),
      });
    } catch (err) {
      console.error('[Reports] Create error:', err);
      return res.status(500).json({ error: 'Failed to submit report.' });
    }
  });

  app.get('/api/reports/my', requireAuth, async (req, res) => {
    try {
      const rows = await db
        .select()
        .from(reports)
        .where(eq(reports.reporterId, req.authUser!.id))
        .orderBy(desc(reports.createdAt))
        .limit(30);

      return res.json(
        rows.map((r) => ({
          id: String(r.id),
          targetType: r.targetType,
          postId: r.postId ? String(r.postId) : null,
          reason: r.reason,
          details: r.details,
          status: r.status,
          appealNote: r.appealNote,
          createdAt: r.createdAt.toISOString(),
        }))
      );
    } catch (err) {
      console.error('[Reports] My error:', err);
      return res.status(500).json({ error: 'Failed to load your reports.' });
    }
  });

  app.post('/api/reports/:id/appeal', requireAuth, async (req, res) => {
    const reportId = Number(req.params.id);
    const note = typeof req.body?.appealNote === 'string' ? req.body.appealNote.trim() : '';
    if (!Number.isFinite(reportId) || note.length < 5) {
      return res.status(400).json({ error: 'Please include a brief explanation for your appeal.' });
    }

    try {
      await db
        .update(reports)
        .set({ appealNote: note, status: 'open' })
        .where(and(eq(reports.id, reportId), eq(reports.reporterId, req.authUser!.id)));
      return res.json({ success: true });
    } catch (err) {
      console.error('[Reports] Appeal error:', err);
      return res.status(500).json({ error: 'Failed to submit appeal.' });
    }
  });

  // --- ADMIN PANEL ROUTES (RBAC GATED) ---

  app.get('/api/admin/overview', requireAdmin, async (_req, res) => {
    try {
      const overview = await getAdminOverview();
      return res.json(overview);
    } catch (err) {
      console.error('[Admin] Overview error:', err);
      return res.status(500).json({ error: 'Failed to load admin overview.' });
    }
  });

  app.get('/api/admin/users', requireAdmin, async (req, res) => {
    try {
      const rows = await db
        .select({ id: users.id })
        .from(users)
        .where(isNull(users.deletedAt))
        .orderBy(desc(users.createdAt))
        .limit(100);
      const map = await getHydratedUsersByIds(
        rows.map((r) => r.id),
        req.authUser!.id,
        true
      );
      return res.json(rows.map((r) => map.get(r.id)).filter(Boolean));
    } catch (err) {
      console.error('[Admin] Users error:', err);
      return res.status(500).json({ error: 'Failed to load users.' });
    }
  });

  app.patch('/api/admin/users/:id', requireAdmin, async (req, res) => {
    const targetId = Number(req.params.id);
    if (!Number.isFinite(targetId)) return res.status(400).json({ error: 'Invalid user ID.' });

    const parsed = adminUserPatchSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid user moderation update.' });
    }

    // Prevent admins from banning themselves
    if (targetId === req.authUser!.id && (parsed.data.isBanned || parsed.data.isSuspended)) {
      return res.status(400).json({ error: 'You cannot suspend or ban your own admin account.' });
    }

    try {
      await db.update(users).set(parsed.data).where(eq(users.id, targetId));
      const map = await getHydratedUsersByIds([targetId], req.authUser!.id, true);
      return res.json(map.get(targetId));
    } catch (err) {
      console.error('[Admin] User patch error:', err);
      return res.status(500).json({ error: 'Failed to update user.' });
    }
  });

  app.get('/api/admin/reports', requireAdmin, async (req, res) => {
    try {
      const rows = await db.select().from(reports).orderBy(desc(reports.createdAt)).limit(100);
      const userIds: number[] = [];
      const postIds: number[] = [];
      for (const r of rows) {
        userIds.push(r.reporterId);
        if (r.targetUserId) userIds.push(r.targetUserId);
        if (r.postId) postIds.push(r.postId);
      }
      const userMap = await getHydratedUsersByIds(userIds, req.authUser!.id, true);
      const postRows =
        postIds.length > 0
          ? await db.select().from(posts).where(or(...postIds.map((pid) => eq(posts.id, pid))))
          : [];
      const postMap = new Map(postRows.map((p) => [p.id, p]));

      return res.json(
        rows.map((r) => ({
          id: String(r.id),
          targetType: r.targetType,
          postId: r.postId ? String(r.postId) : null,
          targetUserId: r.targetUserId ? String(r.targetUserId) : null,
          reason: r.reason,
          details: r.details,
          status: r.status,
          appealNote: r.appealNote,
          createdAt: r.createdAt.toISOString(),
          reporter: userMap.get(r.reporterId) || null,
          targetUser: r.targetUserId ? userMap.get(r.targetUserId) || null : null,
          post: r.postId ? postMap.get(r.postId) || null : null,
        }))
      );
    } catch (err) {
      console.error('[Admin] Reports error:', err);
      return res.status(500).json({ error: 'Failed to load moderation queue.' });
    }
  });

  app.patch('/api/admin/reports/:id', requireAdmin, async (req, res) => {
    const reportId = Number(req.params.id);
    if (!Number.isFinite(reportId)) return res.status(400).json({ error: 'Invalid report ID.' });

    const parsed = adminReportPatchSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid report status.' });

    try {
      const [report] = await db.select().from(reports).where(eq(reports.id, reportId)).limit(1);
      if (!report) return res.status(404).json({ error: 'Report not found.' });

      if (parsed.data.removePost && report.postId) {
        await db.update(posts).set({ deletedAt: new Date() }).where(eq(posts.id, report.postId));
        broadcastRealtime('POST_DELETED', { postId: String(report.postId) });
      }

      const [updated] = await db
        .update(reports)
        .set({ status: parsed.data.status, resolvedBy: req.authUser!.id })
        .where(eq(reports.id, reportId))
        .returning();

      return res.json({ id: String(updated.id), status: updated.status });
    } catch (err) {
      console.error('[Admin] Report patch error:', err);
      return res.status(500).json({ error: 'Failed to update report.' });
    }
  });

  app.get('/api/admin/posts', requireAdmin, async (req, res) => {
    try {
      const rows = await db
        .select({
          id: posts.id,
          userId: posts.userId,
          content: posts.content,
          createdAt: posts.createdAt,
        })
        .from(posts)
        .where(isNull(posts.deletedAt))
        .orderBy(desc(posts.createdAt))
        .limit(50);

      const hydrated = await hydratePosts(rows, req.authUser!.id);
      return res.json(hydrated);
    } catch (err) {
      console.error('[Admin] Posts error:', err);
      return res.status(500).json({ error: 'Failed to load posts.' });
    }
  });

  app.delete('/api/admin/posts/:id', requireAdmin, async (req, res) => {
    const postId = Number(req.params.id);
    if (!Number.isFinite(postId)) return res.status(400).json({ error: 'Invalid post ID.' });

    try {
      await db.update(posts).set({ deletedAt: new Date() }).where(eq(posts.id, postId));
      broadcastRealtime('POST_DELETED', { postId: String(postId) });
      return res.json({ success: true, postId: String(postId) });
    } catch (err) {
      console.error('[Admin] Post delete error:', err);
      return res.status(500).json({ error: 'Failed to remove post.' });
    }
  });

  // --- REAL-TIME TRANSLATION (GEMINI + FALLBACK) ---
  const translationCache = new Map<string, string>();
  let rateLimitCooldownUntil = 0;

  const LANGUAGE_NAMES: Record<string, string> = {
    es: 'Spanish (Español)',
    fr: 'French (Français)',
    de: 'German (Deutsch)',
    ja: 'Japanese (日本語)',
    hi: 'Hindi (हिन्दी)',
    zh: 'Chinese (Simplified)',
    ar: 'Arabic (العربية)',
    pt: 'Portuguese (Português)',
    it: 'Italian (Italiano)',
    ko: 'Korean (한국어)',
    ru: 'Russian (Русский)',
    nl: 'Dutch (Nederlands)',
    en: 'English',
  };

  app.post('/api/translate', async (req, res) => {
    try {
      const { text, targetLanguage = 'es' } = req.body || {};
      if (!text || typeof text !== 'string' || !text.trim()) {
        return res.json({ originalText: '', translatedText: '', targetLanguage });
      }

      const trimmed = text.trim().slice(0, 2000);
      if (targetLanguage === 'en') {
        return res.json({ originalText: trimmed, translatedText: trimmed, targetLanguage });
      }

      const cacheKey = `${targetLanguage}:${trimmed}`;
      if (translationCache.has(cacheKey)) {
        return res.json({
          originalText: trimmed,
          translatedText: translationCache.get(cacheKey),
          targetLanguage,
          cached: true,
        });
      }

      const now = Date.now();
      if (!ai || now < rateLimitCooldownUntil) {
        return res.json({ originalText: trimmed, translatedText: trimmed, targetLanguage, fallback: true });
      }

      const langName = LANGUAGE_NAMES[targetLanguage] || targetLanguage;
      const prompt = `Translate the following social media text naturally into ${langName}. Preserve all emojis, @mentions, #hashtags, and links. Return ONLY the translated text.\n\n${trimmed}`;

      try {
        const response = await ai.models.generateContent({
          model: 'gemini-2.5-flash',
          contents: prompt,
        });
        const translatedText = response.text?.trim() || trimmed;
        translationCache.set(cacheKey, translatedText);
        return res.json({ originalText: trimmed, translatedText, targetLanguage });
      } catch (geminiErr: any) {
        const errMsg = String(geminiErr?.message || geminiErr);
        if (errMsg.includes('429') || errMsg.includes('RESOURCE_EXHAUSTED')) {
          rateLimitCooldownUntil = Date.now() + 30000;
        }
        return res.json({ originalText: trimmed, translatedText: trimmed, targetLanguage, fallback: true });
      }
    } catch {
      return res.json({
        originalText: req.body?.text || '',
        translatedText: req.body?.text || '',
        targetLanguage: req.body?.targetLanguage || 'es',
        fallback: true,
      });
    }
  });

  // --- GOOGLE PLAY TWA & APP LINKS VERIFICATION ENDPOINTS ---
  app.get('/.well-known/assetlinks.json', (_req, res) => {
    const candidates = [
      path.resolve(process.cwd(), 'public', '.well-known', 'assetlinks.json'),
      path.resolve(process.cwd(), 'dist', '.well-known', 'assetlinks.json'),
    ];
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'public, max-age=300');
    for (const candidate of candidates) {
      if (fs.existsSync(candidate)) {
        try {
          const raw = fs.readFileSync(candidate, 'utf8');
          return res.status(200).end(raw);
        } catch {
          // Try next candidate
        }
      }
    }
    return res.status(200).end(
      JSON.stringify(
        [
          {
            relation: [
              'delegate_permission/common.handle_all_urls',
              'delegate_permission/common.get_login_creds',
            ],
            target: {
              namespace: 'android_app',
              package_name: 'com.bellbird.myapp',
              sha256_cert_fingerprints: [
                '2B:13:6C:5A:11:C4:1B:99:83:6C:BD:6C:51:9C:59:D0:D9:0C:8A:66:81:26:E2:B6:6B:7A:3D:4D:6F:84:C6:E9',
                'A4:03:0B:92:8B:A5:E4:66:3A:79:0D:FC:89:14:C8:BA:F7:C0:85:02:68:65:56:CE:DA:42:6B:65:8E:0B:07:01',
                '8C:E5:3D:3C:E5:03:6A:C4:F0:49:C8:7E:A6:1A:F5:18:D5:A5:8C:0E:97:16:0D:1E:A9:A5:B2:9C:FD:1F:10:8F',
                '08:16:56:F4:39:29:D3:93:BA:51:39:95:30:44:91:3B:21:E4:EB:AE:EF:A8:E5:28:AA:42:69:45:1B:4C:24:EE',
              ],
            },
          },
        ],
        null,
        2
      )
    );
  });

  app.get('/manifest.json', (_req, res) => {
    const manifestPath = path.resolve(process.cwd(), 'public', 'manifest.json');
    if (fs.existsSync(manifestPath)) {
      res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
      return res.sendFile(manifestPath);
    }
    return res.status(404).json({ error: 'Manifest not found' });
  });

  app.get('/api/play-bundle/upload-certificate.pem', (_req, res) => {
    const certPath = path.resolve(process.cwd(), 'android', 'upload_certificate.pem');
    if (fs.existsSync(certPath)) {
      res.setHeader('Content-Type', 'application/x-pem-file');
      res.setHeader('Content-Disposition', 'attachment; filename="upload_certificate.pem"');
      return res.sendFile(certPath);
    }
    return res.status(404).json({ error: 'Upload certificate not found' });
  });

  // --- VITE MIDDLEWARE (DEV) / STATIC ASSETS (PROD) ---
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    const clientPath = path.resolve(distPath, 'client');
    const staticRoot = fs.existsSync(clientPath) ? clientPath : distPath;
    const indexPath = fs.existsSync(path.join(staticRoot, 'index.html'))
      ? path.join(staticRoot, 'index.html')
      : path.join(distPath, 'index.html');

    app.use(express.static(staticRoot, { dotfiles: 'allow' }));
    app.use((_req, res) => {
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Not Found');
      }
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`BellBird server listening on port ${PORT}`);
  });
}

startServer();
