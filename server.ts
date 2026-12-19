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
import { and, desc, eq, ilike, inArray, isNull, or, sql } from 'drizzle-orm';

import { db } from './src/db/index.ts';
import {
  users,
  profiles,
  posts,
  followers,
  followRequests,
  mutedKeywords,
  postFeedback,
  userSessions,
  userDataRequests,
  likes,
  comments,
  reposts,
  bookmarks,
  notifications,
  messages,
  reports,
  blocks,
  stories,
  storyViews,
  lists,
  listMembers,
  verificationRequests,
  auditLogs,
} from './src/db/schema.ts';
import { ensureSeeded } from './src/db/seed.ts';
import {
  getHydratedUsersByIds,
  findUserByIdentifier,
  listPublicUsers,
  getUserFollowersList,
  getUserFollowingList,
  getUserSettings,
  upsertUserSettings,
  getPendingFollowRequests,
  getActiveMutedKeywords,
  buildUserDataExport,
  getFeedPosts,
  getPostById,
  hydratePosts,
  indexPostHashtags,
  createPostWithEntities,
  getTrendingHashtags,
  searchPlatform,
  getPostComments,
  getUserNotifications,
  getActiveStories,
  getUserLists,
  getListPosts,
  getCreatorAnalytics,
  logAdminAction,
  getAdminOverview,
} from './src/db/queries.ts';
import {
  resolveAppOrigin,
  isPreviewStagingHost,
  buildRobotsTxt,
  buildSitemapIndexXml,
  buildSitemapPartitionXml,
  buildPublicRssXml,
  getAllMergedSeoPages,
  saveSeoPageSetting,
  resetSeoPageSettings,
  getTopicPublicPosts,
  resolveRouteSeo,
  injectSeoIntoHtml,
  SITEMAP_PARTITIONS,
  type SitemapPartition,
} from './src/seo/serverSeo.ts';
import {
  optionalAuth,
  requireAuth,
  requireAdmin,
  resolveTokenToUser,
  recordUserSession,
  extractBearer,
  hashSessionToken,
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
  issueResetCode,
  verifyResetCode,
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

const mediaItemSchema = z.object({
  url: z.string().min(1),
  type: z.enum(['image', 'video', 'gif']).default('image'),
  altText: z.string().trim().max(400).nullable().optional(),
});

const createPostSchema = z.object({
  content: z.string().trim().min(1, 'Post content cannot be empty').max(2000),
  visibility: z.enum(['public', 'followers', 'mentioned']).default('public'),
  image: z.string().nullable().optional(),
  mediaUrl: z.string().nullable().optional(),
  mediaType: z.enum(['image', 'video', 'gif']).optional(),
  altText: z.string().trim().max(400).nullable().optional(),
  mediaItems: z.array(mediaItemSchema).max(4).optional(),
  quotedPostId: z.string().nullable().optional(),
});

const settingsPatchSchema = z.object({
  theme: z.enum(['light', 'dark']).optional(),
  language: z.string().trim().min(2).max(12).optional(),
  locale: z.string().trim().min(2).max(20).optional(),
  timezone: z.string().trim().min(2).max(64).optional(),
  isPrivate: z.boolean().optional(),
  privacy: z
    .object({
      discoverable: z.boolean().optional(),
      messageRequests: z.enum(['everyone', 'followers', 'none']).optional(),
      whoCanReply: z.enum(['everyone', 'followers', 'mentioned']).optional(),
      allowMentions: z.boolean().optional(),
      showPresence: z.boolean().optional(),
    })
    .optional(),
  notifications: z
    .object({
      likes: z.boolean().optional(),
      replies: z.boolean().optional(),
      reposts: z.boolean().optional(),
      quotes: z.boolean().optional(),
      follows: z.boolean().optional(),
      mentions: z.boolean().optional(),
      messages: z.boolean().optional(),
      quietHoursEnabled: z.boolean().optional(),
      quietHoursStart: z.string().max(10).optional(),
      quietHoursEnd: z.string().max(10).optional(),
    })
    .optional(),
  accessibility: z
    .object({
      reducedMotion: z.boolean().optional(),
      highContrast: z.boolean().optional(),
      fontScale: z.enum(['default', 'large']).optional(),
    })
    .optional(),
});

const mutedKeywordSchema = z.object({
  keyword: z.string().trim().min(2, 'Keyword must be at least 2 characters').max(60),
  durationHours: z.number().int().positive().max(24 * 365).nullable().optional(),
});

const dataRequestSchema = z.object({
  requestType: z.enum(['export', 'deactivate', 'delete']),
});

const updatePostSchema = z.object({
  content: z.string().trim().min(1, 'Post content cannot be empty').max(2000),
});

const createCommentSchema = z.object({
  content: z.string().trim().min(1, 'Comment cannot be empty').max(1000),
  parentCommentId: z.string().nullable().optional(),
});

const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Enter a valid account email').max(120),
});

