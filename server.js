var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// server.ts
import express from "express";
import http from "http";
import { WebSocketServer, WebSocket } from "ws";
import { createServer as createViteServer } from "vite";
import cors from "cors";
import dotenv from "dotenv";
import path from "path";
import fs from "fs";
import crypto3 from "crypto";
import { z } from "zod";
import { GoogleGenAI } from "@google/genai";
import { and as and3, desc as desc3, eq as eq5, ilike as ilike2, inArray as inArray2, isNull as isNull3, or as or2, sql as sql3 } from "drizzle-orm";

// src/db/index.ts
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";

// src/db/schema.ts
var schema_exports = {};
__export(schema_exports, {
  auditLogs: () => auditLogs,
  blocks: () => blocks,
  bookmarks: () => bookmarks,
  comments: () => comments,
  commentsRelations: () => commentsRelations,
  followRequests: () => followRequests,
  followers: () => followers,
  hashtags: () => hashtags,
  likes: () => likes,
  listMembers: () => listMembers,
  lists: () => lists,
  messages: () => messages,
  mutedKeywords: () => mutedKeywords,
  notifications: () => notifications,
  postFeedback: () => postFeedback,
  postHashtags: () => postHashtags,
  postHashtagsRelations: () => postHashtagsRelations,
  postMedia: () => postMedia,
  postMediaRelations: () => postMediaRelations,
  posts: () => posts,
  postsRelations: () => postsRelations,
  profiles: () => profiles,
  profilesRelations: () => profilesRelations,
  reports: () => reports,
  reposts: () => reposts,
  stories: () => stories,
  storyViews: () => storyViews,
  userDataRequests: () => userDataRequests,
  userSessions: () => userSessions,
  userSettings: () => userSettings,
  users: () => users,
  usersRelations: () => usersRelations,
  verificationRequests: () => verificationRequests
});
import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  primaryKey,
  index,
  uniqueIndex
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
var users = pgTable(
  "users",
  {
    id: serial("id").primaryKey(),
    uid: text("uid").notNull().unique(),
    username: text("username").notNull().unique(),
    email: text("email").notNull().unique(),
    phone: text("phone"),
    phoneVerified: boolean("phone_verified").notNull().default(false),
    passwordHash: text("password_hash"),
    provider: text("provider").notNull().default("password"),
    role: text("role").notNull().default("user"),
    // 'user' | 'moderator' | 'admin'
    accountStatus: text("account_status").notNull().default("active"),
    // 'active' | 'limited' | 'suspended' | 'deactivated' | 'deletion_pending'
    isVerified: boolean("is_verified").notNull().default(false),
    isPrivate: boolean("is_private").notNull().default(false),
    isSuspended: boolean("is_suspended").notNull().default(false),
    isBanned: boolean("is_banned").notNull().default(false),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [
    uniqueIndex("users_username_idx").on(table.username),
    uniqueIndex("users_email_idx").on(table.email),
    index("users_role_idx").on(table.role)
  ]
);
var profiles = pgTable("profiles", {
  userId: integer("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  displayName: text("display_name").notNull(),
  bio: text("bio").notNull().default(""),
  profileImage: text("profile_image"),
  coverImage: text("cover_image"),
  location: text("location"),
  website: text("website"),
  locale: text("locale").notNull().default("en-US"),
  timezone: text("timezone").notNull().default("UTC"),
  badgeType: text("badge_type").notNull().default("blue"),
  // 'blue' | 'gold' | 'silver'
  profileVisits: integer("profile_visits").notNull().default(0),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
});
var userSettings = pgTable("user_settings", {
  userId: integer("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  theme: text("theme").notNull().default("light"),
  language: text("language").notNull().default("en"),
  privacyJson: jsonb("privacy_json").$type().notNull().default({
    discoverable: true,
    messageRequests: "everyone",
    whoCanReply: "everyone",
    allowMentions: true,
    showPresence: true
  }),
  notificationsJson: jsonb("notifications_json").$type().notNull().default({
    likes: true,
    replies: true,
    reposts: true,
    quotes: true,
    follows: true,
    mentions: true,
    messages: true,
    quietHoursEnabled: false,
    quietHoursStart: "22:00",
    quietHoursEnd: "07:00"
  }),
  accessibilityJson: jsonb("accessibility_json").$type().notNull().default({
    reducedMotion: false,
    highContrast: false,
    fontScale: "default"
  }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
});
var userSessions = pgTable(
  "user_sessions",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    device: text("device").notNull().default("Web browser"),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [
    index("user_sessions_user_id_idx").on(table.userId),
    uniqueIndex("user_sessions_token_hash_idx").on(table.tokenHash)
  ]
);
var posts = pgTable(
  "posts",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    content: text("content").notNull(),
    visibility: text("visibility").notNull().default("public"),
    // 'public' | 'followers' | 'mentioned'
    parentPostId: integer("parent_post_id"),
    quotedPostId: integer("quoted_post_id"),
    impressions: integer("impressions").notNull().default(1),
    editedAt: timestamp("edited_at", { withTimezone: true }),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [
    index("posts_user_id_idx").on(table.userId),
    index("posts_created_at_idx").on(table.createdAt),
    index("posts_visibility_idx").on(table.visibility)
  ]
);
var postMedia = pgTable(
  "post_media",
  {
    id: serial("id").primaryKey(),
    postId: integer("post_id").notNull().references(() => posts.id, { onDelete: "cascade" }),
    mediaUrl: text("media_url").notNull(),
    mediaType: text("media_type").notNull().default("image"),
    // 'image' | 'video' | 'gif'
    altText: text("alt_text"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [index("post_media_post_id_idx").on(table.postId)]
);
var followers = pgTable(
  "followers",
  {
    followerId: integer("follower_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    followingId: integer("following_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [
    primaryKey({ columns: [table.followerId, table.followingId] }),
    index("followers_following_id_idx").on(table.followingId)
  ]
);
var followRequests = pgTable(
  "follow_requests",
  {
    id: serial("id").primaryKey(),
    requesterId: integer("requester_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    targetId: integer("target_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    status: text("status").notNull().default("pending"),
    // 'pending' | 'approved' | 'declined' | 'canceled'
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [
    index("follow_requests_target_idx").on(table.targetId),
    index("follow_requests_requester_idx").on(table.requesterId)
  ]
);
var mutedKeywords = pgTable(
  "muted_keywords",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    keyword: text("keyword").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [index("muted_keywords_user_id_idx").on(table.userId)]
);
var postFeedback = pgTable(
  "post_feedback",
  {
    userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    postId: integer("post_id").notNull().references(() => posts.id, { onDelete: "cascade" }),
    feedbackType: text("feedback_type").notNull().default("not_interested"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [primaryKey({ columns: [table.userId, table.postId] })]
);
var userDataRequests = pgTable(
  "user_data_requests",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    requestType: text("request_type").notNull(),
    // 'export' | 'deactivate' | 'delete'
    status: text("status").notNull().default("completed"),
    // 'pending' | 'completed' | 'canceled'
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    completedAt: timestamp("completed_at", { withTimezone: true })
  },
  (table) => [index("user_data_requests_user_id_idx").on(table.userId)]
);
var likes = pgTable(
  "likes",
  {
    userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    postId: integer("post_id").notNull().references(() => posts.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.postId] }),
    index("likes_post_id_idx").on(table.postId)
  ]
);
var comments = pgTable(
  "comments",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    postId: integer("post_id").notNull().references(() => posts.id, { onDelete: "cascade" }),
    parentCommentId: integer("parent_comment_id"),
    content: text("content").notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [
    index("comments_post_id_idx").on(table.postId),
    index("comments_user_id_idx").on(table.userId)
  ]
);
var reposts = pgTable(
  "reposts",
  {
    userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    postId: integer("post_id").notNull().references(() => posts.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.postId] }),
    index("reposts_post_id_idx").on(table.postId)
  ]
);
var bookmarks = pgTable(
  "bookmarks",
  {
    userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    postId: integer("post_id").notNull().references(() => posts.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.postId] }),
    index("bookmarks_user_id_idx").on(table.userId)
  ]
);
var hashtags = pgTable(
  "hashtags",
  {
    id: serial("id").primaryKey(),
    tag: text("tag").notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [uniqueIndex("hashtags_tag_idx").on(table.tag)]
);
var postHashtags = pgTable(
  "post_hashtags",
  {
    postId: integer("post_id").notNull().references(() => posts.id, { onDelete: "cascade" }),
    hashtagId: integer("hashtag_id").notNull().references(() => hashtags.id, { onDelete: "cascade" })
  },
  (table) => [
    primaryKey({ columns: [table.postId, table.hashtagId] }),
    index("post_hashtags_hashtag_id_idx").on(table.hashtagId)
  ]
);
var notifications = pgTable(
  "notifications",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    sourceUserId: integer("source_user_id").references(() => users.id, { onDelete: "set null" }),
    type: text("type").notNull(),
    // 'like' | 'comment' | 'follow' | 'follow_request' | 'mention' | 'repost' | 'quote' | 'system'
    postId: integer("post_id").references(() => posts.id, { onDelete: "set null" }),
    message: text("message"),
    isRead: boolean("is_read").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [
    index("notifications_user_id_idx").on(table.userId),
    index("notifications_created_at_idx").on(table.createdAt)
  ]
);
var messages = pgTable(
  "messages",
  {
    id: serial("id").primaryKey(),
    senderId: integer("sender_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    receiverId: integer("receiver_id").references(() => users.id, { onDelete: "cascade" }),
    groupRoomId: text("group_room_id"),
    groupName: text("group_name"),
    content: text("content").notNull(),
    readAt: timestamp("read_at", { withTimezone: true }),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [
    index("messages_sender_id_idx").on(table.senderId),
    index("messages_receiver_id_idx").on(table.receiverId),
    index("messages_group_room_id_idx").on(table.groupRoomId)
  ]
);
var reports = pgTable(
  "reports",
  {
    id: serial("id").primaryKey(),
    reporterId: integer("reporter_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    targetType: text("target_type").notNull().default("post"),
    // 'post' | 'user' | 'comment' | 'message'
    postId: integer("post_id").references(() => posts.id, { onDelete: "set null" }),
    targetUserId: integer("target_user_id").references(() => users.id, { onDelete: "set null" }),
    reason: text("reason").notNull(),
    details: text("details"),
    status: text("status").notNull().default("open"),
    // 'open' | 'resolved' | 'dismissed'
    appealNote: text("appeal_note"),
    resolvedBy: integer("resolved_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [
    index("reports_status_idx").on(table.status),
    index("reports_reporter_id_idx").on(table.reporterId)
  ]
);
var blocks = pgTable(
  "blocks",
  {
    blockerId: integer("blocker_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    blockedUserId: integer("blocked_user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    muteOnly: boolean("mute_only").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [
    primaryKey({ columns: [table.blockerId, table.blockedUserId] }),
    index("blocks_blocked_user_id_idx").on(table.blockedUserId)
  ]
);
var stories = pgTable(
  "stories",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    mediaUrl: text("media_url"),
    mediaType: text("media_type").notNull().default("text"),
    // 'text' | 'image' | 'video'
    caption: text("caption").notNull().default(""),
    bgColor: text("bg_color").notNull().default("#1769FF"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [
    index("stories_user_id_idx").on(table.userId),
    index("stories_expires_at_idx").on(table.expiresAt)
  ]
);
var storyViews = pgTable(
  "story_views",
  {
    storyId: integer("story_id").notNull().references(() => stories.id, { onDelete: "cascade" }),
    viewerId: integer("viewer_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    reaction: text("reaction"),
    viewedAt: timestamp("viewed_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [
    primaryKey({ columns: [table.storyId, table.viewerId] }),
    index("story_views_story_id_idx").on(table.storyId)
  ]
);
var lists = pgTable(
  "lists",
  {
    id: serial("id").primaryKey(),
    ownerId: integer("owner_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    isPrivate: boolean("is_private").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [index("lists_owner_id_idx").on(table.ownerId)]
);
var listMembers = pgTable(
  "list_members",
  {
    listId: integer("list_id").notNull().references(() => lists.id, { onDelete: "cascade" }),
    memberId: integer("member_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    addedAt: timestamp("added_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [
    primaryKey({ columns: [table.listId, table.memberId] }),
    index("list_members_list_id_idx").on(table.listId)
  ]
);
var verificationRequests = pgTable(
  "verification_requests",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    badgeType: text("badge_type").notNull().default("blue"),
    // 'blue' | 'gold' | 'silver'
    category: text("category").notNull().default("Creator"),
    reason: text("reason").notNull(),
    status: text("status").notNull().default("pending"),
    // 'pending' | 'approved' | 'rejected'
    reviewedBy: integer("reviewed_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [
    index("verification_requests_status_idx").on(table.status),
    index("verification_requests_user_id_idx").on(table.userId)
  ]
);
var auditLogs = pgTable(
  "audit_logs",
  {
    id: serial("id").primaryKey(),
    actorId: integer("actor_id").references(() => users.id, { onDelete: "set null" }),
    action: text("action").notNull(),
    targetType: text("target_type").notNull(),
    targetId: text("target_id"),
    details: text("details"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (table) => [index("audit_logs_created_at_idx").on(table.createdAt)]
);
var usersRelations = relations(users, ({ one, many }) => ({
  profile: one(profiles, {
    fields: [users.id],
    references: [profiles.userId]
  }),
  settings: one(userSettings, {
    fields: [users.id],
    references: [userSettings.userId]
  }),
  sessions: many(userSessions),
  posts: many(posts),
  comments: many(comments),
  likes: many(likes),
  reposts: many(reposts),
  bookmarks: many(bookmarks),
  stories: many(stories),
  lists: many(lists)
}));
var profilesRelations = relations(profiles, ({ one }) => ({
  user: one(users, {
    fields: [profiles.userId],
    references: [users.id]
  })
}));
var postsRelations = relations(posts, ({ one, many }) => ({
  author: one(users, {
    fields: [posts.userId],
    references: [users.id]
  }),
  media: many(postMedia),
  likes: many(likes),
  comments: many(comments),
  reposts: many(reposts),
  hashtags: many(postHashtags)
}));
var postMediaRelations = relations(postMedia, ({ one }) => ({
  post: one(posts, {
    fields: [postMedia.postId],
    references: [posts.id]
  })
}));
var commentsRelations = relations(comments, ({ one }) => ({
  post: one(posts, {
    fields: [comments.postId],
    references: [posts.id]
  }),
  author: one(users, {
    fields: [comments.userId],
    references: [users.id]
  })
}));
var postHashtagsRelations = relations(postHashtags, ({ one }) => ({
  post: one(posts, {
    fields: [postHashtags.postId],
    references: [posts.id]
  }),
  hashtag: one(hashtags, {
    fields: [postHashtags.hashtagId],
    references: [hashtags.id]
  })
}));

// src/db/index.ts
var { Pool } = pg;
var globalForDb = globalThis;
var pool = globalForDb.pool ?? new Pool({
  host: process.env.SQL_HOST || "127.0.0.1",
  port: Number(process.env.SQL_PORT) || 5432,
  user: process.env.SQL_USER || "postgres",
  password: process.env.SQL_PASSWORD,
  database: process.env.SQL_DB_NAME || "postgres",
  ssl: false,
  max: 10,
  idleTimeoutMillis: 3e4,
  connectionTimeoutMillis: 15e3
});
if (process.env.NODE_ENV !== "production") {
  globalForDb.pool = pool;
}
pool.on("error", (err) => {
  console.error("Unexpected idle database client error", err);
});
var db = drizzle(pool, { schema: schema_exports });

// src/db/seed.ts
import { count, eq } from "drizzle-orm";

// src/middleware/security.ts
import crypto from "crypto";
var SESSION_SECRET = process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 32 ? process.env.SESSION_SECRET : crypto.randomBytes(32).toString("hex");
async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, 64, { N: 16384, r: 8, p: 1 }, (err, derivedKey) => {
      if (err) return reject(err);
      resolve(`scrypt$${salt}$${derivedKey.toString("hex")}`);
    });
  });
}
async function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.startsWith("scrypt$")) return false;
  const parts = storedHash.split("$");
  if (parts.length !== 3) return false;
  const [, salt, hexKey] = parts;
  const expected = Buffer.from(hexKey, "hex");
  return new Promise((resolve) => {
    crypto.scrypt(password, salt, 64, { N: 16384, r: 8, p: 1 }, (err, derivedKey) => {
      if (err || derivedKey.length !== expected.length) return resolve(false);
      resolve(crypto.timingSafeEqual(derivedKey, expected));
    });
  });
}
function signLocalToken(payload, ttlSeconds = 60 * 60 * 24) {
  const fullPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1e3) + ttlSeconds
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString("base64url");
  const signature = crypto.createHmac("sha256", SESSION_SECRET).update(encoded).digest("base64url");
  return `bb.${encoded}.${signature}`;
}
function verifyLocalToken(token) {
  if (!token || !token.startsWith("bb.")) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [, encoded, signature] = parts;
  const expectedSig = crypto.createHmac("sha256", SESSION_SECRET).update(encoded).digest("base64url");
  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    if (!parsed.exp || parsed.exp < Math.floor(Date.now() / 1e3)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
function createRateLimiter(options) {
  const buckets = /* @__PURE__ */ new Map();
  const timer = setInterval(() => {
    const now = Date.now();
    for (const [key, bucket] of buckets.entries()) {
      if (bucket.resetAt <= now) buckets.delete(key);
    }
  }, Math.max(options.windowMs, 6e4));
  timer.unref?.();
  return (req, res, next) => {
    const key = req.ip || req.socket.remoteAddress || "unknown";
    const now = Date.now();
    const existing = buckets.get(key);
    if (!existing || existing.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + options.windowMs });
      return next();
    }
    if (existing.count >= options.max) {
      const retryAfterSec = Math.ceil((existing.resetAt - now) / 1e3);
      res.setHeader("Retry-After", String(retryAfterSec));
      return res.status(429).json({ error: options.message });
    }
    existing.count += 1;
    return next();
  };
}
var authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1e3,
  max: 30,
  message: "Too many authentication attempts. Please wait a few minutes and try again."
});
var otpLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1e3,
  max: 10,
  message: "Too many verification code requests. Please wait before requesting another code."
});
var postLimiter = createRateLimiter({
  windowMs: 60 * 1e3,
  max: 20,
  message: "You are posting too quickly. Please slow down."
});
var apiLimiter = createRateLimiter({
  windowMs: 60 * 1e3,
  max: 180,
  message: "Too many requests. Please slow down."
});
function securityHeaders(_req, res, next) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(self), microphone=(self), geolocation=()");
  next();
}
function isSafeHttpUrl(raw) {
  if (!raw) return true;
  const trimmed = raw.trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}
var ALLOWED_IMAGE_DATA_PREFIXES = [
  "data:image/jpeg;base64,",
  "data:image/jpg;base64,",
  "data:image/png;base64,",
  "data:image/webp;base64,",
  "data:image/gif;base64,"
];
var ALLOWED_VIDEO_DATA_PREFIXES = [
  "data:video/mp4;base64,",
  "data:video/webm;base64,",
  "data:video/quicktime;base64,"
];
function validateMediaPayload(rawUrl, mediaType = "image") {
  if (!rawUrl || !rawUrl.trim()) return { valid: true };
  const val = rawUrl.trim();
  if (val.startsWith("data:")) {
    const allowed = mediaType === "video" ? ALLOWED_VIDEO_DATA_PREFIXES : ALLOWED_IMAGE_DATA_PREFIXES;
    const matched = allowed.some((prefix) => val.toLowerCase().startsWith(prefix));
    if (!matched) {
      return {
        valid: false,
        error: mediaType === "video" ? "Unsupported video format. Please upload MP4 or WebM." : "Unsupported image format. Please upload JPEG, PNG, WebP, or GIF."
      };
    }
    const maxBytes = mediaType === "video" ? 12 * 1024 * 1024 : 5 * 1024 * 1024;
    if (val.length > maxBytes * 1.38) {
      return {
        valid: false,
        error: mediaType === "video" ? "Video exceeds the 12 MB limit." : "Image exceeds the 5 MB limit."
      };
    }
    return { valid: true };
  }
  if (val.startsWith("/")) {
    return { valid: true };
  }
  if (!isSafeHttpUrl(val)) {
    return { valid: false, error: "Media URL must use http or https." };
  }
  return { valid: true };
}
var otpStore = /* @__PURE__ */ new Map();
function issueScopedCode(scopeKey, ttlSeconds = 300) {
  const code = String(crypto.randomInt(1e5, 999999));
  const hash = crypto.createHash("sha256").update(`${scopeKey}:${code}`).digest("hex");
  otpStore.set(scopeKey, {
    hash,
    expiresAt: Date.now() + ttlSeconds * 1e3,
    attempts: 0
  });
  return { code, expiresInSeconds: ttlSeconds };
}
function verifyScopedCode(scopeKey, code) {
  const entry = otpStore.get(scopeKey);
  if (!entry) return { ok: false, error: "No verification code found. Please request a new code." };
  if (entry.expiresAt < Date.now()) {
    otpStore.delete(scopeKey);
    return { ok: false, error: "Verification code expired. Please request a new code." };
  }
  if (entry.attempts >= 5) {
    otpStore.delete(scopeKey);
    return { ok: false, error: "Too many failed attempts. Please request a new code." };
  }
  entry.attempts += 1;
  const candidate = crypto.createHash("sha256").update(`${scopeKey}:${code.trim()}`).digest("hex");
  const match = crypto.timingSafeEqual(Buffer.from(candidate, "hex"), Buffer.from(entry.hash, "hex"));
  if (!match) {
    return { ok: false, error: "Invalid verification code." };
  }
  otpStore.delete(scopeKey);
  return { ok: true };
}
function issueOtp(phone) {
  const normalized = phone.replace(/[^\d+]/g, "");
  return issueScopedCode(`phone:${normalized}`, 300);
}
function verifyOtpCode(phone, code) {
  const normalized = phone.replace(/[^\d+]/g, "");
  return verifyScopedCode(`phone:${normalized}`, code);
}
function issueResetCode(email) {
  const normalized = email.trim().toLowerCase();
  return issueScopedCode(`reset:${normalized}`, 600);
}
function verifyResetCode(email, code) {
  const normalized = email.trim().toLowerCase();
  return verifyScopedCode(`reset:${normalized}`, code);
}

// src/db/seed.ts
function svgAvatar(initials, bg) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160"><rect width="160" height="160" fill="${bg}"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#ffffff" font-family="system-ui,sans-serif" font-size="56" font-weight="700">${initials}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
function svgCover(c1, c2) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="400" viewBox="0 0 1200 400"><defs><linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/></linearGradient></defs><rect width="1200" height="400" fill="url(#g)"/><circle cx="980" cy="90" r="180" fill="#ffffff" fill-opacity="0.08"/><circle cx="220" cy="340" r="220" fill="#ffffff" fill-opacity="0.06"/></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
var seededPromise = null;
function ensureSeeded() {
  if (!seededPromise) {
    seededPromise = runSeed().catch((err) => {
      seededPromise = null;
      console.error("[Seed] Initial seed failed:", err);
    });
  }
  return seededPromise;
}
async function runSeed() {
  const [{ total }] = await db.select({ total: count() }).from(users);
  if (Number(total) > 0) return;
  const demoPasswordHash = await hashPassword("BellBird2026!");
  const seedUsers = [
    {
      uid: "seed_admin_1",
      username: "bellbird_hq",
      email: "hq@bellbird.app",
      displayName: "BellBird Official",
      bio: "Official updates, product releases, and community announcements. #bellbird #updates",
      location: "Global",
      website: "https://bellbird.app",
      role: "admin",
      isVerified: true,
      avatar: svgAvatar("BB", "#1769FF"),
      cover: svgCover("#0A192F", "#1769FF")
    },
    {
      uid: "seed_user_2",
      username: "maya_patel",
      email: "maya@bellbird.app",
      displayName: "Maya Patel",
      bio: "Product designer & accessibility advocate. Crafting inclusive systems for web & mobile. #designsystems #wcag",
      location: "Bengaluru, India",
      website: "https://mayapatel.design",
      role: "user",
      isVerified: true,
      avatar: svgAvatar("MP", "#0F766E"),
      cover: svgCover("#0F766E", "#14B8A6")
    },
    {
      uid: "seed_user_3",
      username: "alex_dev",
      email: "alex@bellbird.app",
      displayName: "Alex Rivera",
      bio: "Full-stack TypeScript engineer exploring PostgreSQL, React 19, and real-time WebSockets. #webdev #react19",
      location: "Seattle, WA",
      website: "https://alexrivera.dev",
      role: "user",
      isVerified: false,
      avatar: svgAvatar("AR", "#1D4ED8"),
      cover: svgCover("#1E293B", "#2563EB")
    },
    {
      uid: "seed_user_4",
      username: "sarah_lens",
      email: "sarah@bellbird.app",
      displayName: "Sarah Chen",
      bio: "Urban photographer & visual storyteller capturing light and geometry. #photography #minimalism",
      location: "London, UK",
      website: "https://sarahchen.studio",
      role: "user",
      isVerified: true,
      avatar: svgAvatar("SC", "#7C3AED"),
      cover: svgCover("#312E81", "#7C3AED")
    },
    {
      uid: "seed_user_5",
      username: "bellbird_user",
      email: "demo@bellbird.app",
      displayName: "BellBird Demo",
      bio: "Exploring the BellBird community. Building calm, fast social experiences. #technology #bellbird",
      location: "San Francisco, CA",
      website: "https://bellbird.app",
      role: "admin",
      isVerified: true,
      avatar: svgAvatar("BD", "#0A192F"),
      cover: svgCover("#0A192F", "#3B82F6")
    }
  ];
  const insertedUsers = [];
  for (const su of seedUsers) {
    const [u] = await db.insert(users).values({
      uid: su.uid,
      username: su.username,
      email: su.email,
      passwordHash: demoPasswordHash,
      provider: "password",
      role: su.role,
      isVerified: su.isVerified
    }).onConflictDoNothing().returning({ id: users.id, username: users.username });
    if (u) {
      insertedUsers.push(u);
      await db.insert(profiles).values({
        userId: u.id,
        displayName: su.displayName,
        bio: su.bio,
        profileImage: su.avatar,
        coverImage: su.cover,
        location: su.location,
        website: su.website
      }).onConflictDoNothing();
    }
  }
  if (insertedUsers.length < 5) return;
  const [hq, maya, alex, sarah, demo] = insertedUsers;
  await db.insert(followers).values([
    { followerId: demo.id, followingId: hq.id },
    { followerId: demo.id, followingId: maya.id },
    { followerId: demo.id, followingId: alex.id },
    { followerId: maya.id, followingId: hq.id },
    { followerId: maya.id, followingId: sarah.id },
    { followerId: alex.id, followingId: demo.id },
    { followerId: sarah.id, followingId: demo.id }
  ]).onConflictDoNothing();
  const seedPostsData = [
    {
      userId: hq.id,
      content: "Welcome to BellBird! Real-time WebSocket messaging, PostgreSQL-backed feeds, light & dark modes, and built-in community safety tools are now live. #bellbird #updates #technology",
      tags: ["bellbird", "updates", "technology"],
      hoursAgo: 1
    },
    {
      userId: maya.id,
      content: "Great contrast ratios, keyboard focus rings, and clean typography make social feeds dramatically easier on the eyes\u2014especially when switching between light and dark mode. #designsystems #wcag",
      tags: ["designsystems", "wcag"],
      hoursAgo: 3
    },
    {
      userId: alex.id,
      content: "Just shipped parameterized PostgreSQL queries with Drizzle ORM, composite unique constraints on likes & follows, and real-time group chat over WebSockets! Shoutout to @maya_patel for the UI review. #webdev #react19",
      tags: ["webdev", "react19"],
      hoursAgo: 5
    },
    {
      userId: sarah.id,
      content: "Chasing blue-hour reflections across quiet city plazas this evening. Sometimes the simplest framing tells the best story. #photography #minimalism",
      tags: ["photography", "minimalism"],
      hoursAgo: 9,
      mediaUrl: svgCover("#0F172A", "#38BDF8")
    },
    {
      userId: demo.id,
      content: "Testing out hashtags, comments, reposts, and instant translation across the flock. Drop a reply below with your favorite #technology trend this year! #bellbird",
      tags: ["technology", "bellbird"],
      hoursAgo: 14
    }
  ];
  const createdPostIds = [];
  for (const sp of seedPostsData) {
    const [createdPost] = await db.insert(posts).values({
      userId: sp.userId,
      content: sp.content,
      createdAt: new Date(Date.now() - sp.hoursAgo * 3600 * 1e3)
    }).returning({ id: posts.id });
    createdPostIds.push(createdPost.id);
    if (sp.mediaUrl) {
      await db.insert(postMedia).values({
        postId: createdPost.id,
        mediaUrl: sp.mediaUrl,
        mediaType: "image"
      });
    }
    for (const tag of sp.tags) {
      const normalized = tag.toLowerCase();
      await db.insert(hashtags).values({ tag: normalized }).onConflictDoNothing();
      const [ht] = await db.select().from(hashtags).where(eq(hashtags.tag, normalized)).limit(1);
      if (ht) {
        await db.insert(postHashtags).values({ postId: createdPost.id, hashtagId: ht.id }).onConflictDoNothing();
      }
    }
  }
  await db.insert(likes).values([
    { userId: maya.id, postId: createdPostIds[0] },
    { userId: alex.id, postId: createdPostIds[0] },
    { userId: demo.id, postId: createdPostIds[0] },
    { userId: demo.id, postId: createdPostIds[1] },
    { userId: sarah.id, postId: createdPostIds[2] },
    { userId: maya.id, postId: createdPostIds[4] }
  ]).onConflictDoNothing();
  await db.insert(comments).values([
    {
      userId: maya.id,
      postId: createdPostIds[0],
      content: "The dark mode palette and fast keyboard navigation feel super crisp!"
    },
    {
      userId: alex.id,
      postId: createdPostIds[1],
      content: "WCAG AA contrast makes a massive difference on mobile outdoors too."
    },
    {
      userId: sarah.id,
      postId: createdPostIds[4],
      content: "Local-first privacy and transparent moderation tools are my favorite trend this year."
    }
  ]);
  await db.insert(notifications).values([
    {
      userId: demo.id,
      sourceUserId: maya.id,
      type: "like",
      postId: createdPostIds[4],
      message: "liked your post"
    },
    {
      userId: demo.id,
      sourceUserId: alex.id,
      type: "follow",
      message: "started following you"
    },
    {
      userId: demo.id,
      sourceUserId: sarah.id,
      type: "comment",
      postId: createdPostIds[4],
      message: "commented on your post"
    }
  ]);
  await db.insert(messages).values([
    {
      senderId: maya.id,
      receiverId: demo.id,
      content: "Hey! Welcome to BellBird. Let me know what you think of the new theme toggle!"
    },
    {
      senderId: hq.id,
      groupRoomId: "flock-lounge",
      groupName: "Flock Lounge",
      content: "Welcome to the Flock Lounge group chat! Say hello to the community in real time."
    },
    {
      senderId: alex.id,
      groupRoomId: "builders-hub",
      groupName: "Builders & Creators",
      content: "Anyone else building with React 19 and PostgreSQL this week?"
    }
  ]);
}

// src/db/queries.ts
import { and, asc, count as count2, desc, eq as eq2, gt, ilike, inArray, isNull, lt, ne, or, sql } from "drizzle-orm";
var DEFAULT_PRIVACY_SETTINGS = {
  discoverable: true,
  messageRequests: "everyone",
  whoCanReply: "everyone",
  allowMentions: true,
  showPresence: true
};
var DEFAULT_NOTIFICATION_SETTINGS = {
  likes: true,
  replies: true,
  reposts: true,
  quotes: true,
  follows: true,
  mentions: true,
  messages: true,
  quietHoursEnabled: false,
  quietHoursStart: "22:00",
  quietHoursEnd: "07:00"
};
var DEFAULT_ACCESSIBILITY_SETTINGS = {
  reducedMotion: false,
  highContrast: false,
  fontScale: "default"
};
function defaultAvatar(name) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map((s) => s[0]?.toUpperCase() || "B").join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160"><rect width="160" height="160" fill="#1769FF"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#ffffff" font-family="system-ui,sans-serif" font-size="56" font-weight="700">${initials}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
function normalizeBadgeType(val) {
  if (val === "gold" || val === "silver") return val;
  return "blue";
}
function normalizeVisibility(val) {
  if (val === "followers" || val === "mentioned") return val;
  return "public";
}
async function getHydratedUsersByIds(userIds, viewerId, includeEmail = false) {
  const map = /* @__PURE__ */ new Map();
  const uniqueIds = Array.from(new Set(userIds.filter((n) => Number.isFinite(n))));
  if (uniqueIds.length === 0) return map;
  try {
    const rows = await db.select({
      user: users,
      profile: profiles
    }).from(users).leftJoin(profiles, eq2(profiles.userId, users.id)).where(and(inArray(users.id, uniqueIds), isNull(users.deletedAt)));
    const followerCounts = await db.select({ targetId: followers.followingId, total: count2() }).from(followers).where(inArray(followers.followingId, uniqueIds)).groupBy(followers.followingId);
    const followingCounts = await db.select({ srcId: followers.followerId, total: count2() }).from(followers).where(inArray(followers.followerId, uniqueIds)).groupBy(followers.followerId);
    const fwrMap = new Map(followerCounts.map((r) => [r.targetId, Number(r.total)]));
    const fwgMap = new Map(followingCounts.map((r) => [r.srcId, Number(r.total)]));
    let viewerFollowingSet = /* @__PURE__ */ new Set();
    let viewerPendingReqSet = /* @__PURE__ */ new Set();
    let viewerBlockedSet = /* @__PURE__ */ new Set();
    let viewerMutedSet = /* @__PURE__ */ new Set();
    if (viewerId) {
      const [vf, vr, vb] = await Promise.all([
        db.select({ followingId: followers.followingId }).from(followers).where(and(eq2(followers.followerId, viewerId), inArray(followers.followingId, uniqueIds))),
        db.select({ targetId: followRequests.targetId }).from(followRequests).where(
          and(
            eq2(followRequests.requesterId, viewerId),
            eq2(followRequests.status, "pending"),
            inArray(followRequests.targetId, uniqueIds)
          )
        ),
        db.select({ blockedUserId: blocks.blockedUserId, muteOnly: blocks.muteOnly }).from(blocks).where(and(eq2(blocks.blockerId, viewerId), inArray(blocks.blockedUserId, uniqueIds)))
      ]);
      viewerFollowingSet = new Set(vf.map((r) => r.followingId));
      viewerPendingReqSet = new Set(vr.map((r) => r.targetId));
      for (const b of vb) {
        if (b.muteOnly) {
          viewerMutedSet.add(b.blockedUserId);
        } else {
          viewerBlockedSet.add(b.blockedUserId);
        }
      }
    }
    for (const row of rows) {
      const u = row.user;
      const p = row.profile;
      const displayName = p?.displayName || u.username;
      map.set(u.id, {
        id: String(u.id),
        username: u.username,
        name: displayName,
        ...includeEmail || viewerId === u.id ? { email: u.email, phone: u.phone, phoneVerified: u.phoneVerified } : {},
        avatar: p?.profileImage || defaultAvatar(displayName),
        coverImage: p?.coverImage || null,
        bio: p?.bio || "",
        location: p?.location || "",
        website: p?.website || "",
        locale: p?.locale || "en-US",
        timezone: p?.timezone || "UTC",
        role: u.role,
        accountStatus: u.accountStatus || "active",
        isPremium: u.isVerified,
        isVerified: u.isVerified,
        badgeType: normalizeBadgeType(p?.badgeType),
        profileVisits: p?.profileVisits ?? 0,
        isPrivate: u.isPrivate,
        isSuspended: u.isSuspended,
        isBanned: u.isBanned,
        followers: fwrMap.get(u.id) || 0,
        following: fwgMap.get(u.id) || 0,
        isFollowing: viewerFollowingSet.has(u.id),
        hasPendingFollowRequest: viewerPendingReqSet.has(u.id),
        isBlocked: viewerBlockedSet.has(u.id),
        isMuted: viewerMutedSet.has(u.id),
        createdAt: u.createdAt.toISOString()
      });
    }
    return map;
  } catch (error) {
    throw new Error("Failed to load user profiles", { cause: error });
  }
}
async function findUserByIdentifier(identifier, viewerId) {
  try {
    const clean = identifier.replace(/^@/, "").trim();
    const numericId = /^\d+$/.test(clean) ? Number(clean) : null;
    const [found] = await db.select({ id: users.id }).from(users).where(
      and(
        isNull(users.deletedAt),
        numericId !== null ? eq2(users.id, numericId) : ilike(users.username, clean)
      )
    ).limit(1);
    if (!found) return null;
    const hydrated = await getHydratedUsersByIds([found.id], viewerId, viewerId === found.id);
    return hydrated.get(found.id) || null;
  } catch (error) {
    throw new Error("Failed to find user profile", { cause: error });
  }
}
async function listPublicUsers(viewerId, limit = 30) {
  try {
    const rows = await db.select({ id: users.id }).from(users).where(and(isNull(users.deletedAt), eq2(users.isBanned, false))).orderBy(desc(users.createdAt)).limit(limit);
    const ids = rows.map((r) => r.id);
    const map = await getHydratedUsersByIds(ids, viewerId);
    return ids.map((id) => map.get(id)).filter((u) => Boolean(u));
  } catch (error) {
    throw new Error("Failed to list users", { cause: error });
  }
}
async function getUserFollowersList(targetUserId, viewerId) {
  try {
    const rows = await db.select({ followerId: followers.followerId }).from(followers).where(eq2(followers.followingId, targetUserId)).orderBy(desc(followers.createdAt)).limit(100);
    const ids = rows.map((r) => r.followerId);
    const map = await getHydratedUsersByIds(ids, viewerId);
    return ids.map((id) => map.get(id)).filter((u) => Boolean(u));
  } catch (error) {
    throw new Error("Failed to load followers list", { cause: error });
  }
}
async function getUserFollowingList(targetUserId, viewerId) {
  try {
    const rows = await db.select({ followingId: followers.followingId }).from(followers).where(eq2(followers.followerId, targetUserId)).orderBy(desc(followers.createdAt)).limit(100);
    const ids = rows.map((r) => r.followingId);
    const map = await getHydratedUsersByIds(ids, viewerId);
    return ids.map((id) => map.get(id)).filter((u) => Boolean(u));
  } catch (error) {
    throw new Error("Failed to load following list", { cause: error });
  }
}
async function getUserSettings(userId) {
  const [row] = await db.select().from(userSettings).where(eq2(userSettings.userId, userId)).limit(1);
  const [prof] = await db.select().from(profiles).where(eq2(profiles.userId, userId)).limit(1);
  const [u] = await db.select({ isPrivate: users.isPrivate }).from(users).where(eq2(users.id, userId)).limit(1);
  return {
    theme: row?.theme || "light",
    language: row?.language || "en",
    locale: prof?.locale || "en-US",
    timezone: prof?.timezone || "UTC",
    isPrivate: Boolean(u?.isPrivate),
    privacy: { ...DEFAULT_PRIVACY_SETTINGS, ...row?.privacyJson || {} },
    notifications: { ...DEFAULT_NOTIFICATION_SETTINGS, ...row?.notificationsJson || {} },
    accessibility: { ...DEFAULT_ACCESSIBILITY_SETTINGS, ...row?.accessibilityJson || {} }
  };
}
async function upsertUserSettings(userId, patch) {
  const current = await getUserSettings(userId);
  const nextTheme = patch.theme || current.theme;
  const nextLanguage = patch.language || current.language;
  const nextPrivacy = { ...current.privacy, ...patch.privacy || {} };
  const nextNotifications = {
    ...current.notifications,
    ...patch.notifications || {}
  };
  const nextAccessibility = {
    ...current.accessibility,
    ...patch.accessibility || {}
  };
  await db.insert(userSettings).values({
    userId,
    theme: nextTheme,
    language: nextLanguage,
    privacyJson: nextPrivacy,
    notificationsJson: nextNotifications,
    accessibilityJson: nextAccessibility,
    updatedAt: /* @__PURE__ */ new Date()
  }).onConflictDoUpdate({
    target: userSettings.userId,
    set: {
      theme: nextTheme,
      language: nextLanguage,
      privacyJson: nextPrivacy,
      notificationsJson: nextNotifications,
      accessibilityJson: nextAccessibility,
      updatedAt: /* @__PURE__ */ new Date()
    }
  });
  if (patch.locale !== void 0 || patch.timezone !== void 0) {
    await db.update(profiles).set({
      ...patch.locale !== void 0 ? { locale: patch.locale } : {},
      ...patch.timezone !== void 0 ? { timezone: patch.timezone } : {},
      updatedAt: /* @__PURE__ */ new Date()
    }).where(eq2(profiles.userId, userId));
  }
  if (patch.isPrivate !== void 0) {
    await db.update(users).set({ isPrivate: patch.isPrivate }).where(eq2(users.id, userId));
  }
  return getUserSettings(userId);
}
async function getPendingFollowRequests(targetUserId) {
  const rows = await db.select().from(followRequests).where(and(eq2(followRequests.targetId, targetUserId), eq2(followRequests.status, "pending"))).orderBy(desc(followRequests.createdAt)).limit(50);
  if (rows.length === 0) return [];
  const requesterMap = await getHydratedUsersByIds(
    rows.map((r) => r.requesterId),
    targetUserId
  );
  return rows.map((r) => ({
    id: String(r.id),
    requesterId: String(r.requesterId),
    status: r.status,
    createdAt: r.createdAt.toISOString(),
    requester: requesterMap.get(r.requesterId) || null
  })).filter((r) => Boolean(r.requester));
}
async function getActiveMutedKeywords(userId) {
  if (!userId) return [];
  const now = /* @__PURE__ */ new Date();
  const rows = await db.select().from(mutedKeywords).where(and(eq2(mutedKeywords.userId, userId), or(isNull(mutedKeywords.expiresAt), gt(mutedKeywords.expiresAt, now)))).orderBy(desc(mutedKeywords.createdAt));
  return rows.map((r) => ({
    id: String(r.id),
    keyword: r.keyword,
    expiresAt: r.expiresAt ? r.expiresAt.toISOString() : null,
    createdAt: r.createdAt.toISOString()
  }));
}
async function getNotInterestedPostIds(userId) {
  if (!userId) return /* @__PURE__ */ new Set();
  const rows = await db.select({ postId: postFeedback.postId }).from(postFeedback).where(and(eq2(postFeedback.userId, userId), eq2(postFeedback.feedbackType, "not_interested")));
  return new Set(rows.map((r) => r.postId));
}
async function getBlockedAndMutedUserIds(viewerId) {
  if (!viewerId) return [];
  try {
    const rows = await db.select({ blockedUserId: blocks.blockedUserId }).from(blocks).where(eq2(blocks.blockerId, viewerId));
    return rows.map((r) => r.blockedUserId);
  } catch (error) {
    throw new Error("Failed to fetch blocked accounts", { cause: error });
  }
}
async function hydratePosts(postRows, viewerId) {
  if (postRows.length === 0) return [];
  try {
    const postIds = postRows.map((p) => p.id);
    const quotedIds = Array.from(
      new Set(postRows.map((p) => p.quotedPostId).filter((id) => typeof id === "number" && Number.isFinite(id)))
    );
    const quotedRows = quotedIds.length > 0 ? await db.select({
      id: posts.id,
      userId: posts.userId,
      content: posts.content,
      createdAt: posts.createdAt
    }).from(posts).where(and(inArray(posts.id, quotedIds), isNull(posts.deletedAt))) : [];
    const allPostIdsForMedia = Array.from(/* @__PURE__ */ new Set([...postIds, ...quotedRows.map((q) => q.id)]));
    const authorIds = [...postRows.map((p) => p.userId), ...quotedRows.map((q) => q.userId)];
    const [userMap, mediaRows, likeRows, commentCounts, repostRows, bookmarkRows] = await Promise.all([
      getHydratedUsersByIds(authorIds, viewerId),
      db.select().from(postMedia).where(inArray(postMedia.postId, allPostIdsForMedia)).orderBy(asc(postMedia.sortOrder), asc(postMedia.id)),
      db.select().from(likes).where(inArray(likes.postId, postIds)),
      db.select({ postId: comments.postId, total: count2() }).from(comments).where(and(inArray(comments.postId, postIds), isNull(comments.deletedAt))).groupBy(comments.postId),
      db.select().from(reposts).where(inArray(reposts.postId, postIds)),
      viewerId ? db.select({ postId: bookmarks.postId }).from(bookmarks).where(and(eq2(bookmarks.userId, viewerId), inArray(bookmarks.postId, postIds))) : Promise.resolve([])
    ]);
    const mediaByPost = /* @__PURE__ */ new Map();
    for (const m of mediaRows) {
      const list = mediaByPost.get(m.postId) || [];
      const type = m.mediaType === "video" ? "video" : m.mediaType === "gif" ? "gif" : "image";
      list.push({
        id: String(m.id),
        url: m.mediaUrl,
        type,
        altText: m.altText || null,
        sortOrder: m.sortOrder ?? 0
      });
      mediaByPost.set(m.postId, list);
    }
    const quotedMap = /* @__PURE__ */ new Map();
    for (const q of quotedRows) {
      const qAuthor = userMap.get(q.userId);
      if (!qAuthor) continue;
      const qMedia = mediaByPost.get(q.id) || [];
      const qImg = qMedia.find((m) => m.type === "image" || m.type === "gif")?.url || null;
      quotedMap.set(q.id, {
        id: String(q.id),
        authorId: String(q.userId),
        content: q.content,
        image: qImg,
        media: qMedia,
        createdAt: q.createdAt.toISOString(),
        author: qAuthor
      });
    }
    const likesByPost = /* @__PURE__ */ new Map();
    for (const l of likeRows) {
      const list = likesByPost.get(l.postId) || [];
      list.push(String(l.userId));
      likesByPost.set(l.postId, list);
    }
    const commentCountMap = new Map(commentCounts.map((c) => [c.postId, Number(c.total)]));
    const repostsByPost = /* @__PURE__ */ new Map();
    for (const r of repostRows) {
      const list = repostsByPost.get(r.postId) || [];
      list.push(r.userId);
      repostsByPost.set(r.postId, list);
    }
    const viewerBookmarks = new Set(bookmarkRows.map((b) => b.postId));
    return postRows.map((p) => {
      const author = userMap.get(p.userId);
      if (!author) return null;
      const media = mediaByPost.get(p.id) || [];
      const likedBy = likesByPost.get(p.id) || [];
      const repostUsers = repostsByPost.get(p.id) || [];
      const firstImage = media.find((m) => m.type === "image" || m.type === "gif")?.url || null;
      return {
        id: String(p.id),
        authorId: String(p.userId),
        content: p.content,
        visibility: normalizeVisibility(p.visibility),
        image: firstImage,
        media,
        quotedPostId: p.quotedPostId ? String(p.quotedPostId) : null,
        quotedPost: p.quotedPostId ? quotedMap.get(p.quotedPostId) || null : null,
        likes: likedBy.length,
        comments: commentCountMap.get(p.id) || 0,
        reposts: repostUsers.length,
        impressions: Math.max(1, p.impressions ?? 1),
        editedAt: p.editedAt ? p.editedAt.toISOString() : null,
        createdAt: p.createdAt.toISOString(),
        likedBy,
        isLiked: viewerId ? likedBy.includes(String(viewerId)) : false,
        isReposted: viewerId ? repostUsers.includes(viewerId) : false,
        isBookmarked: viewerBookmarks.has(p.id),
        author
      };
    }).filter((p) => Boolean(p));
  } catch (error) {
    throw new Error("Failed to load posts", { cause: error });
  }
}
async function canViewerSeePost(postRow, authorIsPrivate, viewerId, viewerUsername) {
  if (viewerId && viewerId === postRow.userId) return true;
  const vis = normalizeVisibility(postRow.visibility);
  if (authorIsPrivate || vis === "followers") {
    if (!viewerId) return false;
    const [rel] = await db.select({ followerId: followers.followerId }).from(followers).where(and(eq2(followers.followerId, viewerId), eq2(followers.followingId, postRow.userId))).limit(1);
    return Boolean(rel);
  }
  if (vis === "mentioned") {
    if (!viewerId || !viewerUsername) return false;
    return postRow.content.toLowerCase().includes(`@${viewerUsername.toLowerCase()}`);
  }
  return true;
}
async function getPostById(postId, viewerId, viewerUsername) {
  try {
    const [row] = await db.select({
      id: posts.id,
      userId: posts.userId,
      content: posts.content,
      visibility: posts.visibility,
      quotedPostId: posts.quotedPostId,
      impressions: posts.impressions,
      editedAt: posts.editedAt,
      createdAt: posts.createdAt,
      authorIsPrivate: users.isPrivate
    }).from(posts).innerJoin(users, eq2(users.id, posts.userId)).where(and(eq2(posts.id, postId), isNull(posts.deletedAt), isNull(users.deletedAt), eq2(users.isBanned, false))).limit(1);
    if (!row) return null;
    const allowed = await canViewerSeePost(row, row.authorIsPrivate, viewerId, viewerUsername);
    if (!allowed) return null;
    await db.update(posts).set({ impressions: sql`${posts.impressions} + 1` }).where(eq2(posts.id, postId));
    const [hydrated] = await hydratePosts([{ ...row, impressions: (row.impressions ?? 1) + 1 }], viewerId);
    return hydrated || null;
  } catch (error) {
    throw new Error("Failed to fetch post", { cause: error });
  }
}
async function getFeedPosts(options) {
  const limit = Math.min(Math.max(options.limit || 20, 1), 50);
  const offset = Math.max(options.offset || 0, 0);
  const feedMode = options.feed === "following" ? "following" : "for-you";
  let cursorDate = null;
  if (options.cursor) {
    try {
      const decoded = Buffer.from(options.cursor, "base64url").toString("utf8");
      const d = new Date(decoded);
      if (!Number.isNaN(d.getTime())) cursorDate = d;
    } catch {
      cursorDate = null;
    }
  }
  try {
    const [hiddenUserIds, activeKeywords, notInterestedSet] = await Promise.all([
      getBlockedAndMutedUserIds(options.viewerId),
      getActiveMutedKeywords(options.viewerId),
      getNotInterestedPostIds(options.viewerId)
    ]);
    let followedIds = [];
    if (options.viewerId) {
      const f = await db.select({ followingId: followers.followingId }).from(followers).where(eq2(followers.followerId, options.viewerId));
      followedIds = f.map((r) => r.followingId);
    }
    const conditions = [isNull(posts.deletedAt), isNull(users.deletedAt), eq2(users.isBanned, false)];
    if (cursorDate) {
      conditions.push(lt(posts.createdAt, cursorDate));
    }
    if (options.authorId) {
      conditions.push(eq2(posts.userId, options.authorId));
    } else if (feedMode === "following" && options.viewerId) {
      const followingAndSelf = Array.from(/* @__PURE__ */ new Set([options.viewerId, ...followedIds]));
      conditions.push(inArray(posts.userId, followingAndSelf));
    }
    if (hiddenUserIds.length > 0 && !options.authorId) {
      conditions.push(sql`${posts.userId} NOT IN (${sql.join(hiddenUserIds.map((id) => sql`${id}`), sql`, `)})`);
    }
    const allowedPrivateIds = Array.from(/* @__PURE__ */ new Set([...options.viewerId ? [options.viewerId] : [], ...followedIds]));
    if (allowedPrivateIds.length > 0) {
      conditions.push(or(eq2(users.isPrivate, false), inArray(posts.userId, allowedPrivateIds)));
      conditions.push(
        or(
          eq2(posts.visibility, "public"),
          and(eq2(posts.visibility, "followers"), inArray(posts.userId, allowedPrivateIds)),
          ...options.viewerId ? [eq2(posts.userId, options.viewerId)] : []
        )
      );
    } else {
      conditions.push(eq2(users.isPrivate, false));
      conditions.push(eq2(posts.visibility, "public"));
    }
    const fetchLimit = feedMode === "for-you" && !options.authorId && offset === 0 && !cursorDate ? Math.max(limit + 10, 50) : limit + 10;
    const rows = await db.select({
      id: posts.id,
      userId: posts.userId,
      content: posts.content,
      visibility: posts.visibility,
      quotedPostId: posts.quotedPostId,
      impressions: posts.impressions,
      editedAt: posts.editedAt,
      createdAt: posts.createdAt
    }).from(posts).innerJoin(users, eq2(users.id, posts.userId)).where(and(...conditions)).orderBy(desc(posts.createdAt)).limit(fetchLimit).offset(cursorDate ? 0 : offset);
    const lowerKeywords = activeKeywords.map((k) => k.keyword.toLowerCase());
    const filteredRows = rows.filter((r) => {
      if (!options.authorId && notInterestedSet.has(r.id)) return false;
      if (!options.authorId && options.viewerId !== r.userId && lowerKeywords.length > 0) {
        const lowerContent = r.content.toLowerCase();
        if (lowerKeywords.some((kw) => lowerContent.includes(kw))) return false;
      }
      return true;
    });
    const hasMore = filteredRows.length > limit;
    let hydrated = await hydratePosts(filteredRows, options.viewerId);
    if (feedMode === "for-you" && !options.authorId && offset === 0 && !cursorDate) {
      const followedSet = new Set(followedIds.map(String));
      const now = Date.now();
      hydrated.sort((a, b) => {
        const ageHoursA = Math.max(0.25, (now - new Date(a.createdAt).getTime()) / 36e5);
        const ageHoursB = Math.max(0.25, (now - new Date(b.createdAt).getTime()) / 36e5);
        const engA = a.likes * 2 + a.comments * 3 + a.reposts * 2.5 + (followedSet.has(a.authorId) ? 5 : 0);
        const engB = b.likes * 2 + b.comments * 3 + b.reposts * 2.5 + (followedSet.has(b.authorId) ? 5 : 0);
        const scoreA = (engA + 4) / Math.pow(ageHoursA + 1.5, 0.85);
        const scoreB = (engB + 4) / Math.pow(ageHoursB + 1.5, 0.85);
        return scoreB - scoreA;
      });
    }
    const sliced = hydrated.slice(0, limit);
    const lastItem = sliced[sliced.length - 1];
    const nextCursor = hasMore && lastItem ? Buffer.from(lastItem.createdAt, "utf8").toString("base64url") : null;
    if (sliced.length > 0) {
      const servedIds = sliced.map((p) => Number(p.id)).filter(Number.isFinite);
      if (servedIds.length > 0) {
        db.update(posts).set({ impressions: sql`${posts.impressions} + 1` }).where(inArray(posts.id, servedIds)).catch(() => {
        });
      }
    }
    return { posts: sliced, hasMore, nextCursor };
  } catch (error) {
    throw new Error("Failed to load feed posts", { cause: error });
  }
}
async function indexPostHashtags(postId, content) {
  await db.delete(postHashtags).where(eq2(postHashtags.postId, postId));
  const tagMatches = Array.from(
    new Set((content.match(/#([a-zA-Z0-9_]{2,40})/g) || []).map((t) => t.slice(1).toLowerCase()))
  );
  for (const tag of tagMatches) {
    await db.insert(hashtags).values({ tag }).onConflictDoNothing();
    const [ht] = await db.select().from(hashtags).where(eq2(hashtags.tag, tag)).limit(1);
    if (ht) {
      await db.insert(postHashtags).values({ postId, hashtagId: ht.id }).onConflictDoNothing();
    }
  }
}
async function createPostWithEntities(params) {
  try {
    let validQuotedId = null;
    let quotedAuthorId = null;
    if (params.quotedPostId && Number.isFinite(params.quotedPostId)) {
      const [qp] = await db.select({ id: posts.id, userId: posts.userId }).from(posts).where(and(eq2(posts.id, params.quotedPostId), isNull(posts.deletedAt))).limit(1);
      if (qp) {
        validQuotedId = qp.id;
        if (qp.userId !== params.userId) {
          quotedAuthorId = qp.userId;
        }
      }
    }
    const [created] = await db.insert(posts).values({
      userId: params.userId,
      content: params.content,
      visibility: normalizeVisibility(params.visibility),
      quotedPostId: validQuotedId
    }).returning();
    const attachments = params.mediaItems && params.mediaItems.length > 0 ? params.mediaItems.slice(0, 4) : params.mediaUrl ? [{ url: params.mediaUrl, type: params.mediaType || "image", altText: params.altText || null }] : [];
    for (let i = 0; i < attachments.length; i++) {
      const att = attachments[i];
      await db.insert(postMedia).values({
        postId: created.id,
        mediaUrl: att.url,
        mediaType: att.type,
        altText: att.altText?.trim().slice(0, 400) || null,
        sortOrder: i
      });
    }
    await indexPostHashtags(created.id, params.content);
    if (quotedAuthorId) {
      await db.insert(notifications).values({
        userId: quotedAuthorId,
        sourceUserId: params.userId,
        type: "quote",
        postId: created.id,
        message: "quoted your post"
      });
    }
    const mentionMatches = Array.from(
      new Set((params.content.match(/@([a-zA-Z0-9_]{2,30})/g) || []).map((m) => m.slice(1).toLowerCase()))
    );
    const mentionedUserIds = [];
    for (const handle of mentionMatches) {
      const [target] = await db.select({ id: users.id }).from(users).where(and(ilike(users.username, handle), ne(users.id, params.userId))).limit(1);
      if (target) {
        mentionedUserIds.push(target.id);
        await db.insert(notifications).values({
          userId: target.id,
          sourceUserId: params.userId,
          type: "mention",
          postId: created.id,
          message: "mentioned you in a post"
        });
      }
    }
    const [hydrated] = await hydratePosts([created], params.userId);
    return { post: hydrated, mentionedUserIds, quotedAuthorId };
  } catch (error) {
    throw new Error("Failed to create post", { cause: error });
  }
}
async function getTrendingHashtags(limit = 8) {
  try {
    const rows = await db.select({
      id: hashtags.id,
      tag: hashtags.tag,
      postCount: count2(postHashtags.postId)
    }).from(hashtags).innerJoin(postHashtags, eq2(postHashtags.hashtagId, hashtags.id)).innerJoin(posts, eq2(posts.id, postHashtags.postId)).innerJoin(users, eq2(users.id, posts.userId)).where(
      and(
        isNull(posts.deletedAt),
        eq2(posts.visibility, "public"),
        isNull(users.deletedAt),
        eq2(users.isPrivate, false),
        eq2(users.isBanned, false)
      )
    ).groupBy(hashtags.id, hashtags.tag).orderBy(desc(count2(postHashtags.postId)), desc(hashtags.createdAt)).limit(limit);
    return rows.map((r) => ({
      id: String(r.id),
      tag: `#${r.tag}`,
      name: `#${r.tag.charAt(0).toUpperCase()}${r.tag.slice(1)}`,
      category: "Trending on BellBird",
      chirpsCount: Number(r.postCount)
    }));
  } catch (error) {
    throw new Error("Failed to load trending hashtags", { cause: error });
  }
}
async function searchPlatform(params) {
  const raw = params.query.trim();
  const clean = raw.replace(/^[@#]/, "");
  const likePattern = `%${clean}%`;
  try {
    const [blockedIds, activeKeywords] = await Promise.all([
      getBlockedAndMutedUserIds(params.viewerId),
      getActiveMutedKeywords(params.viewerId)
    ]);
    const userConds = [isNull(users.deletedAt), eq2(users.isBanned, false)];
    if (blockedIds.length > 0) {
      userConds.push(sql`${users.id} NOT IN (${sql.join(blockedIds.map((id) => sql`${id}`), sql`, `)})`);
    }
    if (clean) {
      userConds.push(
        or(
          ilike(users.username, likePattern),
          ilike(profiles.displayName, likePattern),
          ilike(profiles.bio, likePattern)
        )
      );
    }
    const matchedUsers = await db.select({ id: users.id }).from(users).leftJoin(profiles, eq2(profiles.userId, users.id)).where(and(...userConds)).limit(20);
    const userMap = await getHydratedUsersByIds(
      matchedUsers.map((u) => u.id),
      params.viewerId
    );
    const usersList = matchedUsers.map((u) => userMap.get(u.id)).filter((u) => Boolean(u));
    const postConds = [
      isNull(posts.deletedAt),
      isNull(users.deletedAt),
      eq2(users.isBanned, false),
      eq2(users.isPrivate, false),
      eq2(posts.visibility, "public")
    ];
    if (blockedIds.length > 0) {
      postConds.push(sql`${posts.userId} NOT IN (${sql.join(blockedIds.map((id) => sql`${id}`), sql`, `)})`);
    }
    if (clean) {
      postConds.push(
        or(
          ilike(posts.content, likePattern),
          ilike(users.username, likePattern),
          ilike(profiles.displayName, likePattern)
        )
      );
    }
    const matchedPostRows = await db.select({
      id: posts.id,
      userId: posts.userId,
      content: posts.content,
      visibility: posts.visibility,
      quotedPostId: posts.quotedPostId,
      impressions: posts.impressions,
      editedAt: posts.editedAt,
      createdAt: posts.createdAt
    }).from(posts).innerJoin(users, eq2(users.id, posts.userId)).leftJoin(profiles, eq2(profiles.userId, users.id)).where(and(...postConds)).orderBy(desc(posts.createdAt)).limit(35);
    const lowerKeywords = activeKeywords.map((k) => k.keyword.toLowerCase());
    const unmutedRows = lowerKeywords.length > 0 ? matchedPostRows.filter((r) => !lowerKeywords.some((kw) => r.content.toLowerCase().includes(kw))) : matchedPostRows;
    let hydratedPosts = await hydratePosts(unmutedRows, params.viewerId);
    if (params.tab === "media") {
      hydratedPosts = hydratedPosts.filter((p) => p.media.length > 0);
    } else if (params.tab === "top") {
      hydratedPosts.sort((a, b) => b.likes * 2 + b.comments + b.reposts - (a.likes * 2 + a.comments + a.reposts));
    }
    const trends = await getTrendingHashtags(8);
    return {
      query: raw,
      tab: params.tab,
      posts: hydratedPosts,
      users: usersList,
      trends,
      totalCount: hydratedPosts.length + usersList.length
    };
  } catch (error) {
    throw new Error("Failed to execute search", { cause: error });
  }
}
async function getPostComments(postId, viewerId) {
  try {
    const rows = await db.select().from(comments).where(and(eq2(comments.postId, postId), isNull(comments.deletedAt))).orderBy(comments.createdAt).limit(150);
    const authorMap = await getHydratedUsersByIds(
      rows.map((r) => r.userId),
      viewerId
    );
    return rows.map((c) => ({
      id: String(c.id),
      postId: String(c.postId),
      userId: String(c.userId),
      parentCommentId: c.parentCommentId ? String(c.parentCommentId) : null,
      content: c.content,
      createdAt: c.createdAt.toISOString(),
      author: authorMap.get(c.userId) || null
    }));
  } catch (error) {
    throw new Error("Failed to fetch comments", { cause: error });
  }
}
async function getUserNotifications(userId) {
  try {
    const [rows, settings] = await Promise.all([
      db.select().from(notifications).where(eq2(notifications.userId, userId)).orderBy(desc(notifications.createdAt)).limit(50),
      getUserSettings(userId)
    ]);
    const prefs = settings.notifications;
    const filteredRows = rows.filter((n) => {
      if (n.type === "like" && !prefs.likes) return false;
      if (n.type === "comment" && !prefs.replies) return false;
      if (n.type === "repost" && !prefs.reposts) return false;
      if (n.type === "quote" && !prefs.quotes) return false;
      if ((n.type === "follow" || n.type === "follow_request") && !prefs.follows) return false;
      if (n.type === "mention" && !prefs.mentions) return false;
      return true;
    });
    const actorIds = filteredRows.map((r) => r.sourceUserId).filter((id) => id !== null);
    const postIds = filteredRows.map((r) => r.postId).filter((id) => id !== null);
    const [actorMap, relatedPosts] = await Promise.all([
      getHydratedUsersByIds(actorIds, userId),
      postIds.length > 0 ? db.select({ id: posts.id, content: posts.content }).from(posts).where(inArray(posts.id, postIds)) : Promise.resolve([])
    ]);
    const postMap = new Map(relatedPosts.map((p) => [p.id, p]));
    return filteredRows.map((n) => ({
      id: String(n.id),
      type: n.type,
      message: n.message,
      read: n.isRead,
      createdAt: n.createdAt.toISOString(),
      actor: n.sourceUserId ? actorMap.get(n.sourceUserId) || null : null,
      post: n.postId ? postMap.get(n.postId) || null : null
    }));
  } catch (error) {
    throw new Error("Failed to load notifications", { cause: error });
  }
}
async function getActiveStories(viewerId) {
  try {
    const now = /* @__PURE__ */ new Date();
    const hiddenIds = await getBlockedAndMutedUserIds(viewerId);
    const conds = [gt(stories.expiresAt, now)];
    if (hiddenIds.length > 0) {
      conds.push(sql`${stories.userId} NOT IN (${sql.join(hiddenIds.map((id) => sql`${id}`), sql`, `)})`);
    }
    const rows = await db.select().from(stories).where(and(...conds)).orderBy(desc(stories.createdAt)).limit(40);
    if (rows.length === 0) return [];
    const storyIds = rows.map((r) => r.id);
    const [authorMap, viewRows] = await Promise.all([
      getHydratedUsersByIds(
        rows.map((r) => r.userId),
        viewerId
      ),
      db.select().from(storyViews).where(inArray(storyViews.storyId, storyIds))
    ]);
    const viewsByStory = /* @__PURE__ */ new Map();
    for (const v of viewRows) {
      const list = viewsByStory.get(v.storyId) || [];
      list.push(v);
      viewsByStory.set(v.storyId, list);
    }
    return rows.map((s) => {
      const author = authorMap.get(s.userId);
      if (!author) return null;
      const sv = viewsByStory.get(s.id) || [];
      const myView = viewerId ? sv.find((v) => v.viewerId === viewerId) : void 0;
      const reactionCounts = /* @__PURE__ */ new Map();
      for (const v of sv) {
        if (v.reaction) {
          reactionCounts.set(v.reaction, (reactionCounts.get(v.reaction) || 0) + 1);
        }
      }
      return {
        id: String(s.id),
        userId: String(s.userId),
        mediaUrl: s.mediaUrl,
        mediaType: s.mediaType === "image" || s.mediaType === "video" ? s.mediaType : "text",
        caption: s.caption,
        bgColor: s.bgColor,
        expiresAt: s.expiresAt.toISOString(),
        createdAt: s.createdAt.toISOString(),
        viewsCount: sv.length,
        viewedByMe: Boolean(myView),
        myReaction: myView?.reaction || null,
        reactions: Array.from(reactionCounts.entries()).map(([emoji, count3]) => ({ emoji, count: count3 })),
        author
      };
    }).filter((s) => Boolean(s));
  } catch (error) {
    throw new Error("Failed to load active stories", { cause: error });
  }
}
async function getUserLists(viewerId) {
  try {
    const rows = await db.select().from(lists).where(or(eq2(lists.ownerId, viewerId), eq2(lists.isPrivate, false))).orderBy(desc(lists.createdAt)).limit(50);
    if (rows.length === 0) return [];
    const listIds = rows.map((r) => r.id);
    const [ownerMap, membersRows] = await Promise.all([
      getHydratedUsersByIds(
        rows.map((r) => r.ownerId),
        viewerId
      ),
      db.select().from(listMembers).where(inArray(listMembers.listId, listIds))
    ]);
    const memberIds = Array.from(new Set(membersRows.map((m) => m.memberId)));
    const memberMap = await getHydratedUsersByIds(memberIds, viewerId);
    const membersByList = /* @__PURE__ */ new Map();
    for (const m of membersRows) {
      const u = memberMap.get(m.memberId);
      if (!u) continue;
      const arr = membersByList.get(m.listId) || [];
      arr.push(u);
      membersByList.set(m.listId, arr);
    }
    return rows.map((l) => ({
      id: String(l.id),
      ownerId: String(l.ownerId),
      name: l.name,
      description: l.description,
      isPrivate: l.isPrivate,
      createdAt: l.createdAt.toISOString(),
      owner: ownerMap.get(l.ownerId) || null,
      members: membersByList.get(l.id) || [],
      memberCount: (membersByList.get(l.id) || []).length
    }));
  } catch (error) {
    throw new Error("Failed to load lists", { cause: error });
  }
}
async function getListPosts(listId, viewerId) {
  try {
    const memberRows = await db.select({ memberId: listMembers.memberId }).from(listMembers).where(eq2(listMembers.listId, listId));
    const memberIds = memberRows.map((m) => m.memberId);
    if (memberIds.length === 0) return [];
    const rows = await db.select({
      id: posts.id,
      userId: posts.userId,
      content: posts.content,
      visibility: posts.visibility,
      quotedPostId: posts.quotedPostId,
      impressions: posts.impressions,
      editedAt: posts.editedAt,
      createdAt: posts.createdAt
    }).from(posts).innerJoin(users, eq2(users.id, posts.userId)).where(
      and(
        inArray(posts.userId, memberIds),
        isNull(posts.deletedAt),
        isNull(users.deletedAt),
        eq2(users.isBanned, false),
        eq2(posts.visibility, "public")
      )
    ).orderBy(desc(posts.createdAt)).limit(40);
    return hydratePosts(rows, viewerId);
  } catch (error) {
    throw new Error("Failed to load list timeline", { cause: error });
  }
}
async function getCreatorAnalytics(userId) {
  try {
    const [userMap, myPostRows] = await Promise.all([
      getHydratedUsersByIds([userId], userId, true),
      db.select({
        id: posts.id,
        userId: posts.userId,
        content: posts.content,
        visibility: posts.visibility,
        quotedPostId: posts.quotedPostId,
        impressions: posts.impressions,
        editedAt: posts.editedAt,
        createdAt: posts.createdAt
      }).from(posts).where(and(eq2(posts.userId, userId), isNull(posts.deletedAt))).orderBy(desc(posts.createdAt)).limit(100)
    ]);
    const me = userMap.get(userId);
    const hydrated = await hydratePosts(myPostRows, userId);
    const totalImpressions = hydrated.reduce((acc, p) => acc + p.impressions, 0);
    const totalLikes = hydrated.reduce((acc, p) => acc + p.likes, 0);
    const totalComments = hydrated.reduce((acc, p) => acc + p.comments, 0);
    const totalReposts = hydrated.reduce((acc, p) => acc + p.reposts, 0);
    const totalEngagements = totalLikes + totalComments + totalReposts;
    const engagementRate = totalImpressions > 0 ? Number((totalEngagements / totalImpressions * 100).toFixed(1)) : 0;
    const today = /* @__PURE__ */ new Date();
    const dailySeries = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const dayPosts = hydrated.filter((p) => p.createdAt.slice(0, 10) === key);
      dailySeries.push({
        date: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
        posts: dayPosts.length,
        impressions: dayPosts.reduce((s, p) => s + p.impressions, 0),
        engagements: dayPosts.reduce((s, p) => s + p.likes + p.comments + p.reposts, 0)
      });
    }
    const topPosts = [...hydrated].sort((a, b) => b.likes * 2 + b.comments * 3 + b.reposts * 2 + b.impressions * 0.1 - (a.likes * 2 + a.comments * 3 + a.reposts * 2 + a.impressions * 0.1)).slice(0, 6);
    return {
      summary: {
        totalPosts: hydrated.length,
        totalImpressions,
        totalEngagements,
        totalLikes,
        totalComments,
        totalReposts,
        engagementRate,
        followers: me?.followers || 0,
        following: me?.following || 0,
        profileVisits: me?.profileVisits || 0
      },
      dailySeries,
      topPosts
    };
  } catch (error) {
    throw new Error("Failed to load creator analytics", { cause: error });
  }
}
async function buildUserDataExport(userId) {
  const [userMap, settings, myPosts, myComments, myBookmarks, myKeywords, myRequests] = await Promise.all([
    getHydratedUsersByIds([userId], userId, true),
    getUserSettings(userId),
    db.select({
      id: posts.id,
      content: posts.content,
      visibility: posts.visibility,
      impressions: posts.impressions,
      editedAt: posts.editedAt,
      createdAt: posts.createdAt
    }).from(posts).where(and(eq2(posts.userId, userId), isNull(posts.deletedAt))).orderBy(desc(posts.createdAt)).limit(500),
    db.select({
      id: comments.id,
      postId: comments.postId,
      content: comments.content,
      createdAt: comments.createdAt
    }).from(comments).where(and(eq2(comments.userId, userId), isNull(comments.deletedAt))).orderBy(desc(comments.createdAt)).limit(500),
    db.select({ postId: bookmarks.postId, createdAt: bookmarks.createdAt }).from(bookmarks).where(eq2(bookmarks.userId, userId)),
    getActiveMutedKeywords(userId),
    db.select({
      id: userDataRequests.id,
      requestType: userDataRequests.requestType,
      status: userDataRequests.status,
      createdAt: userDataRequests.createdAt
    }).from(userDataRequests).where(eq2(userDataRequests.userId, userId)).orderBy(desc(userDataRequests.createdAt))
  ]);
  return {
    exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
    platform: "BellBird",
    account: userMap.get(userId) || null,
    settings,
    mutedKeywords: myKeywords,
    posts: myPosts,
    comments: myComments,
    bookmarks: myBookmarks,
    dataRequests: myRequests
  };
}
async function logAdminAction(params) {
  try {
    await db.insert(auditLogs).values({
      actorId: params.actorId,
      action: params.action,
      targetType: params.targetType,
      targetId: params.targetId !== void 0 && params.targetId !== null ? String(params.targetId) : null,
      details: params.details || null
    });
  } catch {
  }
}
async function getAdminOverview() {
  try {
    const [[uCount], [pCount], [openReports], [cCount], [mCount], [pendingVerif], [activeStories]] = await Promise.all([
      db.select({ total: count2() }).from(users).where(isNull(users.deletedAt)),
      db.select({ total: count2() }).from(posts).where(isNull(posts.deletedAt)),
      db.select({ total: count2() }).from(reports).where(eq2(reports.status, "open")),
      db.select({ total: count2() }).from(comments).where(isNull(comments.deletedAt)),
      db.select({ total: count2() }).from(messages).where(isNull(messages.deletedAt)),
      db.select({ total: count2() }).from(verificationRequests).where(eq2(verificationRequests.status, "pending")),
      db.select({ total: count2() }).from(stories).where(gt(stories.expiresAt, /* @__PURE__ */ new Date()))
    ]);
    return {
      totalUsers: Number(uCount.total),
      totalPosts: Number(pCount.total),
      openReports: Number(openReports.total),
      totalComments: Number(cCount.total),
      totalMessages: Number(mCount.total),
      pendingVerifications: Number(pendingVerif.total),
      activeStories: Number(activeStories.total)
    };
  } catch (error) {
    throw new Error("Failed to load admin overview metrics", { cause: error });
  }
}

// src/seo/serverSeo.ts
import { and as and2, desc as desc2, eq as eq3, isNull as isNull2 } from "drizzle-orm";
var SITE_NAME = "BellBird";
var DEFAULT_TITLE = "BellBird \u2013 Real-Time Social Community & Conversations";
var DEFAULT_DESCRIPTION = "Join BellBird to share posts, photos, and stories, follow creators, and connect in real-time conversations with built-in privacy controls.";
var NOINDEX_PREFIXES = [
  "/auth",
  "/settings",
  "/messages",
  "/notifications",
  "/bookmarks",
  "/lists",
  "/analytics",
  "/admin",
  "/search"
];
var sitemapCache = null;
function escapeHtml(value) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function escapeXml(value) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}
function safeJsonLdStringify(payload) {
  return JSON.stringify(payload).replace(/</g, "\\u003c");
}
function truncateText(text2, maxLen) {
  const clean = text2.replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, Math.max(0, maxLen - 1)).trimEnd()}\u2026`;
}
function resolveAppOrigin(req) {
  const forwardedProto = req.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const proto = forwardedProto === "https" || forwardedProto === "http" ? forwardedProto : req.protocol || "https";
  const reqHost = req.get("x-forwarded-host")?.split(",")[0]?.trim() || req.get("host") || "";
  if (reqHost && !/^(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?$/i.test(reqHost)) {
    return `${proto}://${reqHost}`.replace(/\/+$/, "");
  }
  const configured = process.env.APP_URL?.trim();
  if (configured && /^https?:\/\/[^/\s]+/i.test(configured)) {
    return configured.replace(/\/+$/, "");
  }
  return `${proto}://${reqHost || "localhost:3000"}`.replace(/\/+$/, "");
}
function buildRobotsTxt(origin) {
  return [
    "User-agent: *",
    "Allow: /",
    "Allow: /post/",
    "Allow: /profile/",
    "Allow: /policies",
    "Disallow: /api/",
    "Disallow: /admin",
    "Disallow: /auth",
    "Disallow: /messages",
    "Disallow: /notifications",
    "Disallow: /settings",
    "Disallow: /bookmarks",
    "Disallow: /lists",
    "Disallow: /analytics",
    "",
    `Sitemap: ${origin}/sitemap.xml`,
    ""
  ].join("\n");
}
async function buildSitemapXml(origin) {
  const now = Date.now();
  if (sitemapCache && sitemapCache.origin === origin && sitemapCache.expiresAt > now) {
    return sitemapCache.xml;
  }
  const urls = [
    {
      loc: `${origin}/`,
      lastmod: (/* @__PURE__ */ new Date()).toISOString(),
      changefreq: "hourly",
      priority: "1.0"
    },
    {
      loc: `${origin}/policies`,
      lastmod: (/* @__PURE__ */ new Date()).toISOString(),
      changefreq: "monthly",
      priority: "0.4"
    }
  ];
  try {
    const [publicPosts, publicUsers] = await Promise.all([
      db.select({
        id: posts.id,
        createdAt: posts.createdAt,
        editedAt: posts.editedAt
      }).from(posts).innerJoin(users, eq3(users.id, posts.userId)).where(
        and2(
          isNull2(posts.deletedAt),
          isNull2(users.deletedAt),
          eq3(users.isPrivate, false),
          eq3(users.isBanned, false),
          eq3(posts.visibility, "public")
        )
      ).orderBy(desc2(posts.createdAt)).limit(250),
      db.select({
        id: users.id,
        createdAt: users.createdAt,
        updatedAt: profiles.updatedAt
      }).from(users).leftJoin(profiles, eq3(profiles.userId, users.id)).where(
        and2(
          isNull2(users.deletedAt),
          eq3(users.isPrivate, false),
          eq3(users.isBanned, false)
        )
      ).orderBy(desc2(users.createdAt)).limit(250)
    ]);
    for (const p of publicPosts) {
      urls.push({
        loc: `${origin}/post/${p.id}`,
        lastmod: (p.editedAt || p.createdAt).toISOString(),
        changefreq: "daily",
        priority: "0.8"
      });
    }
    for (const u of publicUsers) {
      urls.push({
        loc: `${origin}/profile/${u.id}`,
        lastmod: (u.updatedAt || u.createdAt).toISOString(),
        changefreq: "weekly",
        priority: "0.7"
      });
    }
  } catch (err) {
    console.warn("[SEO] Sitemap database query fallback:", err);
  }
  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls.map(
      (u) => `  <url><loc>${escapeXml(u.loc)}</loc><lastmod>${escapeXml(u.lastmod)}</lastmod><changefreq>${u.changefreq}</changefreq><priority>${u.priority}</priority></url>`
    ),
    "</urlset>"
  ].join("\n");
  sitemapCache = { origin, xml, expiresAt: now + 5 * 60 * 1e3 };
  return xml;
}
function buildHomeJsonLd(origin) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${origin}/#organization`,
        name: SITE_NAME,
        url: `${origin}/`,
        logo: {
          "@type": "ImageObject",
          url: `${origin}/icons/icon-512.png`
        },
        description: "Real-time social community platform built for fast conversations, creator discovery, and privacy-first sharing."
      },
      {
        "@type": "WebSite",
        "@id": `${origin}/#website`,
        name: SITE_NAME,
        url: `${origin}/`,
        description: DEFAULT_DESCRIPTION,
        publisher: { "@id": `${origin}/#organization` },
        potentialAction: {
          "@type": "SearchAction",
          target: `${origin}/search?q={search_term_string}`,
          "query-input": "required name=search_term_string"
        }
      },
      {
        "@type": "WebApplication",
        "@id": `${origin}/#webapp`,
        name: SITE_NAME,
        url: `${origin}/`,
        applicationCategory: "SocialNetworkingApplication",
        operatingSystem: "All",
        description: DEFAULT_DESCRIPTION,
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "USD"
        }
      }
    ]
  };
}
async function resolveRouteSeo(rawPath, origin) {
  const pathname = rawPath.split("?")[0] || "/";
  const defaultImage = `${origin}/og-card.jpg`;
  const canonicalUrl = `${origin}${pathname === "/" ? "/" : pathname.replace(/\/+$/, "")}`;
  const isNoIndexRoute = NOINDEX_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
  if (isNoIndexRoute) {
    const labelMap = {
      "/auth": "Sign In or Join BellBird",
      "/settings": "Settings & Privacy \u2013 BellBird",
      "/messages": "Direct Messages \u2013 BellBird",
      "/notifications": "Notifications \u2013 BellBird",
      "/bookmarks": "Saved Bookmarks \u2013 BellBird",
      "/lists": "Curated Lists \u2013 BellBird",
      "/analytics": "Creator Analytics \u2013 BellBird",
      "/admin": "Moderation Console \u2013 BellBird",
      "/search": "Search & Explore \u2013 BellBird"
    };
    const matchedPrefix = NOINDEX_PREFIXES.find(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
    );
    return {
      title: matchedPrefix && labelMap[matchedPrefix] || DEFAULT_TITLE,
      description: DEFAULT_DESCRIPTION,
      canonicalUrl,
      ogType: "website",
      imageUrl: defaultImage,
      imageAlt: `${SITE_NAME} social platform`,
      noIndex: true,
      jsonLd: buildHomeJsonLd(origin)
    };
  }
  if (pathname === "/policies") {
    return {
      title: "Community Guidelines, Privacy & Terms \u2013 BellBird",
      description: "Review BellBird community guidelines, privacy protections, content moderation standards, and terms of service.",
      canonicalUrl,
      ogType: "website",
      imageUrl: defaultImage,
      imageAlt: "BellBird Community Guidelines and Privacy Policy",
      noIndex: false,
      jsonLd: {
        "@context": "https://schema.org",
        "@type": "WebPage",
        name: "BellBird Community Guidelines, Privacy & Terms",
        url: canonicalUrl,
        isPartOf: { "@type": "WebSite", name: SITE_NAME, url: `${origin}/` }
      }
    };
  }
  const postMatch = pathname.match(/^\/post\/(\d+)$/);
  if (postMatch) {
    const postId = Number(postMatch[1]);
    try {
      const post = await getPostById(postId, null);
      if (post && post.visibility === "public" && !post.author.isPrivate) {
        const snippet = truncateText(post.content, 48);
        const title = truncateText(`${post.author.name} on BellBird: "${snippet}"`, 60);
        const description = truncateText(
          `${post.author.name} (@${post.author.username}): ${post.content}`,
          155
        );
        const firstHttpMedia = post.media?.find(
          (m) => m.type !== "video" && /^https?:\/\//i.test(m.url)
        );
        const imageUrl = firstHttpMedia?.url || defaultImage;
        return {
          title,
          description,
          canonicalUrl,
          ogType: "article",
          imageUrl,
          imageAlt: firstHttpMedia?.altText || `Post by ${post.author.name} on BellBird`,
          noIndex: false,
          jsonLd: {
            "@context": "https://schema.org",
            "@type": "SocialMediaPosting",
            headline: truncateText(post.content, 110),
            articleBody: post.content,
            datePublished: post.createdAt,
            ...post.editedAt ? { dateModified: post.editedAt } : {},
            url: canonicalUrl,
            image: imageUrl,
            author: {
              "@type": "Person",
              name: post.author.name,
              alternateName: `@${post.author.username}`,
              url: `${origin}/profile/${post.author.id}`
            },
            publisher: {
              "@type": "Organization",
              name: SITE_NAME,
              url: `${origin}/`
            },
            interactionStatistic: [
              {
                "@type": "InteractionCounter",
                interactionType: "https://schema.org/LikeAction",
                userInteractionCount: post.likes
              },
              {
                "@type": "InteractionCounter",
                interactionType: "https://schema.org/CommentAction",
                userInteractionCount: post.comments
              },
              {
                "@type": "InteractionCounter",
                interactionType: "https://schema.org/ShareAction",
                userInteractionCount: post.reposts
              }
            ]
          }
        };
      }
      return {
        title: "Post Unavailable \u2013 BellBird",
        description: DEFAULT_DESCRIPTION,
        canonicalUrl,
        ogType: "article",
        imageUrl: defaultImage,
        imageAlt: `${SITE_NAME} post`,
        noIndex: true,
        jsonLd: buildHomeJsonLd(origin)
      };
    } catch {
    }
  }
  const profileMatch = pathname.match(/^\/profile\/([^/]+)$/);
  if (profileMatch && profileMatch[1] !== "me") {
    try {
      const target = await findUserByIdentifier(decodeURIComponent(profileMatch[1]), null);
      if (target && !target.isPrivate) {
        const title = truncateText(`${target.name} (@${target.username}) \u2013 BellBird`, 60);
        const description = truncateText(
          target.bio ? `${target.name} (@${target.username}) on BellBird: ${target.bio}` : `Follow ${target.name} (@${target.username}) on BellBird for real-time posts, photos, and conversations.`,
          155
        );
        const imageUrl = target.avatar && /^https?:\/\//i.test(target.avatar) ? target.avatar : defaultImage;
        return {
          title,
          description,
          canonicalUrl: `${origin}/profile/${target.id}`,
          ogType: "profile",
          imageUrl,
          imageAlt: `${target.name} (@${target.username}) profile on BellBird`,
          noIndex: false,
          jsonLd: {
            "@context": "https://schema.org",
            "@type": "ProfilePage",
            url: `${origin}/profile/${target.id}`,
            mainEntity: {
              "@type": "Person",
              name: target.name,
              alternateName: `@${target.username}`,
              description: target.bio || void 0,
              url: `${origin}/profile/${target.id}`,
              image: imageUrl,
              interactionStatistic: {
                "@type": "InteractionCounter",
                interactionType: "https://schema.org/FollowAction",
                userInteractionCount: target.followers
              }
            }
          }
        };
      }
      return {
        title: "Profile \u2013 BellBird",
        description: DEFAULT_DESCRIPTION,
        canonicalUrl,
        ogType: "profile",
        imageUrl: defaultImage,
        imageAlt: `${SITE_NAME} profile`,
        noIndex: true,
        jsonLd: buildHomeJsonLd(origin)
      };
    } catch {
    }
  }
  return {
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    canonicalUrl: `${origin}/`,
    ogType: "website",
    imageUrl: defaultImage,
    imageAlt: `${SITE_NAME} \u2014 Real-Time Social Community & Conversations`,
    noIndex: false,
    jsonLd: buildHomeJsonLd(origin)
  };
}
function injectSeoIntoHtml(html, seo) {
  const robotsValue = seo.noIndex ? "noindex, nofollow" : "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1";
  let out = html;
  out = out.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(seo.title)}</title>`);
  out = out.replace(
    /<meta\s+name="description"[\s\S]*?\/>/i,
    `<meta name="description" content="${escapeHtml(seo.description)}" />`
  );
  out = out.replace(
    /<meta\s+name="robots"[\s\S]*?\/>/i,
    `<meta name="robots" content="${robotsValue}" />`
  );
  out = out.replace(
    /<link\s+rel="canonical"[\s\S]*?\/>/i,
    `<link rel="canonical" href="${escapeHtml(seo.canonicalUrl)}" />`
  );
  out = out.replace(
    /<meta\s+property="og:type"[\s\S]*?\/>/i,
    `<meta property="og:type" content="${seo.ogType}" />`
  );
  out = out.replace(
    /<meta\s+property="og:title"[\s\S]*?\/>/i,
    `<meta property="og:title" content="${escapeHtml(seo.title)}" />`
  );
  out = out.replace(
    /<meta\s+property="og:description"[\s\S]*?\/>/i,
    `<meta property="og:description" content="${escapeHtml(seo.description)}" />`
  );
  out = out.replace(
    /<meta\s+property="og:url"[\s\S]*?\/>/i,
    `<meta property="og:url" content="${escapeHtml(seo.canonicalUrl)}" />`
  );
  out = out.replace(
    /<meta\s+property="og:image"[\s\S]*?\/>/i,
    `<meta property="og:image" content="${escapeHtml(seo.imageUrl)}" />`
  );
  out = out.replace(
    /<meta\s+property="og:image:alt"[\s\S]*?\/>/i,
    `<meta property="og:image:alt" content="${escapeHtml(seo.imageAlt)}" />`
  );
  out = out.replace(
    /<meta\s+name="twitter:title"[\s\S]*?\/>/i,
    `<meta name="twitter:title" content="${escapeHtml(seo.title)}" />`
  );
  out = out.replace(
    /<meta\s+name="twitter:description"[\s\S]*?\/>/i,
    `<meta name="twitter:description" content="${escapeHtml(seo.description)}" />`
  );
  out = out.replace(
    /<meta\s+name="twitter:image"[\s\S]*?\/>/i,
    `<meta name="twitter:image" content="${escapeHtml(seo.imageUrl)}" />`
  );
  out = out.replace(
    /<meta\s+name="twitter:image:alt"[\s\S]*?\/>/i,
    `<meta name="twitter:image:alt" content="${escapeHtml(seo.imageAlt)}" />`
  );
  out = out.replace(
    /<script\s+id="bellbird-base-jsonld"\s+type="application\/ld\+json">[\s\S]*?<\/script>/i,
    `<script id="bellbird-base-jsonld" type="application/ld+json">${safeJsonLdStringify(seo.jsonLd)}</script>`
  );
  return out;
}

// src/middleware/auth.ts
import crypto2 from "crypto";
import { eq as eq4, sql as sql2 } from "drizzle-orm";

// src/lib/firebase-admin.ts
import { initializeApp, getApps } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

// firebase-applet-config.json
var firebase_applet_config_default = {
  projectId: "influential-heading-xxjsq",
  appId: "1:596930314120:web:38e6bcea6cc0c44914443d",
  apiKey: "AIzaSyA22O9PPMMTCU4EJ19dszSNFU4dQZbfvQ8",
  authDomain: "influential-heading-xxjsq.firebaseapp.com",
  firestoreDatabaseId: "ai-studio-bellbird-f3997a40-8531-40b0-8bd2-908b5c72e5de",
  storageBucket: "influential-heading-xxjsq.firebasestorage.app",
  messagingSenderId: "596930314120",
  measurementId: "",
  oAuthClientId: "596930314120-n0jtt2t6dgtsdq5h65t9vg9ol8t64aas.apps.googleusercontent.com",
  recaptchaSiteKey: ""
};

// src/lib/firebase-admin.ts
var adminApp = getApps().length === 0 ? initializeApp({
  projectId: firebase_applet_config_default.projectId
}) : getApps()[0];
var adminAuth = getAuth(adminApp);

// src/middleware/auth.ts
var INITIAL_ADMIN_EMAIL = "vanaraspices@gmail.com";
function hashSessionToken(rawToken) {
  return crypto2.createHash("sha256").update(rawToken).digest("hex");
}
async function recordUserSession(params) {
  try {
    const tokenHash = hashSessionToken(params.token);
    const expiresAt = new Date(Date.now() + (params.ttlSeconds ?? 60 * 60 * 24 * 7) * 1e3);
    const [row] = await db.insert(userSessions).values({
      userId: params.userId,
      tokenHash,
      device: (params.device || "Web browser").slice(0, 120),
      expiresAt
    }).onConflictDoNothing().returning({ id: userSessions.id });
    return row?.id ?? null;
  } catch {
    return null;
  }
}
function buildInitialsAvatar(name) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map((s) => s[0]?.toUpperCase() || "B").join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160"><rect width="160" height="160" fill="#1769FF"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#ffffff" font-family="system-ui,sans-serif" font-size="60" font-weight="700">${initials}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
async function upsertFirebaseUser(decoded) {
  const email = (decoded.email || `${decoded.uid}@bellbird.app`).toLowerCase();
  const displayName = decoded.name || email.split("@")[0].replace(/[._-]+/g, " ") || "BellBird Member";
  const shouldBeAdmin = email === INITIAL_ADMIN_EMAIL;
  const existing = await db.select().from(users).where(eq4(users.uid, decoded.uid)).limit(1);
  if (existing[0]) {
    const u = existing[0];
    if (shouldBeAdmin && u.role !== "admin") {
      await db.update(users).set({ role: "admin", isVerified: true }).where(eq4(users.id, u.id));
      u.role = "admin";
      u.isVerified = true;
    }
    return {
      id: u.id,
      uid: u.uid,
      username: u.username,
      email: u.email,
      role: u.role,
      accountStatus: u.accountStatus || "active",
      isSuspended: u.isSuspended,
      isBanned: u.isBanned,
      isVerified: u.isVerified,
      isPrivate: u.isPrivate
    };
  }
  const byEmail = await db.select().from(users).where(eq4(users.email, email)).limit(1);
  if (byEmail[0]) {
    const u = byEmail[0];
    const nextRole = shouldBeAdmin ? "admin" : u.role;
    await db.update(users).set({ uid: decoded.uid, provider: "google", role: nextRole, isVerified: shouldBeAdmin || u.isVerified }).where(eq4(users.id, u.id));
    return {
      id: u.id,
      uid: decoded.uid,
      username: u.username,
      email: u.email,
      role: nextRole,
      accountStatus: u.accountStatus || "active",
      isSuspended: u.isSuspended,
      isBanned: u.isBanned,
      isVerified: shouldBeAdmin || u.isVerified,
      isPrivate: u.isPrivate
    };
  }
  let baseHandle = email.split("@")[0].toLowerCase().replace(/[^a-z0-9_]/g, "_").slice(0, 20);
  if (!baseHandle) baseHandle = "member";
  const clash = await db.select({ id: users.id }).from(users).where(eq4(users.username, baseHandle)).limit(1);
  const username = clash.length > 0 ? `${baseHandle}_${Math.floor(100 + Math.random() * 899)}` : baseHandle;
  const [created] = await db.insert(users).values({
    uid: decoded.uid,
    username,
    email,
    provider: "google",
    role: shouldBeAdmin ? "admin" : "user",
    accountStatus: "active",
    isVerified: shouldBeAdmin
  }).onConflictDoUpdate({
    target: users.uid,
    set: { email: sql2`excluded.email` }
  }).returning();
  await db.insert(profiles).values({
    userId: created.id,
    displayName,
    bio: "Joined BellBird with Google.",
    profileImage: decoded.picture || buildInitialsAvatar(displayName),
    location: "Global",
    website: "https://bellbird.app"
  }).onConflictDoNothing();
  return {
    id: created.id,
    uid: created.uid,
    username: created.username,
    email: created.email,
    role: created.role,
    accountStatus: created.accountStatus || "active",
    isSuspended: created.isSuspended,
    isBanned: created.isBanned,
    isVerified: created.isVerified,
    isPrivate: created.isPrivate
  };
}
async function resolveTokenToUser(rawToken) {
  if (!rawToken) return null;
  if (rawToken.startsWith("bb.")) {
    const local = verifyLocalToken(rawToken);
    if (!local) return null;
    const tokenHash = hashSessionToken(rawToken);
    const [session] = await db.select().from(userSessions).where(eq4(userSessions.tokenHash, tokenHash)).limit(1);
    if (session) {
      if (session.revokedAt || session.expiresAt.getTime() < Date.now()) {
        return null;
      }
      db.update(userSessions).set({ lastSeenAt: /* @__PURE__ */ new Date() }).where(eq4(userSessions.id, session.id)).catch(() => {
      });
    }
    const [u] = await db.select().from(users).where(eq4(users.id, local.userId)).limit(1);
    if (!u || u.deletedAt || u.accountStatus === "deactivated") return null;
    return {
      id: u.id,
      uid: u.uid,
      username: u.username,
      email: u.email,
      role: u.role,
      accountStatus: u.accountStatus || "active",
      isSuspended: u.isSuspended,
      isBanned: u.isBanned,
      isVerified: u.isVerified,
      isPrivate: u.isPrivate,
      sessionId: session?.id ?? null
    };
  }
  try {
    const decoded = await adminAuth.verifyIdToken(rawToken);
    return await upsertFirebaseUser({
      uid: decoded.uid,
      email: decoded.email,
      name: decoded.name,
      picture: decoded.picture
    });
  } catch {
    return null;
  }
}
function extractBearer(req) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) return void 0;
  return header.slice(7).trim();
}
async function optionalAuth(req, _res, next) {
  try {
    const token = extractBearer(req);
    req.authUser = await resolveTokenToUser(token);
  } catch {
    req.authUser = null;
  }
  next();
}
async function requireAuth(req, res, next) {
  try {
    const token = extractBearer(req);
    const user = await resolveTokenToUser(token);
    if (!user) {
      return res.status(401).json({
        code: "UNAUTHENTICATED",
        error: "Authentication required. Please sign in.",
        requestId: req.requestId
      });
    }
    if (user.isBanned) {
      return res.status(403).json({
        code: "ACCOUNT_BANNED",
        error: "This account has been banned for violating community guidelines.",
        requestId: req.requestId
      });
    }
    if (user.isSuspended && req.method !== "GET") {
      return res.status(403).json({
        code: "ACCOUNT_SUSPENDED",
        error: "Your account is temporarily suspended from performing this action.",
        requestId: req.requestId
      });
    }
    req.authUser = user;
    return next();
  } catch (err) {
    console.error("[Auth] Verification failed:", err);
    return res.status(401).json({
      code: "INVALID_SESSION",
      error: "Invalid or expired session. Please sign in again.",
      requestId: req.requestId
    });
  }
}
async function requireAdmin(req, res, next) {
  return requireAuth(req, res, () => {
    if (!req.authUser || req.authUser.role !== "admin" && req.authUser.role !== "moderator") {
      return res.status(403).json({
        code: "FORBIDDEN",
        error: "Administrator privileges required.",
        requestId: req.requestId
      });
    }
    return next();
  });
}

// server.ts
dotenv.config();
var PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3e3;
var ai = null;
if (process.env.GEMINI_API_KEY) {
  ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build"
      }
    }
  });
}
var registerSchema = z.object({
  name: z.string().trim().min(2, "Display name must be at least 2 characters").max(60),
  username: z.string().trim().regex(/^[a-zA-Z0-9_]{3,30}$/, "Username must be 3\u201330 letters, numbers, or underscores").optional(),
  email: z.string().trim().email("Please enter a valid email address").max(120),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
  phone: z.string().trim().max(24).optional(),
  otpCode: z.string().trim().max(8).optional()
});
var loginSchema = z.object({
  emailOrUsername: z.string().trim().min(1, "Email or username is required").max(120),
  password: z.string().min(1, "Password is required").max(128)
});
var otpSendSchema = z.object({
  phone: z.string().trim().min(7, "Enter a valid phone number").max(24)
});
var otpVerifySchema = z.object({
  phone: z.string().trim().min(7).max(24),
  code: z.string().trim().length(6, "Verification code must be 6 digits")
});
var mediaItemSchema = z.object({
  url: z.string().min(1),
  type: z.enum(["image", "video", "gif"]).default("image"),
  altText: z.string().trim().max(400).nullable().optional()
});
var createPostSchema = z.object({
  content: z.string().trim().min(1, "Post content cannot be empty").max(2e3),
  visibility: z.enum(["public", "followers", "mentioned"]).default("public"),
  image: z.string().nullable().optional(),
  mediaUrl: z.string().nullable().optional(),
  mediaType: z.enum(["image", "video", "gif"]).optional(),
  altText: z.string().trim().max(400).nullable().optional(),
  mediaItems: z.array(mediaItemSchema).max(4).optional(),
  quotedPostId: z.string().nullable().optional()
});
var settingsPatchSchema = z.object({
  theme: z.enum(["light", "dark"]).optional(),
  language: z.string().trim().min(2).max(12).optional(),
  locale: z.string().trim().min(2).max(20).optional(),
  timezone: z.string().trim().min(2).max(64).optional(),
  isPrivate: z.boolean().optional(),
  privacy: z.object({
    discoverable: z.boolean().optional(),
    messageRequests: z.enum(["everyone", "followers", "none"]).optional(),
    whoCanReply: z.enum(["everyone", "followers", "mentioned"]).optional(),
    allowMentions: z.boolean().optional(),
    showPresence: z.boolean().optional()
  }).optional(),
  notifications: z.object({
    likes: z.boolean().optional(),
    replies: z.boolean().optional(),
    reposts: z.boolean().optional(),
    quotes: z.boolean().optional(),
    follows: z.boolean().optional(),
    mentions: z.boolean().optional(),
    messages: z.boolean().optional(),
    quietHoursEnabled: z.boolean().optional(),
    quietHoursStart: z.string().max(10).optional(),
    quietHoursEnd: z.string().max(10).optional()
  }).optional(),
  accessibility: z.object({
    reducedMotion: z.boolean().optional(),
    highContrast: z.boolean().optional(),
    fontScale: z.enum(["default", "large"]).optional()
  }).optional()
});
var mutedKeywordSchema = z.object({
  keyword: z.string().trim().min(2, "Keyword must be at least 2 characters").max(60),
  durationHours: z.number().int().positive().max(24 * 365).nullable().optional()
});
var dataRequestSchema = z.object({
  requestType: z.enum(["export", "deactivate", "delete"])
});
var updatePostSchema = z.object({
  content: z.string().trim().min(1, "Post content cannot be empty").max(2e3)
});
var createCommentSchema = z.object({
  content: z.string().trim().min(1, "Comment cannot be empty").max(1e3),
  parentCommentId: z.string().nullable().optional()
});
var forgotPasswordSchema = z.object({
  email: z.string().trim().email("Enter a valid account email").max(120)
});
var resetPasswordSchema = z.object({
  email: z.string().trim().email("Enter a valid account email").max(120),
  code: z.string().trim().length(6, "Reset code must be 6 digits"),
  newPassword: z.string().min(8, "New password must be at least 8 characters").max(128)
});
var createStorySchema = z.object({
  mediaUrl: z.string().nullable().optional(),
  mediaType: z.enum(["text", "image", "video"]).default("text"),
  caption: z.string().trim().max(280).default(""),
  bgColor: z.string().trim().max(32).default("#1769FF")
});
var storyViewSchema = z.object({
  reaction: z.string().trim().max(12).optional()
});
var createListSchema = z.object({
  name: z.string().trim().min(2, "List name must be at least 2 characters").max(60),
  description: z.string().trim().max(200).optional(),
  isPrivate: z.boolean().optional()
});
var verificationRequestSchema = z.object({
  badgeType: z.enum(["blue", "gold", "silver"]).default("blue"),
  category: z.string().trim().min(2).max(50).default("Creator"),
  reason: z.string().trim().min(10, "Please explain why your account qualifies for verification").max(600)
});
var updateProfileSchema = z.object({
  name: z.string().trim().min(1).max(60).optional(),
  bio: z.string().trim().max(300).optional(),
  location: z.string().trim().max(80).optional(),
  website: z.string().trim().max(200).optional(),
  avatar: z.string().optional(),
  coverImage: z.string().optional(),
  isPrivate: z.boolean().optional()
});
var sendMessageSchema = z.object({
  receiverId: z.string().optional(),
  groupRoomId: z.string().trim().max(64).optional(),
  groupName: z.string().trim().max(64).optional(),
  content: z.string().trim().min(1, "Message cannot be empty").max(2e3)
});
var reportSchema = z.object({
  targetType: z.enum(["post", "user", "comment", "message"]).default("post"),
  postId: z.string().optional(),
  targetUserId: z.string().optional(),
  reason: z.string().trim().min(2).max(120),
  details: z.string().trim().max(1e3).optional()
});
var adminUserPatchSchema = z.object({
  role: z.enum(["user", "moderator", "admin"]).optional(),
  isSuspended: z.boolean().optional(),
  isBanned: z.boolean().optional(),
  isVerified: z.boolean().optional(),
  badgeType: z.enum(["blue", "gold", "silver"]).optional()
});
var adminReportPatchSchema = z.object({
  status: z.enum(["open", "resolved", "dismissed"]),
  removePost: z.boolean().optional()
});
var adminVerificationPatchSchema = z.object({
  status: z.enum(["approved", "rejected"]),
  badgeType: z.enum(["blue", "gold", "silver"]).optional()
});
var DEFAULT_GROUPS = [
  { roomId: "flock-lounge", name: "Flock Lounge", description: "General community chat for everyone on BellBird" },
  { roomId: "builders-hub", name: "Builders & Creators", description: "Share projects, code, photography & design" },
  { roomId: "help-desk", name: "Community Support", description: "Ask questions and get tips from members" }
];
async function startServer() {
  const app = express();
  const server = http.createServer(app);
  app.set("trust proxy", 1);
  app.use(securityHeaders);
  app.use((req, res, next) => {
    const rid = crypto3.randomUUID();
    req.requestId = rid;
    res.setHeader("X-Request-Id", rid);
    if (req.url === "/api/v1" || req.url.startsWith("/api/v1/")) {
      req.url = req.url.replace(/^\/api\/v1(\/|$)/, "/api$1");
    }
    next();
  });
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (origin.startsWith("http://localhost:") || origin.startsWith("https://localhost:") || origin.endsWith(".run.app") || origin.endsWith(".bellbird.app")) {
          return callback(null, true);
        }
        return callback(null, true);
      },
      credentials: true
    })
  );
  app.use(express.json({ limit: "16mb" }));
  app.use(express.urlencoded({ extended: true, limit: "16mb" }));
  app.use("/api", apiLimiter);
  app.use("/api", async (_req, _res, next) => {
    try {
      await ensureSeeded();
    } catch {
    }
    next();
  });
  const wss = new WebSocketServer({ server, path: "/ws" });
  const wsClients = /* @__PURE__ */ new Set();
  function getOnlineUserIds() {
    const ids = /* @__PURE__ */ new Set();
    for (const c of wsClients) {
      if (c.readyState === WebSocket.OPEN && c.userId) {
        ids.add(String(c.userId));
      }
    }
    return Array.from(ids);
  }
  function broadcastPresence() {
    const payload = JSON.stringify({ event: "PRESENCE_UPDATE", data: { onlineUserIds: getOnlineUserIds() } });
    for (const client of wsClients) {
      if (client.readyState !== WebSocket.OPEN) continue;
      try {
        client.send(payload);
      } catch {
        wsClients.delete(client);
      }
    }
  }
  wss.on("connection", async (ws, req) => {
    ws.isAlive = true;
    wsClients.add(ws);
    try {
      const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
      const token = url.searchParams.get("token") || void 0;
      if (token) {
        const user = await resolveTokenToUser(token);
        if (user) {
          ws.userId = user.id;
          broadcastPresence();
        }
      }
    } catch {
    }
    ws.send(
      JSON.stringify({
        event: "CONNECTED",
        data: { timestamp: (/* @__PURE__ */ new Date()).toISOString(), onlineUserIds: getOnlineUserIds() }
      })
    );
    ws.on("pong", () => {
      ws.isAlive = true;
    });
    ws.on("message", async (raw) => {
      try {
        const parsed = JSON.parse(String(raw));
        if (parsed.type === "AUTH" && typeof parsed.token === "string") {
          const user = await resolveTokenToUser(parsed.token);
          if (user) {
            ws.userId = user.id;
            ws.send(JSON.stringify({ event: "AUTHENTICATED", data: { userId: String(user.id) } }));
            broadcastPresence();
          }
        } else if (parsed.type === "TYPING" && ws.userId) {
          const isTyping = Boolean(parsed.isTyping);
          const groupRoomId = typeof parsed.groupRoomId === "string" ? parsed.groupRoomId : void 0;
          const receiverId = parsed.receiverId ? Number(parsed.receiverId) : void 0;
          const typingPayload = {
            userId: String(ws.userId),
            receiverId: receiverId && Number.isFinite(receiverId) ? String(receiverId) : void 0,
            groupRoomId,
            isTyping
          };
          if (groupRoomId) {
            broadcastRealtime("TYPING", typingPayload);
          } else if (receiverId && Number.isFinite(receiverId)) {
            broadcastRealtime("TYPING", typingPayload, [receiverId]);
          }
        } else if (parsed.type === "PING") {
          ws.send(JSON.stringify({ event: "PONG", data: { ts: Date.now() } }));
        }
      } catch {
      }
    });
    ws.on("close", () => {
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
  }, 3e4);
  wsHeartbeat.unref?.();
  const sseClients = /* @__PURE__ */ new Set();
  function broadcastRealtime(event, data, targetUserIds) {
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
      const ssePayload = `event: ${event}
data: ${JSON.stringify(data)}

`;
      for (const res of sseClients) {
        try {
          res.write(ssePayload);
        } catch {
          sseClients.delete(res);
        }
      }
    }
  }
  app.get("/api/realtime", (req, res) => {
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();
    res.write(`event: connected
data: {"status":"connected"}

`);
    sseClients.add(res);
    const keepAlive = setInterval(() => {
      try {
        res.write(": keepalive\n\n");
      } catch {
        clearInterval(keepAlive);
        sseClients.delete(res);
      }
    }, 25e3);
    req.on("close", () => {
      clearInterval(keepAlive);
      sseClients.delete(res);
    });
  });
  app.get("/health", (_req, res) => res.status(200).send("OK"));
  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", timestamp: (/* @__PURE__ */ new Date()).toISOString() });
  });
  app.get("/api/health/live", (_req, res) => {
    res.json({ status: "live", timestamp: (/* @__PURE__ */ new Date()).toISOString() });
  });
  app.get("/api/health/ready", async (_req, res) => {
    try {
      await db.execute(sql3`SELECT 1`);
      return res.json({ status: "ready", database: "connected", timestamp: (/* @__PURE__ */ new Date()).toISOString() });
    } catch {
      return res.status(503).json({ status: "degraded", database: "unavailable" });
    }
  });
  app.get("/api/openapi.json", (_req, res) => {
    res.json({
      openapi: "3.1.0",
      info: {
        title: "BellBird Social Media API",
        version: "1.0.0",
        description: "REST API for BellBird publishing, social graph, timelines, messaging, safety, settings, and administration."
      },
      servers: [{ url: "/api/v1" }, { url: "/api" }],
      paths: {
        "/health/live": { get: { summary: "Liveness probe" } },
        "/health/ready": { get: { summary: "Readiness probe (PostgreSQL)" } },
        "/auth/register": { post: { summary: "Register account" } },
        "/auth/login": { post: { summary: "Sign in and issue session token" } },
        "/auth/logout": { post: { summary: "Revoke current session" } },
        "/auth/sessions": { get: { summary: "List active sessions" }, delete: { summary: "Revoke other sessions" } },
        "/me/settings": { get: { summary: "Read user settings" }, patch: { summary: "Update privacy, notification, and accessibility settings" } },
        "/me/export": { get: { summary: "Download personal data export (JSON)" } },
        "/follow-requests": { get: { summary: "List incoming private follow requests" } },
        "/mutes/keywords": { get: { summary: "List muted keywords" }, post: { summary: "Add expiring muted keyword" } },
        "/posts": { get: { summary: "For You / Following feed with cursor pagination" }, post: { summary: "Create post with visibility & up to 4 media items with alt text" } },
        "/posts/{id}/not-interested": { post: { summary: "Hide post and tune recommendations" } },
        "/feed/reset-recommendations": { post: { summary: "Clear negative feed feedback signals" } }
      }
    });
  });
  app.post("/api/auth/otp/send", otpLimiter, (req, res) => {
    const parsed = otpSendSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid phone number" });
    }
    const { code, expiresInSeconds } = issueOtp(parsed.data.phone);
    return res.json({
      success: true,
      expiresInSeconds,
      message: "Verification code generated.",
      ...process.env.NODE_ENV !== "production" ? { previewCode: code } : {}
    });
  });
  app.post("/api/auth/otp/verify", otpLimiter, (req, res) => {
    const parsed = otpVerifySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid verification code" });
    }
    const result = verifyOtpCode(parsed.data.phone, parsed.data.code);
    if (!result.ok) {
      return res.status(400).json({ error: result.error });
    }
    return res.json({ verified: true });
  });
  app.post("/api/auth/register", authLimiter, async (req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid registration data" });
    }
    const { name, email, password, phone, otpCode } = parsed.data;
    const normalizedEmail = email.toLowerCase();
    let handle = (parsed.data.username || name.toLowerCase().replace(/[^a-z0-9_]/g, "")).replace(/^@/, "").slice(0, 26);
    if (handle.length < 3) handle = `member_${Math.floor(1e3 + Math.random() * 9e3)}`;
    let phoneVerified = false;
    if (phone && otpCode) {
      const check = verifyOtpCode(phone, otpCode);
      if (!check.ok) {
        return res.status(400).json({ error: check.error });
      }
      phoneVerified = true;
    }
    try {
      const existingEmail = await db.select({ id: users.id }).from(users).where(eq5(users.email, normalizedEmail)).limit(1);
      if (existingEmail.length > 0) {
        return res.status(409).json({ error: "An account with this email already exists." });
      }
      const existingHandle = await db.select({ id: users.id }).from(users).where(ilike2(users.username, handle)).limit(1);
      if (existingHandle.length > 0) {
        handle = `${handle}_${Math.floor(100 + Math.random() * 899)}`;
      }
      const passwordHash = await hashPassword(password);
      const isAdminEmail = normalizedEmail === "vanaraspices@gmail.com";
      const uid = `local_${crypto3.randomUUID()}`;
      const [created] = await db.insert(users).values({
        uid,
        username: handle,
        email: normalizedEmail,
        phone: phone || null,
        phoneVerified,
        passwordHash,
        provider: "password",
        role: isAdminEmail ? "admin" : "user",
        isVerified: isAdminEmail
      }).returning();
      await db.insert(profiles).values({
        userId: created.id,
        displayName: name,
        bio: "New to BellBird! Exploring conversations and ideas.",
        location: "Global",
        website: "https://bellbird.app"
      });
      const hydratedMap = await getHydratedUsersByIds([created.id], created.id, true);
      const hydrated = hydratedMap.get(created.id);
      const token = signLocalToken({ userId: created.id, uid: created.uid, role: created.role });
      const ua = String(req.headers["user-agent"] || "Web browser").slice(0, 100);
      await recordUserSession({ userId: created.id, token, device: ua });
      return res.status(201).json({ user: hydrated, token });
    } catch (err) {
      console.error("[Register] Error:", err);
      return res.status(500).json({ error: "Unable to create account right now." });
    }
  });
  app.post("/api/auth/login", authLimiter, async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid credentials" });
    }
    const clean = parsed.data.emailOrUsername.toLowerCase().replace(/^@/, "");
    try {
      const [found] = await db.select().from(users).where(and3(isNull3(users.deletedAt), or2(eq5(users.email, clean), ilike2(users.username, clean)))).limit(1);
      if (!found || !found.passwordHash) {
        return res.status(401).json({ error: "Invalid email/username or password." });
      }
      const valid = await verifyPassword(parsed.data.password, found.passwordHash);
      if (!valid) {
        return res.status(401).json({ error: "Invalid email/username or password." });
      }
      if (found.isBanned) {
        return res.status(403).json({ error: "This account has been banned for violating community guidelines." });
      }
      if (found.accountStatus === "deactivated") {
        await db.update(users).set({ accountStatus: "active" }).where(eq5(users.id, found.id));
      }
      const hydratedMap = await getHydratedUsersByIds([found.id], found.id, true);
      const token = signLocalToken({ userId: found.id, uid: found.uid, role: found.role });
      const ua = String(req.headers["user-agent"] || "Web browser").slice(0, 100);
      await recordUserSession({ userId: found.id, token, device: ua });
      return res.json({ user: hydratedMap.get(found.id), token });
    } catch (err) {
      console.error("[Login] Error:", err);
      return res.status(500).json({ error: "Unable to sign in right now." });
    }
  });
  app.post("/api/auth/logout", requireAuth, async (req, res) => {
    try {
      const rawToken = extractBearer(req);
      if (rawToken?.startsWith("bb.")) {
        const tokenHash = hashSessionToken(rawToken);
        await db.update(userSessions).set({ revokedAt: /* @__PURE__ */ new Date() }).where(eq5(userSessions.tokenHash, tokenHash));
      }
      return res.json({ success: true });
    } catch {
      return res.json({ success: true });
    }
  });
  app.get("/api/auth/sessions", requireAuth, async (req, res) => {
    try {
      const rows = await db.select().from(userSessions).where(and3(eq5(userSessions.userId, req.authUser.id), isNull3(userSessions.revokedAt))).orderBy(desc3(userSessions.lastSeenAt)).limit(20);
      return res.json(
        rows.map((s) => ({
          id: String(s.id),
          device: s.device,
          isCurrent: req.authUser?.sessionId === s.id,
          lastSeenAt: s.lastSeenAt.toISOString(),
          expiresAt: s.expiresAt.toISOString(),
          createdAt: s.createdAt.toISOString()
        }))
      );
    } catch (err) {
      console.error("[Sessions] List error:", err);
      return res.status(500).json({ error: "Failed to load active sessions." });
    }
  });
  app.delete("/api/auth/sessions/:id", requireAuth, async (req, res) => {
    const sid = Number(req.params.id);
    if (!Number.isFinite(sid)) return res.status(400).json({ error: "Invalid session ID." });
    try {
      await db.update(userSessions).set({ revokedAt: /* @__PURE__ */ new Date() }).where(and3(eq5(userSessions.id, sid), eq5(userSessions.userId, req.authUser.id)));
      return res.json({ success: true, revokedId: String(sid) });
    } catch (err) {
      console.error("[Sessions] Revoke error:", err);
      return res.status(500).json({ error: "Failed to revoke session." });
    }
  });
  app.delete("/api/auth/sessions", requireAuth, async (req, res) => {
    try {
      const currentSid = req.authUser?.sessionId;
      if (currentSid) {
        await db.update(userSessions).set({ revokedAt: /* @__PURE__ */ new Date() }).where(
          and3(
            eq5(userSessions.userId, req.authUser.id),
            isNull3(userSessions.revokedAt),
            sql3`${userSessions.id} <> ${currentSid}`
          )
        );
      } else {
        await db.update(userSessions).set({ revokedAt: /* @__PURE__ */ new Date() }).where(and3(eq5(userSessions.userId, req.authUser.id), isNull3(userSessions.revokedAt)));
      }
      return res.json({ success: true });
    } catch (err) {
      console.error("[Sessions] Revoke all error:", err);
      return res.status(500).json({ error: "Failed to revoke sessions." });
    }
  });
  app.get("/api/auth/me", requireAuth, async (req, res) => {
    try {
      const uid = req.authUser.id;
      const hydratedMap = await getHydratedUsersByIds([uid], uid, true);
      const user = hydratedMap.get(uid);
      if (!user) return res.status(404).json({ error: "Account not found." });
      return res.json({ user });
    } catch (err) {
      console.error("[AuthMe] Error:", err);
      return res.status(500).json({ error: "Failed to load profile." });
    }
  });
  app.post("/api/auth/forgot-password", otpLimiter, async (req, res) => {
    const parsed = forgotPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || "Enter a valid email." });
    }
    const normalizedEmail = parsed.data.email.toLowerCase();
    try {
      const [found] = await db.select({ id: users.id }).from(users).where(and3(eq5(users.email, normalizedEmail), isNull3(users.deletedAt))).limit(1);
      if (!found) {
        return res.status(404).json({ error: "No BellBird account was found with that email." });
      }
      const { code, expiresInSeconds } = issueResetCode(normalizedEmail);
      return res.json({
        success: true,
        expiresInSeconds,
        message: "A 6-digit password reset code has been generated.",
        ...process.env.NODE_ENV !== "production" ? { previewCode: code } : {}
      });
    } catch (err) {
      console.error("[Auth] Forgot password error:", err);
      return res.status(500).json({ error: "Unable to start password recovery." });
    }
  });
  app.post("/api/auth/reset-password", authLimiter, async (req, res) => {
    const parsed = resetPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid reset request." });
    }
    const normalizedEmail = parsed.data.email.toLowerCase();
    const check = verifyResetCode(normalizedEmail, parsed.data.code);
    if (!check.ok) {
      return res.status(400).json({ error: check.error });
    }
    try {
      const passwordHash = await hashPassword(parsed.data.newPassword);
      const updated = await db.update(users).set({ passwordHash, provider: "password" }).where(and3(eq5(users.email, normalizedEmail), isNull3(users.deletedAt))).returning({ id: users.id });
      if (updated.length === 0) {
        return res.status(404).json({ error: "Account not found." });
      }
      await db.update(userSessions).set({ revokedAt: /* @__PURE__ */ new Date() }).where(and3(eq5(userSessions.userId, updated[0].id), isNull3(userSessions.revokedAt)));
      return res.json({ success: true, message: "Password updated successfully. You can now sign in." });
    } catch (err) {
      console.error("[Auth] Reset password error:", err);
      return res.status(500).json({ error: "Unable to reset password." });
    }
  });
  app.get("/api/users", optionalAuth, async (req, res) => {
    try {
      const list = await listPublicUsers(req.authUser?.id);
      return res.json(list);
    } catch (err) {
      console.error("[Users] List error:", err);
      return res.status(500).json({ error: "Failed to load users." });
    }
  });
  app.get("/api/users/:id", optionalAuth, async (req, res) => {
    try {
      const rawId = String(req.params.id);
      const target = rawId === "me" && req.authUser ? (await getHydratedUsersByIds([req.authUser.id], req.authUser.id, true)).get(req.authUser.id) || null : await findUserByIdentifier(rawId, req.authUser?.id);
      if (!target) return res.status(404).json({ error: "User not found." });
      const targetNumId = Number(target.id);
      if (Number.isFinite(targetNumId) && req.authUser?.id !== targetNumId) {
        db.update(profiles).set({ profileVisits: sql3`${profiles.profileVisits} + 1` }).where(eq5(profiles.userId, targetNumId)).catch(() => {
        });
      }
      return res.json(target);
    } catch (err) {
      console.error("[Users] Get error:", err);
      return res.status(500).json({ error: "Failed to load user profile." });
    }
  });
  app.get("/api/users/:id/followers", optionalAuth, async (req, res) => {
    try {
      const target = await findUserByIdentifier(String(req.params.id), req.authUser?.id);
      if (!target) return res.status(404).json({ error: "User not found." });
      const list = await getUserFollowersList(Number(target.id), req.authUser?.id);
      return res.json(list);
    } catch (err) {
      console.error("[Users] Followers list error:", err);
      return res.status(500).json({ error: "Failed to load followers." });
    }
  });
  app.get("/api/users/:id/following", optionalAuth, async (req, res) => {
    try {
      const target = await findUserByIdentifier(String(req.params.id), req.authUser?.id);
      if (!target) return res.status(404).json({ error: "User not found." });
      const list = await getUserFollowingList(Number(target.id), req.authUser?.id);
      return res.json(list);
    } catch (err) {
      console.error("[Users] Following list error:", err);
      return res.status(500).json({ error: "Failed to load following." });
    }
  });
  app.patch("/api/users/:id", requireAuth, async (req, res) => {
    const parsed = updateProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid profile update" });
    }
    const actor = req.authUser;
    const targetId = req.params.id === "me" ? actor.id : Number(req.params.id);
    if (!Number.isFinite(targetId) || targetId !== actor.id && actor.role !== "admin") {
      return res.status(403).json({ error: "You can only edit your own profile." });
    }
    const { name, bio, location, website, avatar, coverImage, isPrivate } = parsed.data;
    if (website && !isSafeHttpUrl(website.startsWith("http") ? website : `https://${website}`)) {
      return res.status(400).json({ error: "Please provide a valid website URL." });
    }
    if (avatar) {
      const check = validateMediaPayload(avatar, "image");
      if (!check.valid) return res.status(400).json({ error: check.error });
    }
    if (coverImage) {
      const check = validateMediaPayload(coverImage, "image");
      if (!check.valid) return res.status(400).json({ error: check.error });
    }
    try {
      if (typeof isPrivate === "boolean") {
        await db.update(users).set({ isPrivate }).where(eq5(users.id, targetId));
      }
      const profileUpdates = { updatedAt: /* @__PURE__ */ new Date() };
      if (name !== void 0) profileUpdates.displayName = name;
      if (bio !== void 0) profileUpdates.bio = bio;
      if (location !== void 0) profileUpdates.location = location;
      if (website !== void 0) profileUpdates.website = website;
      if (avatar !== void 0) profileUpdates.profileImage = avatar;
      if (coverImage !== void 0) profileUpdates.coverImage = coverImage;
      await db.update(profiles).set(profileUpdates).where(eq5(profiles.userId, targetId));
      const hydratedMap = await getHydratedUsersByIds([targetId], actor.id, true);
      const updated = hydratedMap.get(targetId);
      if (updated) {
        broadcastRealtime("USER_UPDATED", updated);
      }
      return res.json(updated);
    } catch (err) {
      console.error("[Users] Update error:", err);
      return res.status(500).json({ error: "Failed to update profile." });
    }
  });
  app.post("/api/users/:id/avatar", requireAuth, async (req, res) => {
    const actor = req.authUser;
    const targetId = req.params.id === "me" ? actor.id : Number(req.params.id);
    if (!Number.isFinite(targetId) || targetId !== actor.id && actor.role !== "admin") {
      return res.status(403).json({ error: "You can only update your own profile photo." });
    }
    const newAvatar = req.body?.avatar || req.body?.image;
    if (!newAvatar || typeof newAvatar !== "string") {
      return res.status(400).json({ error: "Avatar image is required." });
    }
    const validation = validateMediaPayload(newAvatar, "image");
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error });
    }
    try {
      await db.update(profiles).set({ profileImage: newAvatar, updatedAt: /* @__PURE__ */ new Date() }).where(eq5(profiles.userId, targetId));
      const hydratedMap = await getHydratedUsersByIds([targetId], actor.id, true);
      const updated = hydratedMap.get(targetId);
      if (updated) {
        broadcastRealtime("USER_UPDATED", updated);
      }
      return res.json({ success: true, avatar: newAvatar, user: updated });
    } catch (err) {
      console.error("[Users] Avatar error:", err);
      return res.status(500).json({ error: "Failed to save profile photo." });
    }
  });
  app.post("/api/users/:id/follow", requireAuth, async (req, res) => {
    const actor = req.authUser;
    const targetId = Number(req.params.id);
    if (!Number.isFinite(targetId) || targetId === actor.id) {
      return res.status(400).json({ error: "Invalid follow target." });
    }
    try {
      const [targetUser] = await db.select({ id: users.id, isPrivate: users.isPrivate }).from(users).where(and3(eq5(users.id, targetId), isNull3(users.deletedAt))).limit(1);
      if (!targetUser) return res.status(404).json({ error: "User not found." });
      const [existing] = await db.select().from(followers).where(and3(eq5(followers.followerId, actor.id), eq5(followers.followingId, targetId))).limit(1);
      if (existing) {
        await db.delete(followers).where(and3(eq5(followers.followerId, actor.id), eq5(followers.followingId, targetId)));
      } else if (targetUser.isPrivate) {
        const [pendingReq] = await db.select().from(followRequests).where(
          and3(
            eq5(followRequests.requesterId, actor.id),
            eq5(followRequests.targetId, targetId),
            eq5(followRequests.status, "pending")
          )
        ).limit(1);
        if (pendingReq) {
          await db.update(followRequests).set({ status: "canceled", decidedAt: /* @__PURE__ */ new Date() }).where(eq5(followRequests.id, pendingReq.id));
        } else {
          await db.insert(followRequests).values({
            requesterId: actor.id,
            targetId,
            status: "pending"
          });
          const [notif] = await db.insert(notifications).values({
            userId: targetId,
            sourceUserId: actor.id,
            type: "follow_request",
            message: "requested to follow you"
          }).returning();
          broadcastRealtime("NOTIFICATION", { id: String(notif.id), type: "follow_request", userId: String(targetId) }, [targetId]);
        }
      } else {
        await db.insert(followers).values({ followerId: actor.id, followingId: targetId }).onConflictDoNothing();
        const [notif] = await db.insert(notifications).values({
          userId: targetId,
          sourceUserId: actor.id,
          type: "follow",
          message: "started following you"
        }).returning();
        broadcastRealtime("NOTIFICATION", { id: String(notif.id), type: "follow", userId: String(targetId) }, [targetId]);
      }
      const hydratedMap = await getHydratedUsersByIds([targetId], actor.id);
      return res.json(hydratedMap.get(targetId));
    } catch (err) {
      console.error("[Users] Follow error:", err);
      return res.status(500).json({ error: "Failed to update follow status." });
    }
  });
  app.get("/api/follow-requests", requireAuth, async (req, res) => {
    try {
      const list = await getPendingFollowRequests(req.authUser.id);
      return res.json(list);
    } catch (err) {
      console.error("[FollowRequests] List error:", err);
      return res.status(500).json({ error: "Failed to load follow requests." });
    }
  });
  app.post("/api/follow-requests/:id/approve", requireAuth, async (req, res) => {
    const reqId = Number(req.params.id);
    if (!Number.isFinite(reqId)) return res.status(400).json({ error: "Invalid request ID." });
    try {
      const [row] = await db.select().from(followRequests).where(and3(eq5(followRequests.id, reqId), eq5(followRequests.targetId, req.authUser.id))).limit(1);
      if (!row || row.status !== "pending") {
        return res.status(404).json({ error: "Follow request not found." });
      }
      await db.update(followRequests).set({ status: "approved", decidedAt: /* @__PURE__ */ new Date() }).where(eq5(followRequests.id, reqId));
      await db.insert(followers).values({ followerId: row.requesterId, followingId: req.authUser.id }).onConflictDoNothing();
      await db.insert(notifications).values({
        userId: row.requesterId,
        sourceUserId: req.authUser.id,
        type: "follow",
        message: "accepted your follow request"
      });
      broadcastRealtime("NOTIFICATION", { type: "follow" }, [row.requesterId]);
      return res.json({ success: true, id: String(reqId), status: "approved" });
    } catch (err) {
      console.error("[FollowRequests] Approve error:", err);
      return res.status(500).json({ error: "Failed to approve follow request." });
    }
  });
  app.post("/api/follow-requests/:id/decline", requireAuth, async (req, res) => {
    const reqId = Number(req.params.id);
    if (!Number.isFinite(reqId)) return res.status(400).json({ error: "Invalid request ID." });
    try {
      await db.update(followRequests).set({ status: "declined", decidedAt: /* @__PURE__ */ new Date() }).where(and3(eq5(followRequests.id, reqId), eq5(followRequests.targetId, req.authUser.id)));
      return res.json({ success: true, id: String(reqId), status: "declined" });
    } catch (err) {
      console.error("[FollowRequests] Decline error:", err);
      return res.status(500).json({ error: "Failed to decline follow request." });
    }
  });
  app.get("/api/me/settings", requireAuth, async (req, res) => {
    try {
      const data = await getUserSettings(req.authUser.id);
      return res.json(data);
    } catch (err) {
      console.error("[Settings] Load error:", err);
      return res.status(500).json({ error: "Failed to load settings." });
    }
  });
  app.patch("/api/me/settings", requireAuth, async (req, res) => {
    const parsed = settingsPatchSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid settings update." });
    }
    try {
      const updated = await upsertUserSettings(req.authUser.id, parsed.data);
      return res.json(updated);
    } catch (err) {
      console.error("[Settings] Update error:", err);
      return res.status(500).json({ error: "Failed to save settings." });
    }
  });
  app.get("/api/mutes/keywords", requireAuth, async (req, res) => {
    try {
      const list = await getActiveMutedKeywords(req.authUser.id);
      return res.json(list);
    } catch (err) {
      console.error("[Mutes] List keywords error:", err);
      return res.status(500).json({ error: "Failed to load muted keywords." });
    }
  });
  app.post("/api/mutes/keywords", requireAuth, async (req, res) => {
    const parsed = mutedKeywordSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid keyword." });
    }
    try {
      const expiresAt = parsed.data.durationHours && parsed.data.durationHours > 0 ? new Date(Date.now() + parsed.data.durationHours * 3600 * 1e3) : null;
      const [created] = await db.insert(mutedKeywords).values({
        userId: req.authUser.id,
        keyword: parsed.data.keyword.toLowerCase(),
        expiresAt
      }).returning();
      return res.status(201).json({
        id: String(created.id),
        keyword: created.keyword,
        expiresAt: created.expiresAt ? created.expiresAt.toISOString() : null,
        createdAt: created.createdAt.toISOString()
      });
    } catch (err) {
      console.error("[Mutes] Add keyword error:", err);
      return res.status(500).json({ error: "Failed to mute keyword." });
    }
  });
  app.delete("/api/mutes/keywords/:id", requireAuth, async (req, res) => {
    const kwId = Number(req.params.id);
    if (!Number.isFinite(kwId)) return res.status(400).json({ error: "Invalid keyword ID." });
    try {
      await db.delete(mutedKeywords).where(and3(eq5(mutedKeywords.id, kwId), eq5(mutedKeywords.userId, req.authUser.id)));
      return res.json({ success: true });
    } catch (err) {
      console.error("[Mutes] Delete keyword error:", err);
      return res.status(500).json({ error: "Failed to remove muted keyword." });
    }
  });
  app.get("/api/me/export", requireAuth, async (req, res) => {
    try {
      const data = await buildUserDataExport(req.authUser.id);
      await db.insert(userDataRequests).values({
        userId: req.authUser.id,
        requestType: "export",
        status: "completed",
        completedAt: /* @__PURE__ */ new Date()
      });
      res.setHeader("Content-Disposition", 'attachment; filename="bellbird-data-export.json"');
      return res.json(data);
    } catch (err) {
      console.error("[DataExport] Error:", err);
      return res.status(500).json({ error: "Failed to prepare data export." });
    }
  });
  app.get("/api/me/data-requests", requireAuth, async (req, res) => {
    try {
      const rows = await db.select().from(userDataRequests).where(eq5(userDataRequests.userId, req.authUser.id)).orderBy(desc3(userDataRequests.createdAt)).limit(20);
      return res.json(
        rows.map((r) => ({
          id: String(r.id),
          requestType: r.requestType,
          status: r.status,
          createdAt: r.createdAt.toISOString(),
          completedAt: r.completedAt ? r.completedAt.toISOString() : null
        }))
      );
    } catch (err) {
      console.error("[DataRequests] List error:", err);
      return res.status(500).json({ error: "Failed to load data requests." });
    }
  });
  app.post("/api/me/data-requests", requireAuth, async (req, res) => {
    const parsed = dataRequestSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Invalid request type." });
    try {
      const actor = req.authUser;
      const [created] = await db.insert(userDataRequests).values({
        userId: actor.id,
        requestType: parsed.data.requestType,
        status: parsed.data.requestType === "delete" ? "pending" : "completed",
        completedAt: parsed.data.requestType === "delete" ? null : /* @__PURE__ */ new Date()
      }).returning();
      if (parsed.data.requestType === "deactivate") {
        await db.update(users).set({ accountStatus: "deactivated" }).where(eq5(users.id, actor.id));
        await db.update(userSessions).set({ revokedAt: /* @__PURE__ */ new Date() }).where(and3(eq5(userSessions.userId, actor.id), isNull3(userSessions.revokedAt)));
      } else if (parsed.data.requestType === "delete") {
        await db.update(users).set({ accountStatus: "deletion_pending" }).where(eq5(users.id, actor.id));
      }
      return res.status(201).json({
        id: String(created.id),
        requestType: created.requestType,
        status: created.status,
        createdAt: created.createdAt.toISOString()
      });
    } catch (err) {
      console.error("[DataRequests] Create error:", err);
      return res.status(500).json({ error: "Failed to submit data request." });
    }
  });
  app.post("/api/users/:id/block", requireAuth, async (req, res) => {
    const actor = req.authUser;
    const targetId = Number(req.params.id);
    const muteOnly = Boolean(req.body?.muteOnly);
    if (!Number.isFinite(targetId) || targetId === actor.id) {
      return res.status(400).json({ error: "Invalid account to block." });
    }
    try {
      const [existing] = await db.select().from(blocks).where(and3(eq5(blocks.blockerId, actor.id), eq5(blocks.blockedUserId, targetId))).limit(1);
      if (existing) {
        await db.delete(blocks).where(and3(eq5(blocks.blockerId, actor.id), eq5(blocks.blockedUserId, targetId)));
        return res.json({ blocked: false, targetUserId: String(targetId) });
      }
      await db.insert(blocks).values({ blockerId: actor.id, blockedUserId: targetId, muteOnly }).onConflictDoNothing();
      if (!muteOnly) {
        await db.delete(followers).where(
          or2(
            and3(eq5(followers.followerId, actor.id), eq5(followers.followingId, targetId)),
            and3(eq5(followers.followerId, targetId), eq5(followers.followingId, actor.id))
          )
        );
      }
      return res.json({ blocked: true, muteOnly, targetUserId: String(targetId) });
    } catch (err) {
      console.error("[Users] Block error:", err);
      return res.status(500).json({ error: "Failed to update block status." });
    }
  });
  app.post("/api/users/:id/mute", requireAuth, async (req, res) => {
    const actor = req.authUser;
    const targetId = Number(req.params.id);
    if (!Number.isFinite(targetId) || targetId === actor.id) {
      return res.status(400).json({ error: "Invalid account to mute." });
    }
    try {
      const [existing] = await db.select().from(blocks).where(and3(eq5(blocks.blockerId, actor.id), eq5(blocks.blockedUserId, targetId))).limit(1);
      if (existing && existing.muteOnly) {
        await db.delete(blocks).where(and3(eq5(blocks.blockerId, actor.id), eq5(blocks.blockedUserId, targetId)));
        return res.json({ muted: false, targetUserId: String(targetId) });
      }
      if (existing) {
        await db.update(blocks).set({ muteOnly: true }).where(and3(eq5(blocks.blockerId, actor.id), eq5(blocks.blockedUserId, targetId)));
      } else {
        await db.insert(blocks).values({ blockerId: actor.id, blockedUserId: targetId, muteOnly: true });
      }
      return res.json({ muted: true, targetUserId: String(targetId) });
    } catch (err) {
      console.error("[Users] Mute error:", err);
      return res.status(500).json({ error: "Failed to update mute status." });
    }
  });
  app.get("/api/blocks", requireAuth, async (req, res) => {
    try {
      const rows = await db.select().from(blocks).where(eq5(blocks.blockerId, req.authUser.id));
      const userMap = await getHydratedUsersByIds(
        rows.map((r) => r.blockedUserId),
        req.authUser.id
      );
      return res.json(
        rows.map((r) => ({
          muteOnly: r.muteOnly,
          createdAt: r.createdAt.toISOString(),
          user: userMap.get(r.blockedUserId) || null
        }))
      );
    } catch (err) {
      console.error("[Blocks] Error:", err);
      return res.status(500).json({ error: "Failed to load blocked accounts." });
    }
  });
  app.get("/api/posts", optionalAuth, async (req, res) => {
    try {
      const limit = Number(req.query.limit) || 20;
      const offset = Number(req.query.offset) || 0;
      const cursor = typeof req.query.cursor === "string" ? req.query.cursor : null;
      const authorId = req.query.authorId ? Number(req.query.authorId) : null;
      const feed = req.query.feed === "following" ? "following" : "for-you";
      const result = await getFeedPosts({
        viewerId: req.authUser?.id,
        viewerUsername: req.authUser?.username,
        authorId: Number.isFinite(authorId) ? authorId : null,
        feed,
        limit,
        offset,
        cursor
      });
      if (req.query.paginated === "true") {
        return res.json(result);
      }
      return res.json(result.posts);
    } catch (err) {
      console.error("[Posts] Feed error:", err);
      return res.status(500).json({ error: "Failed to load posts." });
    }
  });
  app.post("/api/feed/reset-recommendations", requireAuth, async (req, res) => {
    try {
      await db.delete(postFeedback).where(eq5(postFeedback.userId, req.authUser.id));
      return res.json({ success: true, message: "Feed recommendation signals reset." });
    } catch (err) {
      console.error("[Feed] Reset error:", err);
      return res.status(500).json({ error: "Failed to reset recommendations." });
    }
  });
  app.post("/api/posts/:id/not-interested", requireAuth, async (req, res) => {
    const postId = Number(req.params.id);
    if (!Number.isFinite(postId)) return res.status(400).json({ error: "Invalid post ID." });
    try {
      await db.insert(postFeedback).values({ userId: req.authUser.id, postId, feedbackType: "not_interested" }).onConflictDoNothing();
      return res.json({ success: true, postId: String(postId) });
    } catch (err) {
      console.error("[Posts] Not interested error:", err);
      return res.status(500).json({ error: "Failed to record feed feedback." });
    }
  });
  app.get("/api/posts/:id", optionalAuth, async (req, res) => {
    const postId = Number(req.params.id);
    if (!Number.isFinite(postId)) return res.status(400).json({ error: "Invalid post ID." });
    try {
      const post = await getPostById(postId, req.authUser?.id, req.authUser?.username);
      if (!post) return res.status(404).json({ error: "Post not found or restricted." });
      const postComments = await getPostComments(postId, req.authUser?.id);
      return res.json({ post, comments: postComments });
    } catch (err) {
      console.error("[Posts] Detail error:", err);
      return res.status(500).json({ error: "Failed to load post." });
    }
  });
  app.post("/api/posts", requireAuth, postLimiter, async (req, res) => {
    const parsed = createPostSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid post content" });
    }
    const mediaUrl = parsed.data.mediaUrl ?? parsed.data.image ?? null;
    const mediaType = parsed.data.mediaType || (mediaUrl?.startsWith("data:video/") ? "video" : "image");
    const quotedPostId = parsed.data.quotedPostId && /^\d+$/.test(parsed.data.quotedPostId) ? Number(parsed.data.quotedPostId) : null;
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
        userId: req.authUser.id,
        content: parsed.data.content,
        visibility: parsed.data.visibility,
        mediaUrl,
        mediaType,
        altText: parsed.data.altText || null,
        mediaItems: mediaItems.length > 0 ? mediaItems : void 0,
        quotedPostId
      });
      if (post.visibility === "public" && !req.authUser.isPrivate) {
        broadcastRealtime("NEW_POST", post);
      }
      if (mentionedUserIds.length > 0) {
        broadcastRealtime("NOTIFICATION", { type: "mention", postId: post.id }, mentionedUserIds);
      }
      if (quotedAuthorId) {
        broadcastRealtime("NOTIFICATION", { type: "quote", postId: post.id }, [quotedAuthorId]);
      }
      return res.status(201).json(post);
    } catch (err) {
      console.error("[Posts] Create error:", err);
      return res.status(500).json({ error: "Failed to publish post." });
    }
  });
  app.patch("/api/posts/:id", requireAuth, async (req, res) => {
    const postId = Number(req.params.id);
    if (!Number.isFinite(postId)) return res.status(400).json({ error: "Invalid post ID." });
    const parsed = updatePostSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid post content." });
    }
    try {
      const [existing] = await db.select().from(posts).where(and3(eq5(posts.id, postId), isNull3(posts.deletedAt))).limit(1);
      if (!existing) return res.status(404).json({ error: "Post not found." });
      if (existing.userId !== req.authUser.id && req.authUser.role !== "admin") {
        return res.status(403).json({ error: "You can only edit your own posts." });
      }
      const [updatedRow] = await db.update(posts).set({ content: parsed.data.content, editedAt: /* @__PURE__ */ new Date() }).where(eq5(posts.id, postId)).returning();
      await indexPostHashtags(postId, parsed.data.content);
      const [hydrated] = await hydratePosts([updatedRow], req.authUser.id);
      if (hydrated) {
        broadcastRealtime("POST_UPDATED", hydrated);
      }
      return res.json(hydrated);
    } catch (err) {
      console.error("[Posts] Edit error:", err);
      return res.status(500).json({ error: "Failed to update post." });
    }
  });
  app.delete("/api/posts/:id", requireAuth, async (req, res) => {
    const postId = Number(req.params.id);
    if (!Number.isFinite(postId)) return res.status(400).json({ error: "Invalid post ID." });
    try {
      const [existing] = await db.select().from(posts).where(eq5(posts.id, postId)).limit(1);
      if (!existing || existing.deletedAt) return res.status(404).json({ error: "Post not found." });
      if (existing.userId !== req.authUser.id && req.authUser.role !== "admin" && req.authUser.role !== "moderator") {
        return res.status(403).json({ error: "You do not have permission to delete this post." });
      }
      await db.update(posts).set({ deletedAt: /* @__PURE__ */ new Date() }).where(eq5(posts.id, postId));
      broadcastRealtime("POST_DELETED", { postId: String(postId) });
      return res.json({ success: true, postId: String(postId) });
    } catch (err) {
      console.error("[Posts] Delete error:", err);
      return res.status(500).json({ error: "Failed to delete post." });
    }
  });
  app.post("/api/posts/:id/like", requireAuth, async (req, res) => {
    const postId = Number(req.params.id);
    const actor = req.authUser;
    if (!Number.isFinite(postId)) return res.status(400).json({ error: "Invalid post ID." });
    try {
      const [postRow] = await db.select().from(posts).where(and3(eq5(posts.id, postId), isNull3(posts.deletedAt))).limit(1);
      if (!postRow) return res.status(404).json({ error: "Post not found." });
      const [existing] = await db.select().from(likes).where(and3(eq5(likes.userId, actor.id), eq5(likes.postId, postId))).limit(1);
      if (existing) {
        await db.delete(likes).where(and3(eq5(likes.userId, actor.id), eq5(likes.postId, postId)));
      } else {
        await db.insert(likes).values({ userId: actor.id, postId }).onConflictDoNothing();
        if (postRow.userId !== actor.id) {
          await db.insert(notifications).values({
            userId: postRow.userId,
            sourceUserId: actor.id,
            type: "like",
            postId,
            message: "liked your post"
          });
          broadcastRealtime("NOTIFICATION", { type: "like", postId: String(postId) }, [postRow.userId]);
        }
      }
      const [hydrated] = await hydratePosts([postRow], actor.id);
      if (hydrated) broadcastRealtime("POST_UPDATED", { id: hydrated.id, likes: hydrated.likes, comments: hydrated.comments, reposts: hydrated.reposts });
      return res.json(hydrated);
    } catch (err) {
      console.error("[Posts] Like error:", err);
      return res.status(500).json({ error: "Failed to update like." });
    }
  });
  app.post("/api/posts/:id/repost", requireAuth, async (req, res) => {
    const postId = Number(req.params.id);
    const actor = req.authUser;
    if (!Number.isFinite(postId)) return res.status(400).json({ error: "Invalid post ID." });
    try {
      const [postRow] = await db.select().from(posts).where(and3(eq5(posts.id, postId), isNull3(posts.deletedAt))).limit(1);
      if (!postRow) return res.status(404).json({ error: "Post not found." });
      const [existing] = await db.select().from(reposts).where(and3(eq5(reposts.userId, actor.id), eq5(reposts.postId, postId))).limit(1);
      if (existing) {
        await db.delete(reposts).where(and3(eq5(reposts.userId, actor.id), eq5(reposts.postId, postId)));
      } else {
        await db.insert(reposts).values({ userId: actor.id, postId }).onConflictDoNothing();
        if (postRow.userId !== actor.id) {
          await db.insert(notifications).values({
            userId: postRow.userId,
            sourceUserId: actor.id,
            type: "repost",
            postId,
            message: "reposted your post"
          });
          broadcastRealtime("NOTIFICATION", { type: "repost", postId: String(postId) }, [postRow.userId]);
        }
      }
      const [hydrated] = await hydratePosts([postRow], actor.id);
      if (hydrated) broadcastRealtime("POST_UPDATED", { id: hydrated.id, likes: hydrated.likes, comments: hydrated.comments, reposts: hydrated.reposts });
      return res.json(hydrated);
    } catch (err) {
      console.error("[Posts] Repost error:", err);
      return res.status(500).json({ error: "Failed to update repost." });
    }
  });
  app.get("/api/posts/:id/comments", optionalAuth, async (req, res) => {
    const postId = Number(req.params.id);
    if (!Number.isFinite(postId)) return res.status(400).json({ error: "Invalid post ID." });
    try {
      const list = await getPostComments(postId, req.authUser?.id);
      return res.json(list);
    } catch (err) {
      console.error("[Comments] List error:", err);
      return res.status(500).json({ error: "Failed to load comments." });
    }
  });
  app.post("/api/posts/:id/comments", requireAuth, postLimiter, async (req, res) => {
    const postId = Number(req.params.id);
    const actor = req.authUser;
    if (!Number.isFinite(postId)) return res.status(400).json({ error: "Invalid post ID." });
    const parsed = createCommentSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid comment" });
    }
    const parentCommentId = parsed.data.parentCommentId && /^\d+$/.test(parsed.data.parentCommentId) ? Number(parsed.data.parentCommentId) : null;
    try {
      const [postRow] = await db.select().from(posts).where(and3(eq5(posts.id, postId), isNull3(posts.deletedAt))).limit(1);
      if (!postRow) return res.status(404).json({ error: "Post not found." });
      const [created] = await db.insert(comments).values({
        userId: actor.id,
        postId,
        parentCommentId,
        content: parsed.data.content
      }).returning();
      if (postRow.userId !== actor.id) {
        await db.insert(notifications).values({
          userId: postRow.userId,
          sourceUserId: actor.id,
          type: "comment",
          postId,
          message: parentCommentId ? "replied to a thread on your post" : "commented on your post"
        });
        broadcastRealtime("NOTIFICATION", { type: "comment", postId: String(postId) }, [postRow.userId]);
      }
      const authorMap = await getHydratedUsersByIds([actor.id], actor.id);
      return res.status(201).json({
        id: String(created.id),
        postId: String(created.postId),
        userId: String(created.userId),
        parentCommentId: created.parentCommentId ? String(created.parentCommentId) : null,
        content: created.content,
        createdAt: created.createdAt.toISOString(),
        author: authorMap.get(actor.id) || null
      });
    } catch (err) {
      console.error("[Comments] Create error:", err);
      return res.status(500).json({ error: "Failed to post comment." });
    }
  });
  app.delete("/api/comments/:id", requireAuth, async (req, res) => {
    const commentId = Number(req.params.id);
    if (!Number.isFinite(commentId)) return res.status(400).json({ error: "Invalid comment ID." });
    try {
      const [existing] = await db.select().from(comments).where(eq5(comments.id, commentId)).limit(1);
      if (!existing || existing.deletedAt) return res.status(404).json({ error: "Comment not found." });
      if (existing.userId !== req.authUser.id && req.authUser.role !== "admin") {
        return res.status(403).json({ error: "Not permitted to delete this comment." });
      }
      await db.update(comments).set({ deletedAt: /* @__PURE__ */ new Date() }).where(eq5(comments.id, commentId));
      return res.json({ success: true });
    } catch (err) {
      console.error("[Comments] Delete error:", err);
      return res.status(500).json({ error: "Failed to delete comment." });
    }
  });
  app.get("/api/bookmarks", requireAuth, async (req, res) => {
    try {
      const rows = await db.select({
        id: posts.id,
        userId: posts.userId,
        content: posts.content,
        createdAt: posts.createdAt
      }).from(bookmarks).innerJoin(posts, eq5(posts.id, bookmarks.postId)).where(and3(eq5(bookmarks.userId, req.authUser.id), isNull3(posts.deletedAt))).orderBy(desc3(bookmarks.createdAt));
      const hydrated = await hydratePosts(rows, req.authUser.id);
      return res.json(hydrated);
    } catch (err) {
      console.error("[Bookmarks] List error:", err);
      return res.status(500).json({ error: "Failed to load bookmarks." });
    }
  });
  app.post("/api/posts/:id/bookmark", requireAuth, async (req, res) => {
    const postId = Number(req.params.id);
    const actor = req.authUser;
    if (!Number.isFinite(postId)) return res.status(400).json({ error: "Invalid post ID." });
    try {
      const [existing] = await db.select().from(bookmarks).where(and3(eq5(bookmarks.userId, actor.id), eq5(bookmarks.postId, postId))).limit(1);
      if (existing) {
        await db.delete(bookmarks).where(and3(eq5(bookmarks.userId, actor.id), eq5(bookmarks.postId, postId)));
        return res.json({ postId: String(postId), isBookmarked: false });
      }
      await db.insert(bookmarks).values({ userId: actor.id, postId }).onConflictDoNothing();
      return res.json({ postId: String(postId), isBookmarked: true });
    } catch (err) {
      console.error("[Bookmarks] Toggle error:", err);
      return res.status(500).json({ error: "Failed to update bookmark." });
    }
  });
  app.delete("/api/bookmarks", requireAuth, async (req, res) => {
    try {
      await db.delete(bookmarks).where(eq5(bookmarks.userId, req.authUser.id));
      return res.json({ success: true, count: 0 });
    } catch (err) {
      console.error("[Bookmarks] Clear error:", err);
      return res.status(500).json({ error: "Failed to clear bookmarks." });
    }
  });
  app.get("/api/trends", async (_req, res) => {
    try {
      const trends = await getTrendingHashtags(8);
      return res.json(trends);
    } catch (err) {
      console.error("[Trends] Error:", err);
      return res.status(500).json({ error: "Failed to load trends." });
    }
  });
  app.get("/api/trending", async (_req, res) => {
    try {
      const trends = await getTrendingHashtags(8);
      return res.json(trends);
    } catch (err) {
      console.error("[Trending] Error:", err);
      return res.status(500).json({ error: "Failed to load trending topics." });
    }
  });
  app.get("/api/search", optionalAuth, async (req, res) => {
    try {
      const q = typeof req.query.q === "string" ? req.query.q : "";
      const tab = typeof req.query.tab === "string" ? req.query.tab.toLowerCase() : "top";
      const results = await searchPlatform({ query: q, tab, viewerId: req.authUser?.id });
      return res.json(results);
    } catch (err) {
      console.error("[Search] Error:", err);
      return res.status(500).json({ error: "Search failed." });
    }
  });
  app.get("/api/notifications", requireAuth, async (req, res) => {
    try {
      const list = await getUserNotifications(req.authUser.id);
      return res.json(list);
    } catch (err) {
      console.error("[Notifications] List error:", err);
      return res.status(500).json({ error: "Failed to load notifications." });
    }
  });
  app.post("/api/notifications/read", requireAuth, async (req, res) => {
    try {
      await db.update(notifications).set({ isRead: true }).where(eq5(notifications.userId, req.authUser.id));
      return res.json({ success: true });
    } catch (err) {
      console.error("[Notifications] Read error:", err);
      return res.status(500).json({ error: "Failed to mark notifications read." });
    }
  });
  app.get("/api/conversations", requireAuth, async (req, res) => {
    const actor = req.authUser;
    try {
      const dmRows = await db.select().from(messages).where(
        and3(
          isNull3(messages.deletedAt),
          isNull3(messages.groupRoomId),
          or2(eq5(messages.senderId, actor.id), eq5(messages.receiverId, actor.id))
        )
      ).orderBy(desc3(messages.createdAt)).limit(100);
      const partnerIds = /* @__PURE__ */ new Set();
      const lastByPartner = /* @__PURE__ */ new Map();
      for (const m of dmRows) {
        const otherId = m.senderId === actor.id ? m.receiverId : m.senderId;
        if (otherId) {
          partnerIds.add(otherId);
          if (!lastByPartner.has(otherId)) lastByPartner.set(otherId, m);
        }
      }
      const publicList = await listPublicUsers(actor.id, 15);
      for (const u of publicList) {
        if (Number(u.id) !== actor.id) partnerIds.add(Number(u.id));
      }
      const userMap = await getHydratedUsersByIds(Array.from(partnerIds), actor.id);
      const direct = Array.from(partnerIds).map((pid) => {
        const u = userMap.get(pid);
        if (!u || u.isBlocked) return null;
        const lm = lastByPartner.get(pid);
        return {
          user: u,
          lastMessage: lm ? {
            id: String(lm.id),
            senderId: String(lm.senderId),
            receiverId: lm.receiverId ? String(lm.receiverId) : null,
            content: lm.content,
            createdAt: lm.createdAt.toISOString()
          } : null
        };
      }).filter(Boolean);
      return res.json({ direct, groups: DEFAULT_GROUPS });
    } catch (err) {
      console.error("[Messages] Conversations error:", err);
      return res.status(500).json({ error: "Failed to load conversations." });
    }
  });
  app.get("/api/messages/group/:roomId", requireAuth, async (req, res) => {
    const roomId = String(req.params.roomId);
    try {
      const rows = await db.select().from(messages).where(and3(eq5(messages.groupRoomId, roomId), isNull3(messages.deletedAt))).orderBy(messages.createdAt).limit(100);
      const senderMap = await getHydratedUsersByIds(
        rows.map((r) => r.senderId),
        req.authUser.id
      );
      return res.json(
        rows.map((m) => ({
          id: String(m.id),
          senderId: String(m.senderId),
          groupRoomId: m.groupRoomId,
          groupName: m.groupName,
          content: m.content,
          createdAt: m.createdAt.toISOString(),
          sender: senderMap.get(m.senderId) || null
        }))
      );
    } catch (err) {
      console.error("[Messages] Group fetch error:", err);
      return res.status(500).json({ error: "Failed to load group messages." });
    }
  });
  app.get("/api/messages/:userId", requireAuth, async (req, res) => {
    const actor = req.authUser;
    const otherId = Number(req.params.userId);
    if (!Number.isFinite(otherId)) return res.status(400).json({ error: "Invalid user ID." });
    try {
      const rows = await db.select().from(messages).where(
        and3(
          isNull3(messages.deletedAt),
          isNull3(messages.groupRoomId),
          or2(
            and3(eq5(messages.senderId, actor.id), eq5(messages.receiverId, otherId)),
            and3(eq5(messages.senderId, otherId), eq5(messages.receiverId, actor.id))
          )
        )
      ).orderBy(messages.createdAt).limit(150);
      const senderMap = await getHydratedUsersByIds([actor.id, otherId], actor.id);
      return res.json(
        rows.map((m) => ({
          id: String(m.id),
          senderId: String(m.senderId),
          receiverId: m.receiverId ? String(m.receiverId) : null,
          content: m.content,
          readAt: m.readAt ? m.readAt.toISOString() : null,
          createdAt: m.createdAt.toISOString(),
          sender: senderMap.get(m.senderId) || null
        }))
      );
    } catch (err) {
      console.error("[Messages] Fetch error:", err);
      return res.status(500).json({ error: "Failed to load messages." });
    }
  });
  app.post("/api/messages/:userId/read", requireAuth, async (req, res) => {
    const actor = req.authUser;
    const peerId = Number(req.params.userId);
    if (!Number.isFinite(peerId)) return res.status(400).json({ error: "Invalid user ID." });
    try {
      const now = /* @__PURE__ */ new Date();
      await db.update(messages).set({ readAt: now }).where(
        and3(
          eq5(messages.senderId, peerId),
          eq5(messages.receiverId, actor.id),
          isNull3(messages.readAt),
          isNull3(messages.deletedAt)
        )
      );
      broadcastRealtime(
        "MESSAGES_READ",
        { readerId: String(actor.id), peerId: String(peerId), readAt: now.toISOString() },
        [actor.id, peerId]
      );
      return res.json({ success: true, readAt: now.toISOString() });
    } catch (err) {
      console.error("[Messages] Mark read error:", err);
      return res.status(500).json({ error: "Failed to mark messages as read." });
    }
  });
  app.post("/api/messages", requireAuth, postLimiter, async (req, res) => {
    const parsed = sendMessageSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid message" });
    }
    const actor = req.authUser;
    const { receiverId, groupRoomId, groupName, content } = parsed.data;
    try {
      if (groupRoomId) {
        const [created2] = await db.insert(messages).values({
          senderId: actor.id,
          groupRoomId,
          groupName: groupName || groupRoomId,
          content
        }).returning();
        const senderMap2 = await getHydratedUsersByIds([actor.id], actor.id);
        const payload2 = {
          id: String(created2.id),
          senderId: String(created2.senderId),
          groupRoomId: created2.groupRoomId,
          groupName: created2.groupName,
          content: created2.content,
          createdAt: created2.createdAt.toISOString(),
          sender: senderMap2.get(actor.id) || null
        };
        broadcastRealtime("MESSAGE", payload2);
        return res.status(201).json(payload2);
      }
      const targetId = Number(receiverId);
      if (!Number.isFinite(targetId)) {
        return res.status(400).json({ error: "A recipient or group room is required." });
      }
      const [blockedRow] = await db.select().from(blocks).where(
        and3(
          eq5(blocks.muteOnly, false),
          or2(
            and3(eq5(blocks.blockerId, targetId), eq5(blocks.blockedUserId, actor.id)),
            and3(eq5(blocks.blockerId, actor.id), eq5(blocks.blockedUserId, targetId))
          )
        )
      ).limit(1);
      if (blockedRow) {
        return res.status(403).json({ error: "Messaging is unavailable between these accounts." });
      }
      const [created] = await db.insert(messages).values({
        senderId: actor.id,
        receiverId: targetId,
        content
      }).returning();
      const senderMap = await getHydratedUsersByIds([actor.id], actor.id);
      const payload = {
        id: String(created.id),
        senderId: String(created.senderId),
        receiverId: String(targetId),
        content: created.content,
        readAt: null,
        createdAt: created.createdAt.toISOString(),
        sender: senderMap.get(actor.id) || null
      };
      broadcastRealtime("MESSAGE", payload, [actor.id, targetId]);
      return res.status(201).json(payload);
    } catch (err) {
      console.error("[Messages] Send error:", err);
      return res.status(500).json({ error: "Failed to send message." });
    }
  });
  app.post("/api/reports", requireAuth, postLimiter, async (req, res) => {
    const parsed = reportSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid report" });
    }
    try {
      const postId = parsed.data.postId && /^\d+$/.test(parsed.data.postId) ? Number(parsed.data.postId) : null;
      const targetUserId = parsed.data.targetUserId && /^\d+$/.test(parsed.data.targetUserId) ? Number(parsed.data.targetUserId) : null;
      const [created] = await db.insert(reports).values({
        reporterId: req.authUser.id,
        targetType: parsed.data.targetType,
        postId,
        targetUserId,
        reason: parsed.data.reason,
        details: parsed.data.details || null,
        status: "open"
      }).returning();
      return res.status(201).json({
        id: String(created.id),
        status: created.status,
        createdAt: created.createdAt.toISOString()
      });
    } catch (err) {
      console.error("[Reports] Create error:", err);
      return res.status(500).json({ error: "Failed to submit report." });
    }
  });
  app.get("/api/reports/my", requireAuth, async (req, res) => {
    try {
      const rows = await db.select().from(reports).where(eq5(reports.reporterId, req.authUser.id)).orderBy(desc3(reports.createdAt)).limit(30);
      return res.json(
        rows.map((r) => ({
          id: String(r.id),
          targetType: r.targetType,
          postId: r.postId ? String(r.postId) : null,
          reason: r.reason,
          details: r.details,
          status: r.status,
          appealNote: r.appealNote,
          createdAt: r.createdAt.toISOString()
        }))
      );
    } catch (err) {
      console.error("[Reports] My error:", err);
      return res.status(500).json({ error: "Failed to load your reports." });
    }
  });
  app.post("/api/reports/:id/appeal", requireAuth, async (req, res) => {
    const reportId = Number(req.params.id);
    const note = typeof req.body?.appealNote === "string" ? req.body.appealNote.trim() : "";
    if (!Number.isFinite(reportId) || note.length < 5) {
      return res.status(400).json({ error: "Please include a brief explanation for your appeal." });
    }
    try {
      await db.update(reports).set({ appealNote: note, status: "open" }).where(and3(eq5(reports.id, reportId), eq5(reports.reporterId, req.authUser.id)));
      return res.json({ success: true });
    } catch (err) {
      console.error("[Reports] Appeal error:", err);
      return res.status(500).json({ error: "Failed to submit appeal." });
    }
  });
  const REACTION_GIFS = {
    celebrate: { label: "Celebrate", bg: "#0A192F", accent: "#1769FF", text: "LET\u2019S GO!", sub: "BIG WIN" },
    applause: { label: "Bravo", bg: "#111827", accent: "#10B981", text: "BRAVO", sub: "WELL PLAYED" },
    fire: { label: "On Fire", bg: "#1F1215", accent: "#F97316", text: "PURE FIRE", sub: "TRENDING NOW" },
    mindblown: { label: "Mind Blown", bg: "#161032", accent: "#8B5CF6", text: "NEXT LEVEL", sub: "BRILLIANT TAKE" },
    shipit: { label: "Ship It", bg: "#06202B", accent: "#06B6D4", text: "SHIPPED", sub: "LIVE IN PROD" },
    coffee: { label: "Coffee Break", bg: "#1C140E", accent: "#F59E0B", text: "GOOD MORNING", sub: "COFFEE FIRST" }
  };
  app.get("/api/gifs/:slug", (req, res) => {
    const slug = String(req.params.slug).replace(/\.svg$/i, "").toLowerCase();
    const item = REACTION_GIFS[slug];
    if (!item) return res.status(404).json({ error: "GIF not found" });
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
    res.setHeader("Content-Type", "image/svg+xml; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=86400");
    return res.status(200).send(svg);
  });
  app.get("/api/stories", optionalAuth, async (req, res) => {
    try {
      const list = await getActiveStories(req.authUser?.id);
      return res.json(list);
    } catch (err) {
      console.error("[Stories] List error:", err);
      return res.status(500).json({ error: "Failed to load stories." });
    }
  });
  app.post("/api/stories", requireAuth, postLimiter, async (req, res) => {
    const parsed = createStorySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid story payload." });
    }
    const { mediaUrl, mediaType, caption, bgColor } = parsed.data;
    if (!mediaUrl && !caption.trim()) {
      return res.status(400).json({ error: "Add a caption or upload an image for your story." });
    }
    if (mediaUrl) {
      const check = validateMediaPayload(mediaUrl, mediaType === "video" ? "video" : "image");
      if (!check.valid) return res.status(400).json({ error: check.error });
    }
    try {
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1e3);
      const [created] = await db.insert(stories).values({
        userId: req.authUser.id,
        mediaUrl: mediaUrl || null,
        mediaType,
        caption: caption.trim(),
        bgColor,
        expiresAt
      }).returning();
      const allStories = await getActiveStories(req.authUser.id);
      const hydrated = allStories.find((s) => s.id === String(created.id)) || null;
      if (hydrated) {
        broadcastRealtime("STORY_CREATED", hydrated);
      }
      return res.status(201).json(hydrated);
    } catch (err) {
      console.error("[Stories] Create error:", err);
      return res.status(500).json({ error: "Failed to publish story." });
    }
  });
  app.post("/api/stories/:id/view", requireAuth, async (req, res) => {
    const storyId = Number(req.params.id);
    if (!Number.isFinite(storyId)) return res.status(400).json({ error: "Invalid story ID." });
    const parsed = storyViewSchema.safeParse(req.body || {});
    const reaction = parsed.success ? parsed.data.reaction : void 0;
    try {
      const [existing] = await db.select().from(storyViews).where(and3(eq5(storyViews.storyId, storyId), eq5(storyViews.viewerId, req.authUser.id))).limit(1);
      if (existing) {
        if (reaction !== void 0) {
          await db.update(storyViews).set({ reaction }).where(and3(eq5(storyViews.storyId, storyId), eq5(storyViews.viewerId, req.authUser.id)));
        }
      } else {
        await db.insert(storyViews).values({
          storyId,
          viewerId: req.authUser.id,
          reaction: reaction || null
        });
      }
      return res.json({ success: true, storyId: String(storyId), reaction: reaction || existing?.reaction || null });
    } catch (err) {
      console.error("[Stories] View error:", err);
      return res.status(500).json({ error: "Failed to record story view." });
    }
  });
  app.delete("/api/stories/:id", requireAuth, async (req, res) => {
    const storyId = Number(req.params.id);
    if (!Number.isFinite(storyId)) return res.status(400).json({ error: "Invalid story ID." });
    try {
      const [existing] = await db.select().from(stories).where(eq5(stories.id, storyId)).limit(1);
      if (!existing) return res.status(404).json({ error: "Story not found." });
      if (existing.userId !== req.authUser.id && req.authUser.role !== "admin") {
        return res.status(403).json({ error: "You can only delete your own story." });
      }
      await db.delete(stories).where(eq5(stories.id, storyId));
      return res.json({ success: true, storyId: String(storyId) });
    } catch (err) {
      console.error("[Stories] Delete error:", err);
      return res.status(500).json({ error: "Failed to delete story." });
    }
  });
  app.get("/api/lists", requireAuth, async (req, res) => {
    try {
      const list = await getUserLists(req.authUser.id);
      return res.json(list);
    } catch (err) {
      console.error("[Lists] Fetch error:", err);
      return res.status(500).json({ error: "Failed to load lists." });
    }
  });
  app.post("/api/lists", requireAuth, postLimiter, async (req, res) => {
    const parsed = createListSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid list details." });
    }
    try {
      const [created] = await db.insert(lists).values({
        ownerId: req.authUser.id,
        name: parsed.data.name,
        description: parsed.data.description || "",
        isPrivate: Boolean(parsed.data.isPrivate)
      }).returning();
      const all = await getUserLists(req.authUser.id);
      const hydrated = all.find((l) => l.id === String(created.id)) || null;
      return res.status(201).json(hydrated);
    } catch (err) {
      console.error("[Lists] Create error:", err);
      return res.status(500).json({ error: "Failed to create list." });
    }
  });
  app.delete("/api/lists/:id", requireAuth, async (req, res) => {
    const listId = Number(req.params.id);
    if (!Number.isFinite(listId)) return res.status(400).json({ error: "Invalid list ID." });
    try {
      const [existing] = await db.select().from(lists).where(eq5(lists.id, listId)).limit(1);
      if (!existing) return res.status(404).json({ error: "List not found." });
      if (existing.ownerId !== req.authUser.id && req.authUser.role !== "admin") {
        return res.status(403).json({ error: "Only the list owner can delete this list." });
      }
      await db.delete(lists).where(eq5(lists.id, listId));
      return res.json({ success: true });
    } catch (err) {
      console.error("[Lists] Delete error:", err);
      return res.status(500).json({ error: "Failed to delete list." });
    }
  });
  app.post("/api/lists/:id/members", requireAuth, async (req, res) => {
    const listId = Number(req.params.id);
    const memberId = Number(req.body?.memberId);
    if (!Number.isFinite(listId) || !Number.isFinite(memberId)) {
      return res.status(400).json({ error: "Invalid list or member ID." });
    }
    try {
      const [listRow] = await db.select().from(lists).where(eq5(lists.id, listId)).limit(1);
      if (!listRow) return res.status(404).json({ error: "List not found." });
      if (listRow.ownerId !== req.authUser.id) {
        return res.status(403).json({ error: "Only the list owner can manage members." });
      }
      const [existing] = await db.select().from(listMembers).where(and3(eq5(listMembers.listId, listId), eq5(listMembers.memberId, memberId))).limit(1);
      if (existing) {
        await db.delete(listMembers).where(and3(eq5(listMembers.listId, listId), eq5(listMembers.memberId, memberId)));
        return res.json({ added: false, memberId: String(memberId) });
      }
      await db.insert(listMembers).values({ listId, memberId }).onConflictDoNothing();
      return res.json({ added: true, memberId: String(memberId) });
    } catch (err) {
      console.error("[Lists] Member toggle error:", err);
      return res.status(500).json({ error: "Failed to update list member." });
    }
  });
  app.get("/api/lists/:id/posts", requireAuth, async (req, res) => {
    const listId = Number(req.params.id);
    if (!Number.isFinite(listId)) return res.status(400).json({ error: "Invalid list ID." });
    try {
      const [listRow] = await db.select().from(lists).where(eq5(lists.id, listId)).limit(1);
      if (!listRow) return res.status(404).json({ error: "List not found." });
      if (listRow.isPrivate && listRow.ownerId !== req.authUser.id) {
        return res.status(403).json({ error: "This list is private." });
      }
      const listPosts = await getListPosts(listId, req.authUser.id);
      return res.json(listPosts);
    } catch (err) {
      console.error("[Lists] Timeline error:", err);
      return res.status(500).json({ error: "Failed to load list posts." });
    }
  });
  app.get("/api/analytics/me", requireAuth, async (req, res) => {
    try {
      const analytics = await getCreatorAnalytics(req.authUser.id);
      return res.json(analytics);
    } catch (err) {
      console.error("[Analytics] Error:", err);
      return res.status(500).json({ error: "Failed to load creator analytics." });
    }
  });
  app.get("/api/verification/me", requireAuth, async (req, res) => {
    try {
      const rows = await db.select().from(verificationRequests).where(eq5(verificationRequests.userId, req.authUser.id)).orderBy(desc3(verificationRequests.createdAt)).limit(5);
      return res.json(
        rows.map((r) => ({
          id: String(r.id),
          badgeType: r.badgeType,
          category: r.category,
          reason: r.reason,
          status: r.status,
          createdAt: r.createdAt.toISOString()
        }))
      );
    } catch (err) {
      console.error("[Verification] My error:", err);
      return res.status(500).json({ error: "Failed to load verification requests." });
    }
  });
  app.post("/api/verification/request", requireAuth, postLimiter, async (req, res) => {
    const parsed = verificationRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid verification application." });
    }
    try {
      const [pending] = await db.select({ id: verificationRequests.id }).from(verificationRequests).where(and3(eq5(verificationRequests.userId, req.authUser.id), eq5(verificationRequests.status, "pending"))).limit(1);
      if (pending) {
        return res.status(409).json({ error: "You already have a pending verification request under review." });
      }
      const [created] = await db.insert(verificationRequests).values({
        userId: req.authUser.id,
        badgeType: parsed.data.badgeType,
        category: parsed.data.category,
        reason: parsed.data.reason,
        status: "pending"
      }).returning();
      return res.status(201).json({
        id: String(created.id),
        badgeType: created.badgeType,
        category: created.category,
        reason: created.reason,
        status: created.status,
        createdAt: created.createdAt.toISOString()
      });
    } catch (err) {
      console.error("[Verification] Request error:", err);
      return res.status(500).json({ error: "Failed to submit verification request." });
    }
  });
  app.get("/api/admin/overview", requireAdmin, async (_req, res) => {
    try {
      const overview = await getAdminOverview();
      return res.json(overview);
    } catch (err) {
      console.error("[Admin] Overview error:", err);
      return res.status(500).json({ error: "Failed to load admin overview." });
    }
  });
  app.get("/api/admin/users", requireAdmin, async (req, res) => {
    try {
      const rows = await db.select({ id: users.id }).from(users).where(isNull3(users.deletedAt)).orderBy(desc3(users.createdAt)).limit(100);
      const map = await getHydratedUsersByIds(
        rows.map((r) => r.id),
        req.authUser.id,
        true
      );
      return res.json(rows.map((r) => map.get(r.id)).filter(Boolean));
    } catch (err) {
      console.error("[Admin] Users error:", err);
      return res.status(500).json({ error: "Failed to load users." });
    }
  });
  app.patch("/api/admin/users/:id", requireAdmin, async (req, res) => {
    const targetId = Number(req.params.id);
    if (!Number.isFinite(targetId)) return res.status(400).json({ error: "Invalid user ID." });
    const parsed = adminUserPatchSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid user moderation update." });
    }
    if (targetId === req.authUser.id && (parsed.data.isBanned || parsed.data.isSuspended)) {
      return res.status(400).json({ error: "You cannot suspend or ban your own admin account." });
    }
    try {
      const { badgeType, ...userFields } = parsed.data;
      if (Object.keys(userFields).length > 0) {
        await db.update(users).set(userFields).where(eq5(users.id, targetId));
      }
      if (badgeType) {
        await db.update(profiles).set({ badgeType }).where(eq5(profiles.userId, targetId));
      }
      await logAdminAction({
        actorId: req.authUser.id,
        action: "UPDATE_USER",
        targetType: "user",
        targetId,
        details: JSON.stringify(parsed.data)
      });
      const map = await getHydratedUsersByIds([targetId], req.authUser.id, true);
      return res.json(map.get(targetId));
    } catch (err) {
      console.error("[Admin] User patch error:", err);
      return res.status(500).json({ error: "Failed to update user." });
    }
  });
  app.get("/api/admin/reports", requireAdmin, async (req, res) => {
    try {
      const rows = await db.select().from(reports).orderBy(desc3(reports.createdAt)).limit(100);
      const userIds = [];
      const postIds = [];
      for (const r of rows) {
        userIds.push(r.reporterId);
        if (r.targetUserId) userIds.push(r.targetUserId);
        if (r.postId) postIds.push(r.postId);
      }
      const userMap = await getHydratedUsersByIds(userIds, req.authUser.id, true);
      const postRows = postIds.length > 0 ? await db.select().from(posts).where(inArray2(posts.id, postIds)) : [];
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
          post: r.postId ? postMap.get(r.postId) || null : null
        }))
      );
    } catch (err) {
      console.error("[Admin] Reports error:", err);
      return res.status(500).json({ error: "Failed to load moderation queue." });
    }
  });
  app.patch("/api/admin/reports/:id", requireAdmin, async (req, res) => {
    const reportId = Number(req.params.id);
    if (!Number.isFinite(reportId)) return res.status(400).json({ error: "Invalid report ID." });
    const parsed = adminReportPatchSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Invalid report status." });
    try {
      const [report] = await db.select().from(reports).where(eq5(reports.id, reportId)).limit(1);
      if (!report) return res.status(404).json({ error: "Report not found." });
      if (parsed.data.removePost && report.postId) {
        await db.update(posts).set({ deletedAt: /* @__PURE__ */ new Date() }).where(eq5(posts.id, report.postId));
        broadcastRealtime("POST_DELETED", { postId: String(report.postId) });
      }
      const [updated] = await db.update(reports).set({ status: parsed.data.status, resolvedBy: req.authUser.id }).where(eq5(reports.id, reportId)).returning();
      await logAdminAction({
        actorId: req.authUser.id,
        action: parsed.data.removePost ? "RESOLVE_REPORT_DELETE_POST" : "UPDATE_REPORT",
        targetType: "report",
        targetId: reportId,
        details: `status=${parsed.data.status}`
      });
      return res.json({ id: String(updated.id), status: updated.status });
    } catch (err) {
      console.error("[Admin] Report patch error:", err);
      return res.status(500).json({ error: "Failed to update report." });
    }
  });
  app.get("/api/admin/verifications", requireAdmin, async (req, res) => {
    try {
      const rows = await db.select().from(verificationRequests).orderBy(desc3(verificationRequests.createdAt)).limit(100);
      const userMap = await getHydratedUsersByIds(
        rows.map((r) => r.userId),
        req.authUser.id,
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
          user: userMap.get(r.userId) || null
        }))
      );
    } catch (err) {
      console.error("[Admin] Verifications error:", err);
      return res.status(500).json({ error: "Failed to load verification queue." });
    }
  });
  app.patch("/api/admin/verifications/:id", requireAdmin, async (req, res) => {
    const reqId = Number(req.params.id);
    if (!Number.isFinite(reqId)) return res.status(400).json({ error: "Invalid verification ID." });
    const parsed = adminVerificationPatchSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Invalid verification status." });
    try {
      const [verif] = await db.select().from(verificationRequests).where(eq5(verificationRequests.id, reqId)).limit(1);
      if (!verif) return res.status(404).json({ error: "Verification request not found." });
      const finalBadge = parsed.data.badgeType || verif.badgeType;
      await db.update(verificationRequests).set({ status: parsed.data.status, badgeType: finalBadge, reviewedBy: req.authUser.id }).where(eq5(verificationRequests.id, reqId));
      if (parsed.data.status === "approved") {
        await db.update(users).set({ isVerified: true }).where(eq5(users.id, verif.userId));
        await db.update(profiles).set({ badgeType: finalBadge }).where(eq5(profiles.userId, verif.userId));
        await db.insert(notifications).values({
          userId: verif.userId,
          sourceUserId: req.authUser.id,
          type: "system",
          message: `approved your ${finalBadge} verified badge`
        });
        broadcastRealtime("NOTIFICATION", { type: "system" }, [verif.userId]);
      }
      await logAdminAction({
        actorId: req.authUser.id,
        action: parsed.data.status === "approved" ? "APPROVE_VERIFICATION" : "REJECT_VERIFICATION",
        targetType: "user",
        targetId: verif.userId,
        details: `badge=${finalBadge}`
      });
      return res.json({ id: String(reqId), status: parsed.data.status, badgeType: finalBadge });
    } catch (err) {
      console.error("[Admin] Verification review error:", err);
      return res.status(500).json({ error: "Failed to review verification request." });
    }
  });
  app.get("/api/admin/audit-logs", requireAdmin, async (req, res) => {
    try {
      const rows = await db.select().from(auditLogs).orderBy(desc3(auditLogs.createdAt)).limit(100);
      const actorIds = rows.map((r) => r.actorId).filter((id) => id !== null);
      const actorMap = await getHydratedUsersByIds(actorIds, req.authUser.id, true);
      return res.json(
        rows.map((r) => ({
          id: String(r.id),
          action: r.action,
          targetType: r.targetType,
          targetId: r.targetId,
          details: r.details,
          createdAt: r.createdAt.toISOString(),
          actor: r.actorId ? actorMap.get(r.actorId) || null : null
        }))
      );
    } catch (err) {
      console.error("[Admin] Audit logs error:", err);
      return res.status(500).json({ error: "Failed to load audit logs." });
    }
  });
  app.get("/api/admin/posts", requireAdmin, async (req, res) => {
    try {
      const rows = await db.select({
        id: posts.id,
        userId: posts.userId,
        content: posts.content,
        quotedPostId: posts.quotedPostId,
        impressions: posts.impressions,
        editedAt: posts.editedAt,
        createdAt: posts.createdAt
      }).from(posts).where(isNull3(posts.deletedAt)).orderBy(desc3(posts.createdAt)).limit(50);
      const hydrated = await hydratePosts(rows, req.authUser.id);
      return res.json(hydrated);
    } catch (err) {
      console.error("[Admin] Posts error:", err);
      return res.status(500).json({ error: "Failed to load posts." });
    }
  });
  app.delete("/api/admin/posts/:id", requireAdmin, async (req, res) => {
    const postId = Number(req.params.id);
    if (!Number.isFinite(postId)) return res.status(400).json({ error: "Invalid post ID." });
    try {
      await db.update(posts).set({ deletedAt: /* @__PURE__ */ new Date() }).where(eq5(posts.id, postId));
      broadcastRealtime("POST_DELETED", { postId: String(postId) });
      await logAdminAction({
        actorId: req.authUser.id,
        action: "DELETE_POST",
        targetType: "post",
        targetId: postId
      });
      return res.json({ success: true, postId: String(postId) });
    } catch (err) {
      console.error("[Admin] Post delete error:", err);
      return res.status(500).json({ error: "Failed to remove post." });
    }
  });
  const translationCache = /* @__PURE__ */ new Map();
  let rateLimitCooldownUntil = 0;
  const LANGUAGE_NAMES = {
    es: "Spanish (Espa\xF1ol)",
    fr: "French (Fran\xE7ais)",
    de: "German (Deutsch)",
    ja: "Japanese (\u65E5\u672C\u8A9E)",
    hi: "Hindi (\u0939\u093F\u0928\u094D\u0926\u0940)",
    zh: "Chinese (Simplified)",
    ar: "Arabic (\u0627\u0644\u0639\u0631\u0628\u064A\u0629)",
    pt: "Portuguese (Portugu\xEAs)",
    it: "Italian (Italiano)",
    ko: "Korean (\uD55C\uAD6D\uC5B4)",
    ru: "Russian (\u0420\u0443\u0441\u0441\u043A\u0438\u0439)",
    nl: "Dutch (Nederlands)",
    en: "English"
  };
  app.post("/api/translate", async (req, res) => {
    try {
      const { text: text2, targetLanguage = "es" } = req.body || {};
      if (!text2 || typeof text2 !== "string" || !text2.trim()) {
        return res.json({ originalText: "", translatedText: "", targetLanguage });
      }
      const trimmed = text2.trim().slice(0, 2e3);
      if (targetLanguage === "en") {
        return res.json({ originalText: trimmed, translatedText: trimmed, targetLanguage });
      }
      const cacheKey = `${targetLanguage}:${trimmed}`;
      if (translationCache.has(cacheKey)) {
        return res.json({
          originalText: trimmed,
          translatedText: translationCache.get(cacheKey),
          targetLanguage,
          cached: true
        });
      }
      const now = Date.now();
      if (!ai || now < rateLimitCooldownUntil) {
        return res.json({ originalText: trimmed, translatedText: trimmed, targetLanguage, fallback: true });
      }
      const langName = LANGUAGE_NAMES[targetLanguage] || targetLanguage;
      const prompt = `Translate the following social media text naturally into ${langName}. Preserve all emojis, @mentions, #hashtags, and links. Return ONLY the translated text.

${trimmed}`;
      try {
        const response = await ai.models.generateContent({
          model: "gemini-2.5-flash",
          contents: prompt
        });
        const translatedText = response.text?.trim() || trimmed;
        translationCache.set(cacheKey, translatedText);
        return res.json({ originalText: trimmed, translatedText, targetLanguage });
      } catch (geminiErr) {
        const errMsg = String(geminiErr?.message || geminiErr);
        if (errMsg.includes("429") || errMsg.includes("RESOURCE_EXHAUSTED")) {
          rateLimitCooldownUntil = Date.now() + 3e4;
        }
        return res.json({ originalText: trimmed, translatedText: trimmed, targetLanguage, fallback: true });
      }
    } catch {
      return res.json({
        originalText: req.body?.text || "",
        translatedText: req.body?.text || "",
        targetLanguage: req.body?.targetLanguage || "es",
        fallback: true
      });
    }
  });
  app.get("/.well-known/assetlinks.json", (_req, res) => {
    const candidates = [
      path.resolve(process.cwd(), "public", ".well-known", "assetlinks.json"),
      path.resolve(process.cwd(), "dist", ".well-known", "assetlinks.json")
    ];
    res.setHeader("Content-Type", "application/json");
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Cache-Control", "public, max-age=300");
    for (const candidate of candidates) {
      if (fs.existsSync(candidate)) {
        try {
          const raw = fs.readFileSync(candidate, "utf8");
          return res.status(200).end(raw);
        } catch {
        }
      }
    }
    return res.status(200).end(
      JSON.stringify(
        [
          {
            relation: [
              "delegate_permission/common.handle_all_urls",
              "delegate_permission/common.get_login_creds"
            ],
            target: {
              namespace: "android_app",
              package_name: "com.bellbird.myapp",
              sha256_cert_fingerprints: [
                "2B:13:6C:5A:11:C4:1B:99:83:6C:BD:6C:51:9C:59:D0:D9:0C:8A:66:81:26:E2:B6:6B:7A:3D:4D:6F:84:C6:E9",
                "A4:03:0B:92:8B:A5:E4:66:3A:79:0D:FC:89:14:C8:BA:F7:C0:85:02:68:65:56:CE:DA:42:6B:65:8E:0B:07:01",
                "8C:E5:3D:3C:E5:03:6A:C4:F0:49:C8:7E:A6:1A:F5:18:D5:A5:8C:0E:97:16:0D:1E:A9:A5:B2:9C:FD:1F:10:8F",
                "08:16:56:F4:39:29:D3:93:BA:51:39:95:30:44:91:3B:21:E4:EB:AE:EF:A8:E5:28:AA:42:69:45:1B:4C:24:EE"
              ]
            }
          }
        ],
        null,
        2
      )
    );
  });
  app.get("/manifest.json", (_req, res) => {
    const manifestPath = path.resolve(process.cwd(), "public", "manifest.json");
    if (fs.existsSync(manifestPath)) {
      res.setHeader("Content-Type", "application/manifest+json; charset=utf-8");
      return res.sendFile(manifestPath);
    }
    return res.status(404).json({ error: "Manifest not found" });
  });
  app.get("/api/play-bundle/upload-certificate.pem", (_req, res) => {
    const certPath = path.resolve(process.cwd(), "android", "upload_certificate.pem");
    if (fs.existsSync(certPath)) {
      res.setHeader("Content-Type", "application/x-pem-file");
      res.setHeader("Content-Disposition", 'attachment; filename="upload_certificate.pem"');
      return res.sendFile(certPath);
    }
    return res.status(404).json({ error: "Upload certificate not found" });
  });
  app.get("/robots.txt", (req, res) => {
    const origin = resolveAppOrigin(req);
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=3600");
    return res.status(200).send(buildRobotsTxt(origin));
  });
  app.get("/sitemap.xml", async (req, res) => {
    try {
      const origin = resolveAppOrigin(req);
      const xml = await buildSitemapXml(origin);
      res.setHeader("Content-Type", "application/xml; charset=utf-8");
      res.setHeader("Cache-Control", "public, max-age=300, stale-while-revalidate=600");
      return res.status(200).send(xml);
    } catch (err) {
      console.error("[SEO] Sitemap error:", err);
      return res.status(500).type("text/plain").send("Failed to generate sitemap");
    }
  });
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "custom"
    });
    app.use(vite.middlewares);
    app.use(async (req, res, next) => {
      if (req.method !== "GET" && req.method !== "HEAD" || req.path.startsWith("/api/") || req.path.includes(".")) {
        return next();
      }
      try {
        const templatePath = path.resolve(process.cwd(), "index.html");
        const rawTemplate = fs.readFileSync(templatePath, "utf8");
        const origin = resolveAppOrigin(req);
        const seo = await resolveRouteSeo(req.path, origin);
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawTemplate);
        const html = injectSeoIntoHtml(transformed, seo);
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        res.setHeader("Link", `<${seo.canonicalUrl}>; rel="canonical"`);
        if (seo.noIndex) {
          res.setHeader("X-Robots-Tag", "noindex, nofollow");
        }
        return res.status(200).send(html);
      } catch (err) {
        vite.ssrFixStacktrace(err);
        return next(err);
      }
    });
  } else {
    const distPath = path.resolve(process.cwd(), "dist");
    const clientPath = path.resolve(distPath, "client");
    const staticRoot = fs.existsSync(clientPath) ? clientPath : distPath;
    const indexPath = fs.existsSync(path.join(staticRoot, "index.html")) ? path.join(staticRoot, "index.html") : path.join(distPath, "index.html");
    const cachedIndexHtml = fs.existsSync(indexPath) ? fs.readFileSync(indexPath, "utf8") : null;
    app.get("/sw.js", (_req, res) => {
      const swPath = fs.existsSync(path.join(staticRoot, "sw.js")) ? path.join(staticRoot, "sw.js") : path.resolve(process.cwd(), "public", "sw.js");
      if (fs.existsSync(swPath)) {
        res.setHeader("Content-Type", "application/javascript; charset=utf-8");
        res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
        res.setHeader("Service-Worker-Allowed", "/");
        return res.sendFile(swPath);
      }
      return res.status(404).type("text/plain").send("Service worker not found");
    });
    app.use(
      "/assets",
      express.static(path.join(staticRoot, "assets"), {
        maxAge: "1y",
        immutable: true,
        fallthrough: false
      })
    );
    app.use("/assets", (_err, _req, res, _next) => {
      return res.status(404).type("text/plain").send("Asset not found");
    });
    app.use(express.static(staticRoot, { dotfiles: "allow", index: false }));
    app.use(async (req, res, next) => {
      if (req.method !== "GET" && req.method !== "HEAD") {
        return next();
      }
      if (req.path.startsWith("/api/") || req.path.startsWith("/assets/") || req.path.startsWith("/ws") || /\.[a-zA-Z0-9]{2,8}$/.test(req.path)) {
        return res.status(404).type("text/plain").send("Not Found");
      }
      if (!cachedIndexHtml) {
        return res.status(404).send("Not Found");
      }
      try {
        const origin = resolveAppOrigin(req);
        const seo = await resolveRouteSeo(req.path, origin);
        const html = injectSeoIntoHtml(cachedIndexHtml, seo);
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
        res.setHeader("Link", `<${seo.canonicalUrl}>; rel="canonical"`);
        if (seo.noIndex) {
          res.setHeader("X-Robots-Tag", "noindex, nofollow");
        }
        return res.status(200).send(html);
      } catch {
        res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
        return res.status(200).type("html").send(cachedIndexHtml);
      }
    });
  }
  server.listen(PORT, "0.0.0.0", () => {
    console.log(`BellBird server listening on port ${PORT}`);
  });
}
startServer();