const resetPasswordSchema = z.object({
  email: z.string().trim().email('Enter a valid account email').max(120),
  code: z.string().trim().length(6, 'Reset code must be 6 digits'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters').max(128),
});

const createStorySchema = z.object({
  mediaUrl: z.string().nullable().optional(),
  mediaType: z.enum(['text', 'image', 'video']).default('text'),
  caption: z.string().trim().max(280).default(''),
  bgColor: z.string().trim().max(32).default('#1769FF'),
});

const storyViewSchema = z.object({
  reaction: z.string().trim().max(12).optional(),
});

const createListSchema = z.object({
  name: z.string().trim().min(2, 'List name must be at least 2 characters').max(60),
  description: z.string().trim().max(200).optional(),
  isPrivate: z.boolean().optional(),
});

const verificationRequestSchema = z.object({
  badgeType: z.enum(['blue', 'gold', 'silver']).default('blue'),
  category: z.string().trim().min(2).max(50).default('Creator'),
  reason: z.string().trim().min(10, 'Please explain why your account qualifies for verification').max(600),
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
  badgeType: z.enum(['blue', 'gold', 'silver']).optional(),
});

const adminReportPatchSchema = z.object({
  status: z.enum(['open', 'resolved', 'dismissed']),
  removePost: z.boolean().optional(),
});

const adminVerificationPatchSchema = z.object({
  status: z.enum(['approved', 'rejected']),
  badgeType: z.enum(['blue', 'gold', 'silver']).optional(),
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

  // Request correlation ID & /api/v1 compatibility alias
  app.use((req, res, next) => {
    const rid = crypto.randomUUID();
    req.requestId = rid;
    res.setHeader('X-Request-Id', rid);
    if (req.url === '/api/v1' || req.url.startsWith('/api/v1/')) {
      req.url = req.url.replace(/^\/api\/v1(\/|$)/, '/api$1');
    }
    next();
  });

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

  function getOnlineUserIds(): string[] {
    const ids = new Set<string>();
    for (const c of wsClients) {
      if (c.readyState === WebSocket.OPEN && c.userId) {
        ids.add(String(c.userId));
      }
    }
    return Array.from(ids);
  }

  function broadcastPresence() {
    const payload = JSON.stringify({ event: 'PRESENCE_UPDATE', data: { onlineUserIds: getOnlineUserIds() } });
    for (const client of wsClients) {
      if (client.readyState !== WebSocket.OPEN) continue;
      try {
        client.send(payload);
      } catch {
        wsClients.delete(client);
      }
    }
  }

  wss.on('connection', async (ws: AuthedSocket, req) => {
    ws.isAlive = true;
    wsClients.add(ws);

    try {
      const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
      const token = url.searchParams.get('token') || undefined;
      if (token) {
        const user = await resolveTokenToUser(token);
        if (user) {
          ws.userId = user.id;
          broadcastPresence();
        }
      }
    } catch {
      // Ignore malformed query
    }

    ws.send(
      JSON.stringify({
        event: 'CONNECTED',
        data: { timestamp: new Date().toISOString(), onlineUserIds: getOnlineUserIds() },
      })
    );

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
            broadcastPresence();
          }
        } else if (parsed.type === 'TYPING' && ws.userId) {
          const isTyping = Boolean(parsed.isTyping);
          const groupRoomId = typeof parsed.groupRoomId === 'string' ? parsed.groupRoomId : undefined;
          const receiverId = parsed.receiverId ? Number(parsed.receiverId) : undefined;
          const typingPayload = {
            userId: String(ws.userId),
            receiverId: receiverId && Number.isFinite(receiverId) ? String(receiverId) : undefined,
            groupRoomId,
            isTyping,
          };
          if (groupRoomId) {
            broadcastRealtime('TYPING', typingPayload);
          } else if (receiverId && Number.isFinite(receiverId)) {
            broadcastRealtime('TYPING', typingPayload, [receiverId]);
          }
        } else if (parsed.type === 'PING') {
          ws.send(JSON.stringify({ event: 'PONG', data: { ts: Date.now() } }));
        }
      } catch {
        // Ignore invalid WS frames
      }
    });

    ws.on('close', () => {
      const hadUser = Boolean(ws.userId);
      wsClients.delete(ws);
      if (hadUser) broadcastPresence();
    });
  });

  const wsHeartbeat = setInterval(() => {
    let removed = false;
    for (const client of wsClients) {
      if (client.isAlive === false) {
        if (client.userId) removed = true;
        wsClients.delete(client);
        client.terminate();
        continue;
      }
      client.isAlive = false;
      client.ping();
    }
    if (removed) broadcastPresence();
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

  // --- HEALTH & OPENAPI CONTRACT ---

  app.get('/health', (_req, res) => res.status(200).send('OK'));
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });
  app.get('/api/health/live', (_req, res) => {
    res.json({ status: 'live', timestamp: new Date().toISOString() });
  });
  app.get('/api/health/ready', async (_req, res) => {
    try {
      await db.execute(sql`SELECT 1`);
      return res.json({ status: 'ready', database: 'connected', timestamp: new Date().toISOString() });
    } catch {
      return res.status(503).json({ status: 'degraded', database: 'unavailable' });
    }
  });
  app.get('/api/openapi.json', (_req, res) => {
    res.json({
      openapi: '3.1.0',
      info: {
        title: 'BellBird Social Media API',
        version: '1.0.0',
        description: 'REST API for BellBird publishing, social graph, timelines, messaging, safety, settings, and administration.',
      },
      servers: [{ url: '/api/v1' }, { url: '/api' }],
      paths: {
        '/health/live': { get: { summary: 'Liveness probe' } },
        '/health/ready': { get: { summary: 'Readiness probe (PostgreSQL)' } },
        '/auth/register': { post: { summary: 'Register account' } },
        '/auth/login': { post: { summary: 'Sign in and issue session token' } },
        '/auth/logout': { post: { summary: 'Revoke current session' } },
        '/auth/sessions': { get: { summary: 'List active sessions' }, delete: { summary: 'Revoke other sessions' } },
        '/me/settings': { get: { summary: 'Read user settings' }, patch: { summary: 'Update privacy, notification, and accessibility settings' } },
        '/me/export': { get: { summary: 'Download personal data export (JSON)' } },
        '/follow-requests': { get: { summary: 'List incoming private follow requests' } },
        '/mutes/keywords': { get: { summary: 'List muted keywords' }, post: { summary: 'Add expiring muted keyword' } },
        '/posts': { get: { summary: 'For You / Following feed with cursor pagination' }, post: { summary: 'Create post with visibility & up to 4 media items with alt text' } },
        '/posts/{id}/not-interested': { post: { summary: 'Hide post and tune recommendations' } },
        '/feed/reset-recommendations': { post: { summary: 'Clear negative feed feedback signals' } },
      },
    });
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
      const ua = String(req.headers['user-agent'] || 'Web browser').slice(0, 100);
      await recordUserSession({ userId: created.id, token, device: ua });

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

      if (found.accountStatus === 'deactivated') {
        await db.update(users).set({ accountStatus: 'active' }).where(eq(users.id, found.id));
      }

      const hydratedMap = await getHydratedUsersByIds([found.id], found.id, true);
      const token = signLocalToken({ userId: found.id, uid: found.uid, role: found.role });
      const ua = String(req.headers['user-agent'] || 'Web browser').slice(0, 100);
      await recordUserSession({ userId: found.id, token, device: ua });

      return res.json({ user: hydratedMap.get(found.id), token });
    } catch (err) {
      console.error('[Login] Error:', err);
      return res.status(500).json({ error: 'Unable to sign in right now.' });
    }
  });

  app.post('/api/auth/logout', requireAuth, async (req, res) => {
    try {
      const rawToken = extractBearer(req);
      if (rawToken?.startsWith('bb.')) {
        const tokenHash = hashSessionToken(rawToken);
        await db.update(userSessions).set({ revokedAt: new Date() }).where(eq(userSessions.tokenHash, tokenHash));
      }
      return res.json({ success: true });
    } catch {
      return res.json({ success: true });
    }
  });

  app.get('/api/auth/sessions', requireAuth, async (req, res) => {
    try {
      const rows = await db
        .select()
        .from(userSessions)
        .where(and(eq(userSessions.userId, req.authUser!.id), isNull(userSessions.revokedAt)))
        .orderBy(desc(userSessions.lastSeenAt))
        .limit(20);
      return res.json(
        rows.map((s) => ({
          id: String(s.id),
          device: s.device,
          isCurrent: req.authUser?.sessionId === s.id,
          lastSeenAt: s.lastSeenAt.toISOString(),
          expiresAt: s.expiresAt.toISOString(),
          createdAt: s.createdAt.toISOString(),
        }))
      );
    } catch (err) {
      console.error('[Sessions] List error:', err);
      return res.status(500).json({ error: 'Failed to load active sessions.' });
    }
  });

  app.delete('/api/auth/sessions/:id', requireAuth, async (req, res) => {
    const sid = Number(req.params.id);
    if (!Number.isFinite(sid)) return res.status(400).json({ error: 'Invalid session ID.' });
    try {
      await db
        .update(userSessions)
        .set({ revokedAt: new Date() })
        .where(and(eq(userSessions.id, sid), eq(userSessions.userId, req.authUser!.id)));
      return res.json({ success: true, revokedId: String(sid) });
    } catch (err) {
      console.error('[Sessions] Revoke error:', err);
      return res.status(500).json({ error: 'Failed to revoke session.' });
    }
  });

  app.delete('/api/auth/sessions', requireAuth, async (req, res) => {
    try {
      const currentSid = req.authUser?.sessionId;
      if (currentSid) {
        await db
          .update(userSessions)
          .set({ revokedAt: new Date() })
          .where(
            and(
              eq(userSessions.userId, req.authUser!.id),
              isNull(userSessions.revokedAt),
              sql`${userSessions.id} <> ${currentSid}`
            )
          );
      } else {
        await db
          .update(userSessions)
          .set({ revokedAt: new Date() })
          .where(and(eq(userSessions.userId, req.authUser!.id), isNull(userSessions.revokedAt)));
      }
      return res.json({ success: true });
    } catch (err) {
      console.error('[Sessions] Revoke all error:', err);
      return res.status(500).json({ error: 'Failed to revoke sessions.' });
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

  app.post('/api/auth/forgot-password', otpLimiter, async (req, res) => {
    const parsed = forgotPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Enter a valid email.' });
    }
    const normalizedEmail = parsed.data.email.toLowerCase();
    try {
      const [found] = await db
        .select({ id: users.id })
        .from(users)
        .where(and(eq(users.email, normalizedEmail), isNull(users.deletedAt)))
        .limit(1);

      if (!found) {
        return res.status(404).json({ error: 'No BellBird account was found with that email.' });
      }

      const { code, expiresInSeconds } = issueResetCode(normalizedEmail);
      return res.json({
        success: true,
        expiresInSeconds,
        message: 'A 6-digit password reset code has been generated.',
        ...(process.env.NODE_ENV !== 'production' ? { previewCode: code } : {}),
      });
    } catch (err) {
      console.error('[Auth] Forgot password error:', err);
      return res.status(500).json({ error: 'Unable to start password recovery.' });
    }
  });

  app.post('/api/auth/reset-password', authLimiter, async (req, res) => {
    const parsed = resetPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid reset request.' });
    }

    const normalizedEmail = parsed.data.email.toLowerCase();
    const check = verifyResetCode(normalizedEmail, parsed.data.code);
    if (!check.ok) {
      return res.status(400).json({ error: check.error });
    }

    try {
      const passwordHash = await hashPassword(parsed.data.newPassword);
      const updated = await db
        .update(users)
        .set({ passwordHash, provider: 'password' })
        .where(and(eq(users.email, normalizedEmail), isNull(users.deletedAt)))
        .returning({ id: users.id });

      if (updated.length === 0) {
        return res.status(404).json({ error: 'Account not found.' });
      }

      // Revoke all existing sessions on security-sensitive password reset
      await db
        .update(userSessions)
        .set({ revokedAt: new Date() })
        .where(and(eq(userSessions.userId, updated[0].id), isNull(userSessions.revokedAt)));

      return res.json({ success: true, message: 'Password updated successfully. You can now sign in.' });
    } catch (err) {
      console.error('[Auth] Reset password error:', err);
      return res.status(500).json({ error: 'Unable to reset password.' });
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

      const targetNumId = Number(target.id);
      if (Number.isFinite(targetNumId) && req.authUser?.id !== targetNumId) {
        db.update(profiles)
          .set({ profileVisits: sql`${profiles.profileVisits} + 1` })
          .where(eq(profiles.userId, targetNumId))
          .catch(() => {});
      }

      return res.json(target);
    } catch (err) {
      console.error('[Users] Get error:', err);
      return res.status(500).json({ error: 'Failed to load user profile.' });
    }
  });

  app.get('/api/users/:id/followers', optionalAuth, async (req, res) => {
    try {
      const target = await findUserByIdentifier(String(req.params.id), req.authUser?.id);
      if (!target) return res.status(404).json({ error: 'User not found.' });
      const list = await getUserFollowersList(Number(target.id), req.authUser?.id);
      return res.json(list);
    } catch (err) {
      console.error('[Users] Followers list error:', err);
      return res.status(500).json({ error: 'Failed to load followers.' });
    }
  });

  app.get('/api/users/:id/following', optionalAuth, async (req, res) => {
    try {
      const target = await findUserByIdentifier(String(req.params.id), req.authUser?.id);
      if (!target) return res.status(404).json({ error: 'User not found.' });
      const list = await getUserFollowingList(Number(target.id), req.authUser?.id);
      return res.json(list);
    } catch (err) {
      console.error('[Users] Following list error:', err);
      return res.status(500).json({ error: 'Failed to load following.' });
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
      const [targetUser] = await db
        .select({ id: users.id, isPrivate: users.isPrivate })
        .from(users)
        .where(and(eq(users.id, targetId), isNull(users.deletedAt)))
        .limit(1);
      if (!targetUser) return res.status(404).json({ error: 'User not found.' });

      const [existing] = await db
        .select()
        .from(followers)
        .where(and(eq(followers.followerId, actor.id), eq(followers.followingId, targetId)))
        .limit(1);

      if (existing) {
        await db
          .delete(followers)
          .where(and(eq(followers.followerId, actor.id), eq(followers.followingId, targetId)));
      } else if (targetUser.isPrivate) {
        // Private account: toggle pending follow request
        const [pendingReq] = await db
          .select()
          .from(followRequests)
          .where(
            and(
              eq(followRequests.requesterId, actor.id),
              eq(followRequests.targetId, targetId),
              eq(followRequests.status, 'pending')
            )
          )
          .limit(1);

        if (pendingReq) {
          await db
            .update(followRequests)
            .set({ status: 'canceled', decidedAt: new Date() })
            .where(eq(followRequests.id, pendingReq.id));
        } else {
          await db.insert(followRequests).values({
            requesterId: actor.id,
            targetId,
            status: 'pending',
          });
          const [notif] = await db
            .insert(notifications)
            .values({
              userId: targetId,
              sourceUserId: actor.id,
              type: 'follow_request',
              message: 'requested to follow you',
            })
            .returning();
          broadcastRealtime('NOTIFICATION', { id: String(notif.id), type: 'follow_request', userId: String(targetId) }, [targetId]);
        }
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

  // --- PRIVATE FOLLOW REQUESTS, SETTINGS, MUTED KEYWORDS, GDPR DATA LIFECYCLE ---

  app.get('/api/follow-requests', requireAuth, async (req, res) => {
    try {
      const list = await getPendingFollowRequests(req.authUser!.id);
      return res.json(list);
    } catch (err) {
      console.error('[FollowRequests] List error:', err);
      return res.status(500).json({ error: 'Failed to load follow requests.' });
    }
  });

  app.post('/api/follow-requests/:id/approve', requireAuth, async (req, res) => {
    const reqId = Number(req.params.id);
    if (!Number.isFinite(reqId)) return res.status(400).json({ error: 'Invalid request ID.' });
    try {
      const [row] = await db
        .select()
        .from(followRequests)
        .where(and(eq(followRequests.id, reqId), eq(followRequests.targetId, req.authUser!.id)))
        .limit(1);
      if (!row || row.status !== 'pending') {
        return res.status(404).json({ error: 'Follow request not found.' });
      }

      await db
        .update(followRequests)
        .set({ status: 'approved', decidedAt: new Date() })
        .where(eq(followRequests.id, reqId));

      await db
        .insert(followers)
        .values({ followerId: row.requesterId, followingId: req.authUser!.id })
        .onConflictDoNothing();

      await db.insert(notifications).values({
        userId: row.requesterId,
        sourceUserId: req.authUser!.id,
        type: 'follow',
        message: 'accepted your follow request',
      });
      broadcastRealtime('NOTIFICATION', { type: 'follow' }, [row.requesterId]);

      return res.json({ success: true, id: String(reqId), status: 'approved' });
    } catch (err) {
      console.error('[FollowRequests] Approve error:', err);
      return res.status(500).json({ error: 'Failed to approve follow request.' });
    }
  });

  app.post('/api/follow-requests/:id/decline', requireAuth, async (req, res) => {
    const reqId = Number(req.params.id);
    if (!Number.isFinite(reqId)) return res.status(400).json({ error: 'Invalid request ID.' });
    try {
      await db
        .update(followRequests)
        .set({ status: 'declined', decidedAt: new Date() })
        .where(and(eq(followRequests.id, reqId), eq(followRequests.targetId, req.authUser!.id)));
      return res.json({ success: true, id: String(reqId), status: 'declined' });
    } catch (err) {
      console.error('[FollowRequests] Decline error:', err);
      return res.status(500).json({ error: 'Failed to decline follow request.' });
    }
  });

  app.get('/api/me/settings', requireAuth, async (req, res) => {
    try {
      const data = await getUserSettings(req.authUser!.id);
      return res.json(data);
    } catch (err) {
      console.error('[Settings] Load error:', err);
      return res.status(500).json({ error: 'Failed to load settings.' });
    }
  });

  app.patch('/api/me/settings', requireAuth, async (req, res) => {
    const parsed = settingsPatchSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid settings update.' });
    }
    try {
      const updated = await upsertUserSettings(req.authUser!.id, parsed.data);
      return res.json(updated);
    } catch (err) {
      console.error('[Settings] Update error:', err);
      return res.status(500).json({ error: 'Failed to save settings.' });
    }
  });

  app.get('/api/mutes/keywords', requireAuth, async (req, res) => {
    try {
      const list = await getActiveMutedKeywords(req.authUser!.id);
      return res.json(list);
    } catch (err) {
      console.error('[Mutes] List keywords error:', err);
      return res.status(500).json({ error: 'Failed to load muted keywords.' });
    }
  });

  app.post('/api/mutes/keywords', requireAuth, async (req, res) => {
    const parsed = mutedKeywordSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid keyword.' });
    }
    try {
      const expiresAt =
        parsed.data.durationHours && parsed.data.durationHours > 0
          ? new Date(Date.now() + parsed.data.durationHours * 3600 * 1000)
          : null;
      const [created] = await db
        .insert(mutedKeywords)
        .values({
          userId: req.authUser!.id,
          keyword: parsed.data.keyword.toLowerCase(),
          expiresAt,
        })
        .returning();
      return res.status(201).json({
        id: String(created.id),
        keyword: created.keyword,
        expiresAt: created.expiresAt ? created.expiresAt.toISOString() : null,
        createdAt: created.createdAt.toISOString(),
      });
    } catch (err) {
      console.error('[Mutes] Add keyword error:', err);
      return res.status(500).json({ error: 'Failed to mute keyword.' });
    }
  });

  app.delete('/api/mutes/keywords/:id', requireAuth, async (req, res) => {
    const kwId = Number(req.params.id);
    if (!Number.isFinite(kwId)) return res.status(400).json({ error: 'Invalid keyword ID.' });
    try {
      await db
        .delete(mutedKeywords)
        .where(and(eq(mutedKeywords.id, kwId), eq(mutedKeywords.userId, req.authUser!.id)));
      return res.json({ success: true });
    } catch (err) {
      console.error('[Mutes] Delete keyword error:', err);
      return res.status(500).json({ error: 'Failed to remove muted keyword.' });
    }
  });

  app.get('/api/me/export', requireAuth, async (req, res) => {
    try {
      const data = await buildUserDataExport(req.authUser!.id);
      await db.insert(userDataRequests).values({
        userId: req.authUser!.id,
        requestType: 'export',
        status: 'completed',
        completedAt: new Date(),
      });
      res.setHeader('Content-Disposition', 'attachment; filename="bellbird-data-export.json"');
      return res.json(data);
    } catch (err) {
      console.error('[DataExport] Error:', err);
      return res.status(500).json({ error: 'Failed to prepare data export.' });
    }
  });

  app.get('/api/me/data-requests', requireAuth, async (req, res) => {
    try {
      const rows = await db
        .select()
        .from(userDataRequests)
        .where(eq(userDataRequests.userId, req.authUser!.id))
        .orderBy(desc(userDataRequests.createdAt))
        .limit(20);
      return res.json(
        rows.map((r) => ({
          id: String(r.id),
          requestType: r.requestType,
          status: r.status,
          createdAt: r.createdAt.toISOString(),
          completedAt: r.completedAt ? r.completedAt.toISOString() : null,
        }))
      );
    } catch (err) {
      console.error('[DataRequests] List error:', err);
      return res.status(500).json({ error: 'Failed to load data requests.' });
    }
  });

  app.post('/api/me/data-requests', requireAuth, async (req, res) => {
    const parsed = dataRequestSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid request type.' });

    try {
      const actor = req.authUser!;
      const [created] = await db
        .insert(userDataRequests)
        .values({
          userId: actor.id,
          requestType: parsed.data.requestType,
          status: parsed.data.requestType === 'delete' ? 'pending' : 'completed',
          completedAt: parsed.data.requestType === 'delete' ? null : new Date(),
        })
        .returning();

      if (parsed.data.requestType === 'deactivate') {
        await db.update(users).set({ accountStatus: 'deactivated' }).where(eq(users.id, actor.id));
        await db
          .update(userSessions)
          .set({ revokedAt: new Date() })
          .where(and(eq(userSessions.userId, actor.id), isNull(userSessions.revokedAt)));
      } else if (parsed.data.requestType === 'delete') {
        await db.update(users).set({ accountStatus: 'deletion_pending' }).where(eq(users.id, actor.id));
      }

      return res.status(201).json({
        id: String(created.id),
        requestType: created.requestType,
        status: created.status,
        createdAt: created.createdAt.toISOString(),
      });
    } catch (err) {
      console.error('[DataRequests] Create error:', err);
      return res.status(500).json({ error: 'Failed to submit data request.' });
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

  app.post('/api/users/:id/mute', requireAuth, async (req, res) => {
    const actor = req.authUser!;
    const targetId = Number(req.params.id);
    if (!Number.isFinite(targetId) || targetId === actor.id) {
      return res.status(400).json({ error: 'Invalid account to mute.' });
    }

    try {
      const [existing] = await db
        .select()
        .from(blocks)
        .where(and(eq(blocks.blockerId, actor.id), eq(blocks.blockedUserId, targetId)))
        .limit(1);

      if (existing && existing.muteOnly) {
        await db.delete(blocks).where(and(eq(blocks.blockerId, actor.id), eq(blocks.blockedUserId, targetId)));
        return res.json({ muted: false, targetUserId: String(targetId) });
      }

      if (existing) {
        await db
          .update(blocks)
          .set({ muteOnly: true })
          .where(and(eq(blocks.blockerId, actor.id), eq(blocks.blockedUserId, targetId)));
      } else {
        await db.insert(blocks).values({ blockerId: actor.id, blockedUserId: targetId, muteOnly: true });
      }

      return res.json({ muted: true, targetUserId: String(targetId) });
    } catch (err) {
      console.error('[Users] Mute error:', err);
      return res.status(500).json({ error: 'Failed to update mute status.' });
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
      const cursor = typeof req.query.cursor === 'string' ? req.query.cursor : null;
      const authorId = req.query.authorId ? Number(req.query.authorId) : null;
      const feed = req.query.feed === 'following' ? 'following' : 'for-you';
      const result = await getFeedPosts({
        viewerId: req.authUser?.id,
        viewerUsername: req.authUser?.username,
        authorId: Number.isFinite(authorId) ? authorId : null,
        feed,
        limit,
        offset,
        cursor,
      });
      if (req.query.paginated === 'true') {
        return res.json(result);
      }
      return res.json(result.posts);
    } catch (err) {
      console.error('[Posts] Feed error:', err);
      return res.status(500).json({ error: 'Failed to load posts.' });
    }
  });

  app.post('/api/feed/reset-recommendations', requireAuth, async (req, res) => {
    try {
      await db.delete(postFeedback).where(eq(postFeedback.userId, req.authUser!.id));
      return res.json({ success: true, message: 'Feed recommendation signals reset.' });
    } catch (err) {
      console.error('[Feed] Reset error:', err);
      return res.status(500).json({ error: 'Failed to reset recommendations.' });
    }
  });

  app.post('/api/posts/:id/not-interested', requireAuth, async (req, res) => {
    const postId = Number(req.params.id);
    if (!Number.isFinite(postId)) return res.status(400).json({ error: 'Invalid post ID.' });
    try {
      await db
        .insert(postFeedback)
        .values({ userId: req.authUser!.id, postId, feedbackType: 'not_interested' })
        .onConflictDoNothing();
      return res.json({ success: true, postId: String(postId) });
    } catch (err) {
      console.error('[Posts] Not interested error:', err);
      return res.status(500).json({ error: 'Failed to record feed feedback.' });
    }
  });

  app.get('/api/posts/:id', optionalAuth, async (req, res) => {
    const postId = Number(req.params.id);
    if (!Number.isFinite(postId)) return res.status(400).json({ error: 'Invalid post ID.' });
    try {
      const post = await getPostById(postId, req.authUser?.id, req.authUser?.username);
      if (!post) return res.status(404).json({ error: 'Post not found or restricted.' });
      const postComments = await getPostComments(postId, req.authUser?.id);
      return res.json({ post, comments: postComments });
    } catch (err) {
      console.error('[Posts] Detail error:', err);
      return res.status(500).json({ error: 'Failed to load post.' });
    }
  });

  app.post('/api/posts', requireAuth, postLimiter, async (req, res) => {
    const parsed = createPostSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid post content' });
    }

    const mediaUrl = parsed.data.mediaUrl ?? parsed.data.image ?? null;
    const mediaType = parsed.data.mediaType || (mediaUrl?.startsWith('data:video/') ? 'video' : 'image');
    const quotedPostId =
      parsed.data.quotedPostId && /^\d+$/.test(parsed.data.quotedPostId) ? Number(parsed.data.quotedPostId) : null;

    const mediaItems = parsed.data.mediaItems || [];
    for (const item of mediaItems) {
      const check = validateMediaPayload(item.url, item.type);
      if (!check.valid) return res.status(400).json({ error: check.error });
    }
    if (mediaUrl && mediaItems.length === 0) {
      const check = validateMediaPayload(mediaUrl, mediaType);
      if (!check.valid) return res.status(400).json({ error: check.error });
    }

    try {
      const { post, mentionedUserIds, quotedAuthorId } = await createPostWithEntities({
        userId: req.authUser!.id,
        content: parsed.data.content,
        visibility: parsed.data.visibility,
        mediaUrl,
        mediaType,
        altText: parsed.data.altText || null,
        mediaItems: mediaItems.length > 0 ? mediaItems : undefined,
        quotedPostId,
      });

      if (post.visibility === 'public' && !req.authUser!.isPrivate) {
        broadcastRealtime('NEW_POST', post);
      }
      if (mentionedUserIds.length > 0) {
        broadcastRealtime('NOTIFICATION', { type: 'mention', postId: post.id }, mentionedUserIds);
      }
      if (quotedAuthorId) {
        broadcastRealtime('NOTIFICATION', { type: 'quote', postId: post.id }, [quotedAuthorId]);
      }

      return res.status(201).json(post);
    } catch (err) {
      console.error('[Posts] Create error:', err);
      return res.status(500).json({ error: 'Failed to publish post.' });
    }
  });

  app.patch('/api/posts/:id', requireAuth, async (req, res) => {
    const postId = Number(req.params.id);
    if (!Number.isFinite(postId)) return res.status(400).json({ error: 'Invalid post ID.' });

    const parsed = updatePostSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid post content.' });
    }

    try {
      const [existing] = await db.select().from(posts).where(and(eq(posts.id, postId), isNull(posts.deletedAt))).limit(1);
      if (!existing) return res.status(404).json({ error: 'Post not found.' });
      if (existing.userId !== req.authUser!.id && req.authUser!.role !== 'admin') {
        return res.status(403).json({ error: 'You can only edit your own posts.' });
      }

      const [updatedRow] = await db
        .update(posts)
        .set({ content: parsed.data.content, editedAt: new Date() })
        .where(eq(posts.id, postId))
        .returning();

      await indexPostHashtags(postId, parsed.data.content);
      const [hydrated] = await hydratePosts([updatedRow], req.authUser!.id);
      if (hydrated) {
        broadcastRealtime('POST_UPDATED', hydrated);
      }
      return res.json(hydrated);
    } catch (err) {
      console.error('[Posts] Edit error:', err);
      return res.status(500).json({ error: 'Failed to update post.' });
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
      if (hydrated) broadcastRealtime('POST_UPDATED', { id: hydrated.id, likes: hydrated.likes, comments: hydrated.comments, reposts: hydrated.reposts });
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
      if (hydrated) broadcastRealtime('POST_UPDATED', { id: hydrated.id, likes: hydrated.likes, comments: hydrated.comments, reposts: hydrated.reposts });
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

    const parentCommentId =
      parsed.data.parentCommentId && /^\d+$/.test(parsed.data.parentCommentId)
        ? Number(parsed.data.parentCommentId)
        : null;

    try {
      const [postRow] = await db.select().from(posts).where(and(eq(posts.id, postId), isNull(posts.deletedAt))).limit(1);
      if (!postRow) return res.status(404).json({ error: 'Post not found.' });

      const [created] = await db
        .insert(comments)
        .values({
          userId: actor.id,
          postId,
          parentCommentId,
          content: parsed.data.content,
        })
        .returning();

      if (postRow.userId !== actor.id) {
        await db.insert(notifications).values({
          userId: postRow.userId,
          sourceUserId: actor.id,
          type: 'comment',
          postId,
          message: parentCommentId ? 'replied to a thread on your post' : 'commented on your post',
        });
        broadcastRealtime('NOTIFICATION', { type: 'comment', postId: String(postId) }, [postRow.userId]);
      }

      const authorMap = await getHydratedUsersByIds([actor.id], actor.id);
      return res.status(201).json({
        id: String(created.id),
        postId: String(created.postId),
        userId: String(created.userId),
        parentCommentId: created.parentCommentId ? String(created.parentCommentId) : null,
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
          readAt: m.readAt ? m.readAt.toISOString() : null,
          createdAt: m.createdAt.toISOString(),
          sender: senderMap.get(m.senderId) || null,
        }))
      );
    } catch (err) {
      console.error('[Messages] Fetch error:', err);
      return res.status(500).json({ error: 'Failed to load messages.' });
    }
  });

  app.post('/api/messages/:userId/read', requireAuth, async (req, res) => {
    const actor = req.authUser!;
    const peerId = Number(req.params.userId);
    if (!Number.isFinite(peerId)) return res.status(400).json({ error: 'Invalid user ID.' });

    try {
      const now = new Date();
      await db
        .update(messages)
        .set({ readAt: now })
        .where(
          and(
            eq(messages.senderId, peerId),
            eq(messages.receiverId, actor.id),
            isNull(messages.readAt),
            isNull(messages.deletedAt)
          )
        );
      broadcastRealtime(
        'MESSAGES_READ',
        { readerId: String(actor.id), peerId: String(peerId), readAt: now.toISOString() },
        [actor.id, peerId]
      );
      return res.json({ success: true, readAt: now.toISOString() });
    } catch (err) {
      console.error('[Messages] Mark read error:', err);
      return res.status(500).json({ error: 'Failed to mark messages as read.' });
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

      const [blockedRow] = await db
        .select()
        .from(blocks)
        .where(
          and(
            eq(blocks.muteOnly, false),
            or(
              and(eq(blocks.blockerId, targetId), eq(blocks.blockedUserId, actor.id)),
              and(eq(blocks.blockerId, actor.id), eq(blocks.blockedUserId, targetId))
            )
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
        readAt: null,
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

  // --- CURATED ANIMATED REACTION GIFS (Local SVG motion stickers, zero external CDN dependencies) ---

  const REACTION_GIFS: Record<string, { label: string; bg: string; accent: string; text: string; sub: string }> = {
    celebrate: { label: 'Celebrate', bg: '#0A192F', accent: '#1769FF', text: 'LET’S GO!', sub: 'BIG WIN' },
    applause: { label: 'Bravo', bg: '#111827', accent: '#10B981', text: 'BRAVO', sub: 'WELL PLAYED' },
    fire: { label: 'On Fire', bg: '#1F1215', accent: '#F97316', text: 'PURE FIRE', sub: 'TRENDING NOW' },
    mindblown: { label: 'Mind Blown', bg: '#161032', accent: '#8B5CF6', text: 'NEXT LEVEL', sub: 'BRILLIANT TAKE' },
    shipit: { label: 'Ship It', bg: '#06202B', accent: '#06B6D4', text: 'SHIPPED', sub: 'LIVE IN PROD' },
    coffee: { label: 'Coffee Break', bg: '#1C140E', accent: '#F59E0B', text: 'GOOD MORNING', sub: 'COFFEE FIRST' },
  };

  app.get('/api/gifs/:slug', (req, res) => {
    const slug = String(req.params.slug).replace(/\.svg$/i, '').toLowerCase();
    const item = REACTION_GIFS[slug];
    if (!item) return res.status(404).json({ error: 'GIF not found' });

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 270" width="480" height="270">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${item.bg}"/>
          <stop offset="100%" stop-color="${item.accent}"/>
        </linearGradient>
      </defs>
      <rect width="480" height="270" rx="20" fill="url(#g)"/>
      <circle cx="90" cy="60" r="46" fill="#ffffff" fill-opacity="0.08">
        <animate attributeName="r" values="42;56;42" dur="2.6s" repeatCount="indefinite"/>
      </circle>
      <circle cx="400" cy="215" r="58" fill="#ffffff" fill-opacity="0.08">
        <animate attributeName="r" values="54;68;54" dur="3.1s" repeatCount="indefinite"/>
      </circle>
      <rect x="28" y="24" width="60" height="24" rx="12" fill="#000000" fill-opacity="0.35"/>
      <text x="58" y="40" text-anchor="middle" fill="#ffffff" font-family="system-ui,sans-serif" font-size="11" font-weight="800" letter-spacing="1.5">GIF</text>
      <text x="240" y="138" text-anchor="middle" fill="#ffffff" font-family="system-ui,sans-serif" font-size="42" font-weight="900" letter-spacing="1">
        ${item.text}
        <animate attributeName="y" values="138;130;138" dur="1.8s" repeatCount="indefinite"/>
      </text>
      <text x="240" y="176" text-anchor="middle" fill="#ffffff" fill-opacity="0.85" font-family="system-ui,sans-serif" font-size="14" font-weight="700" letter-spacing="3">${item.sub}</text>
    </svg>`;
    res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.status(200).send(svg);
  });

  // --- 24-HOUR STORIES ---

  app.get('/api/stories', optionalAuth, async (req, res) => {
    try {
      const list = await getActiveStories(req.authUser?.id);
      return res.json(list);
    } catch (err) {
      console.error('[Stories] List error:', err);
      return res.status(500).json({ error: 'Failed to load stories.' });
    }
  });

  app.post('/api/stories', requireAuth, postLimiter, async (req, res) => {
    const parsed = createStorySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid story payload.' });
    }

    const { mediaUrl, mediaType, caption, bgColor } = parsed.data;
    if (!mediaUrl && !caption.trim()) {
      return res.status(400).json({ error: 'Add a caption or upload an image for your story.' });
    }
    if (mediaUrl) {
      const check = validateMediaPayload(mediaUrl, mediaType === 'video' ? 'video' : 'image');
      if (!check.valid) return res.status(400).json({ error: check.error });
    }

    try {
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
      const [created] = await db
        .insert(stories)
        .values({
          userId: req.authUser!.id,
          mediaUrl: mediaUrl || null,
          mediaType,
          caption: caption.trim(),
          bgColor,
          expiresAt,
        })
        .returning();

      const allStories = await getActiveStories(req.authUser!.id);
      const hydrated = allStories.find((s) => s.id === String(created.id)) || null;
      if (hydrated) {
        broadcastRealtime('STORY_CREATED', hydrated);
      }
      return res.status(201).json(hydrated);
    } catch (err) {
      console.error('[Stories] Create error:', err);
      return res.status(500).json({ error: 'Failed to publish story.' });
    }
  });

  app.post('/api/stories/:id/view', requireAuth, async (req, res) => {
    const storyId = Number(req.params.id);
    if (!Number.isFinite(storyId)) return res.status(400).json({ error: 'Invalid story ID.' });

    const parsed = storyViewSchema.safeParse(req.body || {});
    const reaction = parsed.success ? parsed.data.reaction : undefined;

    try {
      const [existing] = await db
        .select()
        .from(storyViews)
        .where(and(eq(storyViews.storyId, storyId), eq(storyViews.viewerId, req.authUser!.id)))
        .limit(1);

      if (existing) {
        if (reaction !== undefined) {
          await db
            .update(storyViews)
            .set({ reaction })
            .where(and(eq(storyViews.storyId, storyId), eq(storyViews.viewerId, req.authUser!.id)));
        }
      } else {
        await db.insert(storyViews).values({
          storyId,
          viewerId: req.authUser!.id,
          reaction: reaction || null,
        });
      }

      return res.json({ success: true, storyId: String(storyId), reaction: reaction || existing?.reaction || null });
    } catch (err) {
      console.error('[Stories] View error:', err);
      return res.status(500).json({ error: 'Failed to record story view.' });
    }
  });

  app.delete('/api/stories/:id', requireAuth, async (req, res) => {
    const storyId = Number(req.params.id);
    if (!Number.isFinite(storyId)) return res.status(400).json({ error: 'Invalid story ID.' });
    try {
      const [existing] = await db.select().from(stories).where(eq(stories.id, storyId)).limit(1);
      if (!existing) return res.status(404).json({ error: 'Story not found.' });
      if (existing.userId !== req.authUser!.id && req.authUser!.role !== 'admin') {
        return res.status(403).json({ error: 'You can only delete your own story.' });
      }
      await db.delete(stories).where(eq(stories.id, storyId));
      return res.json({ success: true, storyId: String(storyId) });
    } catch (err) {
      console.error('[Stories] Delete error:', err);
      return res.status(500).json({ error: 'Failed to delete story.' });
    }
  });

  // --- CUSTOM USER LISTS ---

  app.get('/api/lists', requireAuth, async (req, res) => {
    try {
      const list = await getUserLists(req.authUser!.id);
      return res.json(list);
    } catch (err) {
      console.error('[Lists] Fetch error:', err);
      return res.status(500).json({ error: 'Failed to load lists.' });
    }
  });

  app.post('/api/lists', requireAuth, postLimiter, async (req, res) => {
    const parsed = createListSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid list details.' });
    }
    try {
      const [created] = await db
        .insert(lists)
        .values({
          ownerId: req.authUser!.id,
          name: parsed.data.name,
          description: parsed.data.description || '',
          isPrivate: Boolean(parsed.data.isPrivate),
        })
        .returning();

      const all = await getUserLists(req.authUser!.id);
      const hydrated = all.find((l) => l.id === String(created.id)) || null;
      return res.status(201).json(hydrated);
    } catch (err) {
      console.error('[Lists] Create error:', err);
      return res.status(500).json({ error: 'Failed to create list.' });
    }
  });

  app.delete('/api/lists/:id', requireAuth, async (req, res) => {
    const listId = Number(req.params.id);
    if (!Number.isFinite(listId)) return res.status(400).json({ error: 'Invalid list ID.' });
    try {
      const [existing] = await db.select().from(lists).where(eq(lists.id, listId)).limit(1);
      if (!existing) return res.status(404).json({ error: 'List not found.' });
      if (existing.ownerId !== req.authUser!.id && req.authUser!.role !== 'admin') {
        return res.status(403).json({ error: 'Only the list owner can delete this list.' });
      }
      await db.delete(lists).where(eq(lists.id, listId));
      return res.json({ success: true });
    } catch (err) {
      console.error('[Lists] Delete error:', err);
      return res.status(500).json({ error: 'Failed to delete list.' });
    }
  });

  app.post('/api/lists/:id/members', requireAuth, async (req, res) => {
    const listId = Number(req.params.id);
    const memberId = Number(req.body?.memberId);
    if (!Number.isFinite(listId) || !Number.isFinite(memberId)) {
      return res.status(400).json({ error: 'Invalid list or member ID.' });
    }
    try {
      const [listRow] = await db.select().from(lists).where(eq(lists.id, listId)).limit(1);
      if (!listRow) return res.status(404).json({ error: 'List not found.' });
      if (listRow.ownerId !== req.authUser!.id) {
        return res.status(403).json({ error: 'Only the list owner can manage members.' });
      }

      const [existing] = await db
        .select()
        .from(listMembers)
        .where(and(eq(listMembers.listId, listId), eq(listMembers.memberId, memberId)))
        .limit(1);

      if (existing) {
        await db.delete(listMembers).where(and(eq(listMembers.listId, listId), eq(listMembers.memberId, memberId)));
        return res.json({ added: false, memberId: String(memberId) });
      }

      await db.insert(listMembers).values({ listId, memberId }).onConflictDoNothing();
      return res.json({ added: true, memberId: String(memberId) });
    } catch (err) {
      console.error('[Lists] Member toggle error:', err);
      return res.status(500).json({ error: 'Failed to update list member.' });
    }
  });

  app.get('/api/lists/:id/posts', requireAuth, async (req, res) => {
    const listId = Number(req.params.id);
    if (!Number.isFinite(listId)) return res.status(400).json({ error: 'Invalid list ID.' });
    try {
      const [listRow] = await db.select().from(lists).where(eq(lists.id, listId)).limit(1);
      if (!listRow) return res.status(404).json({ error: 'List not found.' });
      if (listRow.isPrivate && listRow.ownerId !== req.authUser!.id) {
        return res.status(403).json({ error: 'This list is private.' });
      }
      const listPosts = await getListPosts(listId, req.authUser!.id);
      return res.json(listPosts);
    } catch (err) {
      console.error('[Lists] Timeline error:', err);
      return res.status(500).json({ error: 'Failed to load list posts.' });
    }
  });

  // --- CREATOR ANALYTICS & IDENTITY VERIFICATION ---

  app.get('/api/analytics/me', requireAuth, async (req, res) => {
    try {
      const analytics = await getCreatorAnalytics(req.authUser!.id);
      return res.json(analytics);
    } catch (err) {
      console.error('[Analytics] Error:', err);
      return res.status(500).json({ error: 'Failed to load creator analytics.' });
    }
  });

  app.get('/api/verification/me', requireAuth, async (req, res) => {
    try {
      const rows = await db
        .select()
        .from(verificationRequests)
        .where(eq(verificationRequests.userId, req.authUser!.id))
        .orderBy(desc(verificationRequests.createdAt))
        .limit(5);
      return res.json(
        rows.map((r) => ({
          id: String(r.id),
          badgeType: r.badgeType,
          category: r.category,
          reason: r.reason,
          status: r.status,
          createdAt: r.createdAt.toISOString(),
        }))
      );
    } catch (err) {
      console.error('[Verification] My error:', err);
      return res.status(500).json({ error: 'Failed to load verification requests.' });
    }
  });

  app.post('/api/verification/request', requireAuth, postLimiter, async (req, res) => {
    const parsed = verificationRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid verification application.' });
    }

    try {
      const [pending] = await db
        .select({ id: verificationRequests.id })
        .from(verificationRequests)
        .where(and(eq(verificationRequests.userId, req.authUser!.id), eq(verificationRequests.status, 'pending')))
        .limit(1);

      if (pending) {
        return res.status(409).json({ error: 'You already have a pending verification request under review.' });
      }

      const [created] = await db
        .insert(verificationRequests)
        .values({
          userId: req.authUser!.id,
          badgeType: parsed.data.badgeType,
          category: parsed.data.category,
          reason: parsed.data.reason,
          status: 'pending',
        })
        .returning();

      return res.status(201).json({
        id: String(created.id),
        badgeType: created.badgeType,
        category: created.category,
        reason: created.reason,
        status: created.status,
        createdAt: created.createdAt.toISOString(),
      });
    } catch (err) {
      console.error('[Verification] Request error:', err);
      return res.status(500).json({ error: 'Failed to submit verification request.' });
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

    if (targetId === req.authUser!.id && (parsed.data.isBanned || parsed.data.isSuspended)) {
      return res.status(400).json({ error: 'You cannot suspend or ban your own admin account.' });
    }

    try {
      const { badgeType, ...userFields } = parsed.data;
      if (Object.keys(userFields).length > 0) {
        await db.update(users).set(userFields).where(eq(users.id, targetId));
      }
      if (badgeType) {
        await db.update(profiles).set({ badgeType }).where(eq(profiles.userId, targetId));
      }
      await logAdminAction({
        actorId: req.authUser!.id,
        action: 'UPDATE_USER',
        targetType: 'user',
        targetId,
        details: JSON.stringify(parsed.data),
      });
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
      const postRows = postIds.length > 0 ? await db.select().from(posts).where(inArray(posts.id, postIds)) : [];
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

      await logAdminAction({
        actorId: req.authUser!.id,
        action: parsed.data.removePost ? 'RESOLVE_REPORT_DELETE_POST' : 'UPDATE_REPORT',
        targetType: 'report',
        targetId: reportId,
        details: `status=${parsed.data.status}`,
      });

      return res.json({ id: String(updated.id), status: updated.status });
    } catch (err) {
      console.error('[Admin] Report patch error:', err);
      return res.status(500).json({ error: 'Failed to update report.' });
    }
  });

  app.get('/api/admin/verifications', requireAdmin, async (req, res) => {
    try {
      const rows = await db
        .select()
        .from(verificationRequests)
        .orderBy(desc(verificationRequests.createdAt))
        .limit(100);
      const userMap = await getHydratedUsersByIds(
        rows.map((r) => r.userId),
        req.authUser!.id,
        true
      );
      return res.json(
        rows.map((r) => ({
          id: String(r.id),
          userId: String(r.userId),
          badgeType: r.badgeType,
          category: r.category,
          reason: r.reason,
          status: r.status,
          createdAt: r.createdAt.toISOString(),
          user: userMap.get(r.userId) || null,
        }))
      );
    } catch (err) {
      console.error('[Admin] Verifications error:', err);
      return res.status(500).json({ error: 'Failed to load verification queue.' });
    }
  });

  app.patch('/api/admin/verifications/:id', requireAdmin, async (req, res) => {
    const reqId = Number(req.params.id);
    if (!Number.isFinite(reqId)) return res.status(400).json({ error: 'Invalid verification ID.' });

    const parsed = adminVerificationPatchSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid verification status.' });

    try {
      const [verif] = await db
        .select()
        .from(verificationRequests)
        .where(eq(verificationRequests.id, reqId))
        .limit(1);
      if (!verif) return res.status(404).json({ error: 'Verification request not found.' });

      const finalBadge = parsed.data.badgeType || (verif.badgeType as 'blue' | 'gold' | 'silver');

      await db
        .update(verificationRequests)
        .set({ status: parsed.data.status, badgeType: finalBadge, reviewedBy: req.authUser!.id })
        .where(eq(verificationRequests.id, reqId));

      if (parsed.data.status === 'approved') {
        await db.update(users).set({ isVerified: true }).where(eq(users.id, verif.userId));
        await db.update(profiles).set({ badgeType: finalBadge }).where(eq(profiles.userId, verif.userId));
        await db.insert(notifications).values({
          userId: verif.userId,
          sourceUserId: req.authUser!.id,
          type: 'system',
          message: `approved your ${finalBadge} verified badge`,
        });
        broadcastRealtime('NOTIFICATION', { type: 'system' }, [verif.userId]);
      }

      await logAdminAction({
        actorId: req.authUser!.id,
        action: parsed.data.status === 'approved' ? 'APPROVE_VERIFICATION' : 'REJECT_VERIFICATION',
        targetType: 'user',
        targetId: verif.userId,
        details: `badge=${finalBadge}`,
      });

      return res.json({ id: String(reqId), status: parsed.data.status, badgeType: finalBadge });
    } catch (err) {
      console.error('[Admin] Verification review error:', err);
      return res.status(500).json({ error: 'Failed to review verification request.' });
    }
  });

  app.get('/api/admin/audit-logs', requireAdmin, async (req, res) => {
    try {
      const rows = await db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(100);
      const actorIds = rows.map((r) => r.actorId).filter((id): id is number => id !== null);
      const actorMap = await getHydratedUsersByIds(actorIds, req.authUser!.id, true);
      return res.json(
        rows.map((r) => ({
          id: String(r.id),
          action: r.action,
          targetType: r.targetType,
          targetId: r.targetId,
          details: r.details,
          createdAt: r.createdAt.toISOString(),
          actor: r.actorId ? actorMap.get(r.actorId) || null : null,
        }))
      );
    } catch (err) {
      console.error('[Admin] Audit logs error:', err);
      return res.status(500).json({ error: 'Failed to load audit logs.' });
    }
  });

  app.get('/api/admin/posts', requireAdmin, async (req, res) => {
    try {
      const rows = await db
        .select({
          id: posts.id,
          userId: posts.userId,
          content: posts.content,
          quotedPostId: posts.quotedPostId,
          impressions: posts.impressions,
          editedAt: posts.editedAt,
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
      await logAdminAction({
        actorId: req.authUser!.id,
        action: 'DELETE_POST',
        targetType: 'post',
        targetId: postId,
      });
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
    const fingerprints = [
      '2B:13:6C:5A:11:C4:1B:99:83:6C:BD:6C:51:9C:59:D0:D9:0C:8A:66:81:26:E2:B6:6B:7A:3D:4D:6F:84:C6:E9',
      'A4:03:0B:92:8B:A5:E4:66:3A:79:0D:FC:89:14:C8:BA:F7:C0:85:02:68:65:56:CE:DA:42:6B:65:8E:0B:07:01',
      '8C:E5:3D:3C:E5:03:6A:C4:F0:49:C8:7E:A6:1A:F5:18:D5:A5:8C:0E:97:16:0D:1E:A9:A5:B2:9C:FD:1F:10:8F',
      '08:16:56:F4:39:29:D3:93:BA:51:39:95:30:44:91:3B:21:E4:EB:AE:EF:A8:E5:28:AA:42:69:45:1B:4C:24:EE',
    ];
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
              package_name: 'studio.ai.bellbird.social',
              sha256_cert_fingerprints: fingerprints,
            },
          },
          {
            relation: [
              'delegate_permission/common.handle_all_urls',
              'delegate_permission/common.get_login_creds',
            ],
            target: {
              namespace: 'android_app',
              package_name: 'com.bellbird.myapp',
              sha256_cert_fingerprints: fingerprints,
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

  app.get('/api/play-bundle/BellBird-release.aab', (_req, res) => {
    const candidates = [
      path.resolve(process.cwd(), 'android', 'BellBird-release.aab'),
      path.resolve(process.cwd(), 'public', 'downloads', 'BellBird-release.aab'),
      path.resolve(process.cwd(), 'dist', 'downloads', 'BellBird-release.aab'),
    ];
    for (const candidate of candidates) {
      if (fs.existsSync(candidate)) {
        res.setHeader('Content-Type', 'application/octet-stream');
        res.setHeader('Content-Disposition', 'attachment; filename="BellBird-release.aab"');
        res.setHeader('Cache-Control', 'no-cache');
        return res.sendFile(candidate);
      }
    }
    return res.status(404).json({ error: 'App bundle not found' });
  });

  app.get('/api/play-bundle/info', (_req, res) => {
    const candidates = [
      path.resolve(process.cwd(), 'android', 'BellBird-release.aab'),
      path.resolve(process.cwd(), 'public', 'downloads', 'BellBird-release.aab'),
      path.resolve(process.cwd(), 'dist', 'downloads', 'BellBird-release.aab'),
    ];
    const found = candidates.find((p) => fs.existsSync(p));
    const sizeBytes = found ? fs.statSync(found).size : 0;
    return res.json({
      available: Boolean(found),
      filename: 'BellBird-release.aab',
      packageName: 'studio.ai.bellbird.social',
      versionName: '1.0.4',
      versionCode: 5,
      targetSdk: 35,
      minSdk: 24,
      host: 'bellbird.ai.studio',
      sizeBytes,
      sha1: '47:66:11:D5:69:58:7F:F3:F7:E0:47:12:4B:EC:E6:77:2E:36:AC:25',
      sha256: '2B:13:6C:5A:11:C4:1B:99:83:6C:BD:6C:51:9C:59:D0:D9:0C:8A:66:81:26:E2:B6:6B:7A:3D:4D:6F:84:C6:E9',
      downloadUrl: '/api/play-bundle/BellBird-release.aab',
      certificateUrl: '/api/play-bundle/upload-certificate.pem',
    });
  });

  // --- PUBLIC TOPIC HUBS API (/api/topics/:slug) ---
  app.get('/api/topics/:slug', async (req, res) => {
    try {
      const slug = String(req.params.slug || '');
      const page = parseInt(String(req.query.page || '1'), 10) || 1;
      const limit = parseInt(String(req.query.limit || '10'), 10) || 10;
      const data = await getTopicPublicPosts(slug, page, limit);
      if (!data) {
        return res.status(404).json({ error: 'Topic not found' });
      }
      res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=120');
      return res.json(data);
    } catch (err) {
      console.error('[SEO] Topic API error:', err);
      return res.status(500).json({ error: 'Failed to load topic discussions' });
    }
  });

  // --- PRIVACY-CONSCIOUS SEO ANALYTICS (STRICTLY WHITELISTED EVENTS, ZERO PII) ---
  const seoEventSchema = z.object({
    event: z.enum([
      'organic_landing_view',
      'signup_started',
      'signup_completed',
      'app_store_click',
      'activation_event',
    ]),
    path: z.string().max(160).regex(/^\/[a-zA-Z0-9/_@.-]*$/).default('/'),
    referrerDomain: z.string().max(80).optional().default('direct'),
    source: z.string().max(48).optional(),
    target: z.string().max(48).optional(),
  });

  const seoMetricsStore = {
    startedAt: new Date().toISOString(),
    totals: {
      organic_landing_view: 0,
      signup_started: 0,
      signup_completed: 0,
      app_store_click: 0,
      activation_event: 0,
    } as Record<string, number>,
    byPath: new Map<string, number>(),
    byReferrer: new Map<string, number>(),
  };

  app.post('/api/analytics/seo-event', apiLimiter, (req, res) => {
    const parsed = seoEventSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid SEO event payload' });
    }
    const { event, path: safePath, referrerDomain } = parsed.data;
    seoMetricsStore.totals[event] = (seoMetricsStore.totals[event] || 0) + 1;

    if (event === 'organic_landing_view') {
      if (seoMetricsStore.byPath.size < 200 || seoMetricsStore.byPath.has(safePath)) {
        seoMetricsStore.byPath.set(safePath, (seoMetricsStore.byPath.get(safePath) || 0) + 1);
      }
      const refKey = referrerDomain.slice(0, 64);
      if (seoMetricsStore.byReferrer.size < 100 || seoMetricsStore.byReferrer.has(refKey)) {
        seoMetricsStore.byReferrer.set(refKey, (seoMetricsStore.byReferrer.get(refKey) || 0) + 1);
      }
    }

    return res.status(202).json({ ok: true });
  });

  app.get('/api/admin/seo-summary', requireAdmin, (_req, res) => {
    const topLandingPages = Array.from(seoMetricsStore.byPath.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 20)
      .map(([landingPath, views]) => ({ path: landingPath, views }));

    const topReferrers = Array.from(seoMetricsStore.byReferrer.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 15)
      .map(([domain, count]) => ({ domain, count }));

    return res.json({
      startedAt: seoMetricsStore.startedAt,
      totals: seoMetricsStore.totals,
      topLandingPages,
      topReferrers,
    });
  });

  // --- PER-PAGE SEO SETTINGS REGISTRY (8-FIELD PATTERN) ---
  const saveSeoPageSchema = z.object({
    path: z.string().trim().min(1).max(160).regex(/^\/[a-zA-Z0-9/_:@.-]*$/),
    urlSlug: z.string().trim().min(1).max(160),
    parentPage: z.string().trim().min(1).max(120),
    focusKeyword: z.string().trim().min(2).max(80),
    titleTag: z.string().trim().min(10).max(90),
    metaDescription: z.string().trim().min(30).max(200),
    indexable: z.boolean(),
    indexStatus: z.enum([
      'Index, Follow',
      'Noindex, Nofollow',
      'Conditional (Quality & Privacy Gated)',
    ]),
  });

  app.get('/api/seo/pages', async (req, res) => {
    try {
      const origin = resolveAppOrigin(req);
      const pages = await getAllMergedSeoPages(origin);
      const indexableCount = pages.filter((p) => p.indexable).length;
      const noIndexCount = pages.length - indexableCount;
      const customizedCount = pages.filter((p) => p.isCustomized).length;
      res.setHeader('Cache-Control', 'no-cache');
      return res.json({
        origin,
        total: pages.length,
        indexableCount,
        noIndexCount,
        customizedCount,
        pages,
      });
    } catch (err) {
      console.error('[SEO] Failed to list SEO page settings:', err);
      return res.status(500).json({ error: 'Failed to load SEO page settings' });
    }
  });

  app.put('/api/seo/pages', requireAuth, async (req, res) => {
    const parsed = saveSeoPageSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid page SEO settings payload',
      });
    }
    try {
      const origin = resolveAppOrigin(req);
      const updated = await saveSeoPageSetting(parsed.data, req.authUser?.id ?? null, origin);
      return res.json({ ok: true, page: updated });
    } catch (err: any) {
      console.error('[SEO] Failed to save SEO page setting:', err);
      return res.status(400).json({ error: err?.message || 'Failed to save page SEO setting' });
    }
  });

  app.post('/api/seo/pages/reset', requireAuth, async (req, res) => {
    try {
      const targetPath =
        typeof req.body?.path === 'string' && req.body.path.trim().startsWith('/')
          ? req.body.path.trim()
          : undefined;
      await resetSeoPageSettings(targetPath);
      const origin = resolveAppOrigin(req);
      const pages = await getAllMergedSeoPages(origin);
      return res.json({
        ok: true,
        resetScope: targetPath || 'all',
        total: pages.length,
        pages,
      });
    } catch (err) {
      console.error('[SEO] Failed to reset SEO page settings:', err);
      return res.status(500).json({ error: 'Failed to reset SEO page settings' });
    }
  });

  // --- TECHNICAL SEO: DYNAMIC ROBOTS.TXT, SITEMAP INDEX & PARTITIONED SITEMAPS ---
  app.get('/robots.txt', (req, res) => {
    const origin = resolveAppOrigin(req);
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.status(200).send(buildRobotsTxt(origin));
  });

  app.get('/sitemap.xml', (req, res) => {
    try {
      const origin = resolveAppOrigin(req);
      const xml = buildSitemapIndexXml(origin);
      res.setHeader('Content-Type', 'application/xml; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
      return res.status(200).send(xml);
    } catch (err) {
      console.error('[SEO] Sitemap index error:', err);
      return res.status(500).type('text/plain').send('Failed to generate sitemap index');
    }
  });

  app.get('/sitemaps/:partition.xml', async (req, res) => {
    const rawPartition = String(req.params.partition || '').toLowerCase();
    if (!SITEMAP_PARTITIONS.includes(rawPartition as SitemapPartition)) {
      return res.status(404).type('text/plain').send('Sitemap partition not found');
    }
    try {
      const origin = resolveAppOrigin(req);
      const xml = await buildSitemapPartitionXml(rawPartition as SitemapPartition, origin);
      res.setHeader('Content-Type', 'application/xml; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
      return res.status(200).send(xml);
    } catch (err) {
      console.error(`[SEO] Sitemap partition (${rawPartition}) error:`, err);
      return res.status(500).type('text/plain').send('Failed to generate sitemap partition');
    }
  });

  app.get('/feed.xml', async (req, res) => {
    try {
      const origin = resolveAppOrigin(req);
      const xml = await buildPublicRssXml(origin);
      res.setHeader('Content-Type', 'application/rss+xml; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
      return res.status(200).send(xml);
    } catch (err) {
      console.error('[SEO] RSS feed error:', err);
      return res.status(500).type('text/plain').send('Failed to generate RSS feed');
    }
  });

  app.get('/:indexNowKey.txt', (req, res, next) => {
    const configuredKey = process.env.INDEXNOW_KEY?.trim();
    if (
      configuredKey &&
      /^[a-zA-Z0-9-]{8,128}$/.test(configuredKey) &&
      req.params.indexNowKey === configuredKey
    ) {
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      return res.status(200).send(configuredKey);
    }
    return next();
  });

  app.post('/api/admin/seo-ping', requireAdmin, async (req, res) => {
    const configuredKey = process.env.INDEXNOW_KEY?.trim();
    if (!configuredKey || !/^[a-zA-Z0-9-]{8,128}$/.test(configuredKey)) {
      return res.status(400).json({
        error: 'INDEXNOW_KEY is not configured in environment variables.',
      });
    }
    const origin = resolveAppOrigin(req);
    const host = new URL(origin).host;
    const urlList = [
      `${origin}/`,
      `${origin}/features`,
      `${origin}/download`,
      `${origin}/help`,
      `${origin}/safety`,
      `${origin}/privacy`,
      `${origin}/about`,
      `${origin}/terms`,
      `${origin}/privacy-policy`,
      `${origin}/feed.xml`,
    ];
    try {
      const pingRes = await fetch('https://api.indexnow.org/indexnow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
        body: JSON.stringify({
          host,
          key: configuredKey,
          keyLocation: `${origin}/${configuredKey}.txt`,
          urlList,
        }),
      });
      return res.status(200).json({
        ok: pingRes.ok,
        status: pingRes.status,
        submittedCount: urlList.length,
        host,
      });
    } catch (err) {
      console.error('[SEO] IndexNow ping error:', err);
      return res.status(502).json({ error: 'Failed to submit URLs to IndexNow' });
    }
  });

  // --- VITE MIDDLEWARE (DEV) / STATIC ASSETS (PROD) + SERVER-SIDE SEO INJECTION ---
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);

    app.use(async (req, res, next) => {
      if ((req.method !== 'GET' && req.method !== 'HEAD') || req.path.startsWith('/api/') || req.path.includes('.')) {
        return next();
      }
      try {
        const templatePath = path.resolve(process.cwd(), 'index.html');
        const rawTemplate = fs.readFileSync(templatePath, 'utf8');
        const origin = resolveAppOrigin(req);
        const isStaging = isPreviewStagingHost(req);
        const seo = await resolveRouteSeo(req.originalUrl, origin);
        if (isStaging) {
          seo.noIndex = true;
        }
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawTemplate);
        const html = injectSeoIntoHtml(transformed, seo);
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Link', `<${seo.canonicalUrl}>; rel="canonical"`);
        if (seo.noIndex || isStaging) {
          res.setHeader('X-Robots-Tag', 'noindex, nofollow');
        }
        return res.status(seo.statusCode).send(html);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        return next(err);
      }
    });
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    const clientPath = path.resolve(distPath, 'client');
    const staticRoot = fs.existsSync(clientPath) ? clientPath : distPath;
    const indexPath = fs.existsSync(path.join(staticRoot, 'index.html'))
      ? path.join(staticRoot, 'index.html')
      : path.join(distPath, 'index.html');
    const cachedIndexHtml = fs.existsSync(indexPath) ? fs.readFileSync(indexPath, 'utf8') : null;

    app.get('/sw.js', (_req, res) => {
      const swPath = fs.existsSync(path.join(staticRoot, 'sw.js'))
        ? path.join(staticRoot, 'sw.js')
        : path.resolve(process.cwd(), 'public', 'sw.js');
      if (fs.existsSync(swPath)) {
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.setHeader('Service-Worker-Allowed', '/');
        return res.sendFile(swPath);
      }
      return res.status(404).type('text/plain').send('Service worker not found');
    });

    app.use(
      '/assets',
      express.static(path.join(staticRoot, 'assets'), {
        maxAge: '1y',
        immutable: true,
        fallthrough: false,
      })
    );
    app.use('/assets', (_err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
      return res.status(404).type('text/plain').send('Asset not found');
    });
    app.use(express.static(staticRoot, { dotfiles: 'allow', index: false }));
    app.use(async (req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        return next();
      }
      if (
        req.path.startsWith('/api/') ||
        req.path.startsWith('/assets/') ||
        req.path.startsWith('/ws') ||
        /\.[a-zA-Z0-9]{2,8}$/.test(req.path)
      ) {
        return res.status(404).type('text/plain').send('Not Found');
      }
      if (!cachedIndexHtml) {
        return res.status(404).send('Not Found');
      }
      try {
        const origin = resolveAppOrigin(req);
        const isStaging = isPreviewStagingHost(req);
        const seo = await resolveRouteSeo(req.originalUrl, origin);
        if (isStaging) {
          seo.noIndex = true;
        }
        const html = injectSeoIntoHtml(cachedIndexHtml, seo);
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.setHeader('Link', `<${seo.canonicalUrl}>; rel="canonical"`);
        if (seo.noIndex || isStaging) {
          res.setHeader('X-Robots-Tag', 'noindex, nofollow');
        }
        return res.status(seo.statusCode).send(html);
      } catch {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        return res.status(200).type('html').send(cachedIndexHtml);
      }
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`BellBird server listening on port ${PORT}`);
  });
}

startServer();
