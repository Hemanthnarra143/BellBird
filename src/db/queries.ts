import { and, asc, count, desc, eq, gt, ilike, inArray, isNull, lt, ne, or, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  users,
  profiles,
  userSettings,
  posts,
  postMedia,
  followers,
  followRequests,
  mutedKeywords,
  postFeedback,
  userDataRequests,
  likes,
  comments,
  reposts,
  bookmarks,
  hashtags,
  postHashtags,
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
  type PrivacySettingsJson,
  type NotificationSettingsJson,
  type AccessibilitySettingsJson,
} from './schema.ts';

export interface HydratedUser {
  id: string;
  username: string;
  name: string;
  email?: string;
  phone?: string | null;
  phoneVerified?: boolean;
  avatar: string;
  coverImage?: string | null;
  bio: string;
  location?: string | null;
  website?: string | null;
  locale?: string;
  timezone?: string;
  role: string;
  accountStatus?: string;
  isPremium: boolean;
  isVerified: boolean;
  badgeType: 'blue' | 'gold' | 'silver';
  profileVisits: number;
  isPrivate: boolean;
  isSuspended: boolean;
  isBanned: boolean;
  followers: number;
  following: number;
  isFollowing: boolean;
  hasPendingFollowRequest: boolean;
  isBlocked: boolean;
  isMuted: boolean;
  createdAt: string;
}

export interface HydratedMediaItem {
  id: string;
  url: string;
  type: 'image' | 'video' | 'gif';
  altText?: string | null;
  sortOrder?: number;
}

export interface QuotedPostPreview {
  id: string;
  authorId: string;
  content: string;
  image: string | null;
  media: HydratedMediaItem[];
  createdAt: string;
  author: HydratedUser;
}

export interface HydratedPost {
  id: string;
  authorId: string;
  content: string;
  visibility: 'public' | 'followers' | 'mentioned';
  image: string | null;
  media: HydratedMediaItem[];
  quotedPostId: string | null;
  quotedPost: QuotedPostPreview | null;
  likes: number;
  comments: number;
  reposts: number;
  impressions: number;
  editedAt: string | null;
  createdAt: string;
  likedBy: string[];
  isLiked: boolean;
  isReposted: boolean;
  isBookmarked: boolean;
  author: HydratedUser;
}

export interface HydratedStory {
  id: string;
  userId: string;
  mediaUrl: string | null;
  mediaType: 'text' | 'image' | 'video';
  caption: string;
  bgColor: string;
  expiresAt: string;
  createdAt: string;
  viewsCount: number;
  viewedByMe: boolean;
  myReaction: string | null;
  reactions: Array<{ emoji: string; count: number }>;
  author: HydratedUser;
}

export const DEFAULT_PRIVACY_SETTINGS: PrivacySettingsJson = {
  discoverable: true,
  messageRequests: 'everyone',
  whoCanReply: 'everyone',
  allowMentions: true,
  showPresence: true,
};

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettingsJson = {
  likes: true,
  replies: true,
  reposts: true,
  quotes: true,
  follows: true,
  mentions: true,
  messages: true,
  quietHoursEnabled: false,
  quietHoursStart: '22:00',
  quietHoursEnd: '07:00',
};

export const DEFAULT_ACCESSIBILITY_SETTINGS: AccessibilitySettingsJson = {
  reducedMotion: false,
  highContrast: false,
  fontScale: 'default',
};

function defaultAvatar(name: string): string {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() || 'B')
    .join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160"><rect width="160" height="160" fill="#1769FF"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#ffffff" font-family="system-ui,sans-serif" font-size="56" font-weight="700">${initials}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function normalizeBadgeType(val?: string | null): 'blue' | 'gold' | 'silver' {
  if (val === 'gold' || val === 'silver') return val;
  return 'blue';
}

function normalizeVisibility(val?: string | null): 'public' | 'followers' | 'mentioned' {
  if (val === 'followers' || val === 'mentioned') return val;
  return 'public';
}

// --- USER HYDRATION ---

export async function getHydratedUsersByIds(
  userIds: number[],
  viewerId?: number | null,
  includeEmail = false
): Promise<Map<number, HydratedUser>> {
  const map = new Map<number, HydratedUser>();
  const uniqueIds = Array.from(new Set(userIds.filter((n) => Number.isFinite(n))));
  if (uniqueIds.length === 0) return map;

  try {
    const rows = await db
      .select({
        user: users,
        profile: profiles,
      })
      .from(users)
      .leftJoin(profiles, eq(profiles.userId, users.id))
      .where(and(inArray(users.id, uniqueIds), isNull(users.deletedAt)));

    const followerCounts = await db
      .select({ targetId: followers.followingId, total: count() })
      .from(followers)
      .where(inArray(followers.followingId, uniqueIds))
      .groupBy(followers.followingId);

    const followingCounts = await db
      .select({ srcId: followers.followerId, total: count() })
      .from(followers)
      .where(inArray(followers.followerId, uniqueIds))
      .groupBy(followers.followerId);

    const fwrMap = new Map(followerCounts.map((r) => [r.targetId, Number(r.total)]));
    const fwgMap = new Map(followingCounts.map((r) => [r.srcId, Number(r.total)]));

    let viewerFollowingSet = new Set<number>();
    let viewerPendingReqSet = new Set<number>();
    let viewerBlockedSet = new Set<number>();
    let viewerMutedSet = new Set<number>();

    if (viewerId) {
      const [vf, vr, vb] = await Promise.all([
        db
          .select({ followingId: followers.followingId })
          .from(followers)
          .where(and(eq(followers.followerId, viewerId), inArray(followers.followingId, uniqueIds))),
        db
          .select({ targetId: followRequests.targetId })
          .from(followRequests)
          .where(
            and(
              eq(followRequests.requesterId, viewerId),
              eq(followRequests.status, 'pending'),
              inArray(followRequests.targetId, uniqueIds)
            )
          ),
        db
          .select({ blockedUserId: blocks.blockedUserId, muteOnly: blocks.muteOnly })
          .from(blocks)
          .where(and(eq(blocks.blockerId, viewerId), inArray(blocks.blockedUserId, uniqueIds))),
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
        ...(includeEmail || viewerId === u.id ? { email: u.email, phone: u.phone, phoneVerified: u.phoneVerified } : {}),
        avatar: p?.profileImage || defaultAvatar(displayName),
        coverImage: p?.coverImage || null,
        bio: p?.bio || '',
        location: p?.location || '',
        website: p?.website || '',
        locale: p?.locale || 'en-US',
        timezone: p?.timezone || 'UTC',
        role: u.role,
        accountStatus: u.accountStatus || 'active',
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
        createdAt: u.createdAt.toISOString(),
      });
    }

    return map;
  } catch (error) {
    throw new Error('Failed to load user profiles', { cause: error });
  }
}

export async function findUserByIdentifier(identifier: string, viewerId?: number | null): Promise<HydratedUser | null> {
  try {
    const clean = identifier.replace(/^@/, '').trim();
    const numericId = /^\d+$/.test(clean) ? Number(clean) : null;

    const [found] = await db
      .select({ id: users.id })
      .from(users)
      .where(
        and(
          isNull(users.deletedAt),
          numericId !== null ? eq(users.id, numericId) : ilike(users.username, clean)
        )
      )
      .limit(1);

    if (!found) return null;
    const hydrated = await getHydratedUsersByIds([found.id], viewerId, viewerId === found.id);
    return hydrated.get(found.id) || null;
  } catch (error) {
    throw new Error('Failed to find user profile', { cause: error });
  }
}

export async function listPublicUsers(viewerId?: number | null, limit = 30): Promise<HydratedUser[]> {
  try {
    const rows = await db
      .select({ id: users.id })
      .from(users)
      .where(and(isNull(users.deletedAt), eq(users.isBanned, false)))
      .orderBy(desc(users.createdAt))
      .limit(limit);

    const ids = rows.map((r) => r.id);
    const map = await getHydratedUsersByIds(ids, viewerId);
    return ids.map((id) => map.get(id)).filter((u): u is HydratedUser => Boolean(u));
  } catch (error) {
    throw new Error('Failed to list users', { cause: error });
  }
}

export async function getUserFollowersList(targetUserId: number, viewerId?: number | null): Promise<HydratedUser[]> {
  try {
    const rows = await db
      .select({ followerId: followers.followerId })
      .from(followers)
      .where(eq(followers.followingId, targetUserId))
      .orderBy(desc(followers.createdAt))
      .limit(100);
    const ids = rows.map((r) => r.followerId);
    const map = await getHydratedUsersByIds(ids, viewerId);
    return ids.map((id) => map.get(id)).filter((u): u is HydratedUser => Boolean(u));
  } catch (error) {
    throw new Error('Failed to load followers list', { cause: error });
  }
}

export async function getUserFollowingList(targetUserId: number, viewerId?: number | null): Promise<HydratedUser[]> {
  try {
    const rows = await db
      .select({ followingId: followers.followingId })
      .from(followers)
      .where(eq(followers.followerId, targetUserId))
      .orderBy(desc(followers.createdAt))
      .limit(100);
    const ids = rows.map((r) => r.followingId);
    const map = await getHydratedUsersByIds(ids, viewerId);
    return ids.map((id) => map.get(id)).filter((u): u is HydratedUser => Boolean(u));
  } catch (error) {
    throw new Error('Failed to load following list', { cause: error });
  }
}

// --- USER SETTINGS, FOLLOW REQUESTS, MUTED KEYWORDS, NOT-INTERESTED ---

export async function getUserSettings(userId: number) {
  const [row] = await db.select().from(userSettings).where(eq(userSettings.userId, userId)).limit(1);
  const [prof] = await db.select().from(profiles).where(eq(profiles.userId, userId)).limit(1);
  const [u] = await db.select({ isPrivate: users.isPrivate }).from(users).where(eq(users.id, userId)).limit(1);

  return {
    theme: row?.theme || 'light',
    language: row?.language || 'en',
    locale: prof?.locale || 'en-US',
    timezone: prof?.timezone || 'UTC',
    isPrivate: Boolean(u?.isPrivate),
    privacy: { ...DEFAULT_PRIVACY_SETTINGS, ...(row?.privacyJson || {}) },
    notifications: { ...DEFAULT_NOTIFICATION_SETTINGS, ...(row?.notificationsJson || {}) },
    accessibility: { ...DEFAULT_ACCESSIBILITY_SETTINGS, ...(row?.accessibilityJson || {}) },
  };
}

export async function upsertUserSettings(
  userId: number,
  patch: {
    theme?: string;
    language?: string;
    locale?: string;
    timezone?: string;
    isPrivate?: boolean;
    privacy?: Partial<PrivacySettingsJson>;
    notifications?: Partial<NotificationSettingsJson>;
    accessibility?: Partial<AccessibilitySettingsJson>;
  }
) {
  const current = await getUserSettings(userId);
  const nextTheme = patch.theme || current.theme;
  const nextLanguage = patch.language || current.language;
  const nextPrivacy: PrivacySettingsJson = { ...current.privacy, ...(patch.privacy || {}) };
  const nextNotifications: NotificationSettingsJson = {
    ...current.notifications,
    ...(patch.notifications || {}),
  };
  const nextAccessibility: AccessibilitySettingsJson = {
    ...current.accessibility,
    ...(patch.accessibility || {}),
  };

  await db
    .insert(userSettings)
    .values({
      userId,
      theme: nextTheme,
      language: nextLanguage,
      privacyJson: nextPrivacy,
      notificationsJson: nextNotifications,
      accessibilityJson: nextAccessibility,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: userSettings.userId,
      set: {
        theme: nextTheme,
        language: nextLanguage,
        privacyJson: nextPrivacy,
        notificationsJson: nextNotifications,
        accessibilityJson: nextAccessibility,
        updatedAt: new Date(),
      },
    });

  if (patch.locale !== undefined || patch.timezone !== undefined) {
    await db
      .update(profiles)
      .set({
        ...(patch.locale !== undefined ? { locale: patch.locale } : {}),
        ...(patch.timezone !== undefined ? { timezone: patch.timezone } : {}),
        updatedAt: new Date(),
      })
      .where(eq(profiles.userId, userId));
  }

  if (patch.isPrivate !== undefined) {
    await db.update(users).set({ isPrivate: patch.isPrivate }).where(eq(users.id, userId));
  }

  return getUserSettings(userId);
}

export async function getPendingFollowRequests(targetUserId: number) {
  const rows = await db
    .select()
    .from(followRequests)
    .where(and(eq(followRequests.targetId, targetUserId), eq(followRequests.status, 'pending')))
    .orderBy(desc(followRequests.createdAt))
    .limit(50);

  if (rows.length === 0) return [];
  const requesterMap = await getHydratedUsersByIds(
    rows.map((r) => r.requesterId),
    targetUserId
  );

  return rows
    .map((r) => ({
      id: String(r.id),
      requesterId: String(r.requesterId),
      status: r.status,
      createdAt: r.createdAt.toISOString(),
      requester: requesterMap.get(r.requesterId) || null,
    }))
    .filter((r) => Boolean(r.requester));
}

export async function getActiveMutedKeywords(userId?: number | null) {
  if (!userId) return [];
  const now = new Date();
  const rows = await db
    .select()
    .from(mutedKeywords)
    .where(and(eq(mutedKeywords.userId, userId), or(isNull(mutedKeywords.expiresAt), gt(mutedKeywords.expiresAt, now))))
    .orderBy(desc(mutedKeywords.createdAt));

  return rows.map((r) => ({
    id: String(r.id),
    keyword: r.keyword,
    expiresAt: r.expiresAt ? r.expiresAt.toISOString() : null,
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function getNotInterestedPostIds(userId?: number | null): Promise<Set<number>> {
  if (!userId) return new Set();
  const rows = await db
    .select({ postId: postFeedback.postId })
    .from(postFeedback)
    .where(and(eq(postFeedback.userId, userId), eq(postFeedback.feedbackType, 'not_interested')));
  return new Set(rows.map((r) => r.postId));
}

// --- BLOCKED & MUTED USER HELPER ---

export async function getBlockedAndMutedUserIds(viewerId?: number | null): Promise<number[]> {
  if (!viewerId) return [];
  try {
    const rows = await db
      .select({ blockedUserId: blocks.blockedUserId })
      .from(blocks)
      .where(eq(blocks.blockerId, viewerId));
    return rows.map((r) => r.blockedUserId);
  } catch (error) {
    throw new Error('Failed to fetch blocked accounts', { cause: error });
  }
}

export async function getBlockedUserIds(viewerId?: number | null): Promise<number[]> {
  return getBlockedAndMutedUserIds(viewerId);
}

// --- POST HYDRATION & FEED ---

export interface RawPostRow {
  id: number;
  userId: number;
  content: string;
  visibility?: string | null;
  quotedPostId?: number | null;
  impressions?: number | null;
  editedAt?: Date | null;
  createdAt: Date;
}

export async function hydratePosts(
  postRows: RawPostRow[],
  viewerId?: number | null
): Promise<HydratedPost[]> {
  if (postRows.length === 0) return [];
  try {
    const postIds = postRows.map((p) => p.id);
    const quotedIds = Array.from(
      new Set(postRows.map((p) => p.quotedPostId).filter((id): id is number => typeof id === 'number' && Number.isFinite(id)))
    );

    const quotedRows =
      quotedIds.length > 0
        ? await db
            .select({
              id: posts.id,
              userId: posts.userId,
              content: posts.content,
              createdAt: posts.createdAt,
            })
            .from(posts)
            .where(and(inArray(posts.id, quotedIds), isNull(posts.deletedAt)))
        : [];

    const allPostIdsForMedia = Array.from(new Set([...postIds, ...quotedRows.map((q) => q.id)]));
    const authorIds = [...postRows.map((p) => p.userId), ...quotedRows.map((q) => q.userId)];

    const [userMap, mediaRows, likeRows, commentCounts, repostRows, bookmarkRows] = await Promise.all([
      getHydratedUsersByIds(authorIds, viewerId),
      db
        .select()
        .from(postMedia)
        .where(inArray(postMedia.postId, allPostIdsForMedia))
        .orderBy(asc(postMedia.sortOrder), asc(postMedia.id)),
      db.select().from(likes).where(inArray(likes.postId, postIds)),
      db
        .select({ postId: comments.postId, total: count() })
        .from(comments)
        .where(and(inArray(comments.postId, postIds), isNull(comments.deletedAt)))
        .groupBy(comments.postId),
      db.select().from(reposts).where(inArray(reposts.postId, postIds)),
      viewerId
        ? db
            .select({ postId: bookmarks.postId })
            .from(bookmarks)
            .where(and(eq(bookmarks.userId, viewerId), inArray(bookmarks.postId, postIds)))
        : Promise.resolve([]),
    ]);

    const mediaByPost = new Map<number, HydratedMediaItem[]>();
    for (const m of mediaRows) {
      const list = mediaByPost.get(m.postId) || [];
      const type: 'image' | 'video' | 'gif' =
        m.mediaType === 'video' ? 'video' : m.mediaType === 'gif' ? 'gif' : 'image';
      list.push({
        id: String(m.id),
        url: m.mediaUrl,
        type,
        altText: m.altText || null,
        sortOrder: m.sortOrder ?? 0,
      });
      mediaByPost.set(m.postId, list);
    }

    const quotedMap = new Map<number, QuotedPostPreview>();
    for (const q of quotedRows) {
      const qAuthor = userMap.get(q.userId);
      if (!qAuthor) continue;
      const qMedia = mediaByPost.get(q.id) || [];
      const qImg = qMedia.find((m) => m.type === 'image' || m.type === 'gif')?.url || null;
      quotedMap.set(q.id, {
        id: String(q.id),
        authorId: String(q.userId),
        content: q.content,
        image: qImg,
        media: qMedia,
        createdAt: q.createdAt.toISOString(),
        author: qAuthor,
      });
    }

    const likesByPost = new Map<number, string[]>();
    for (const l of likeRows) {
      const list = likesByPost.get(l.postId) || [];
      list.push(String(l.userId));
      likesByPost.set(l.postId, list);
    }

    const commentCountMap = new Map(commentCounts.map((c) => [c.postId, Number(c.total)]));

    const repostsByPost = new Map<number, number[]>();
    for (const r of repostRows) {
      const list = repostsByPost.get(r.postId) || [];
      list.push(r.userId);
      repostsByPost.set(r.postId, list);
    }

    const viewerBookmarks = new Set(bookmarkRows.map((b) => b.postId));

    return postRows
      .map((p) => {
        const author = userMap.get(p.userId);
        if (!author) return null;
        const media = mediaByPost.get(p.id) || [];
        const likedBy = likesByPost.get(p.id) || [];
        const repostUsers = repostsByPost.get(p.id) || [];
        const firstImage = media.find((m) => m.type === 'image' || m.type === 'gif')?.url || null;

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
          author,
        };
      })
      .filter((p): p is HydratedPost => Boolean(p));
  } catch (error) {
    throw new Error('Failed to load posts', { cause: error });
  }
}

export async function canViewerSeePost(
  postRow: { userId: number; visibility?: string | null; content: string },
  authorIsPrivate: boolean,
  viewerId?: number | null,
  viewerUsername?: string | null
): Promise<boolean> {
  if (viewerId && viewerId === postRow.userId) return true;
  const vis = normalizeVisibility(postRow.visibility);

  if (authorIsPrivate || vis === 'followers') {
    if (!viewerId) return false;
    const [rel] = await db
      .select({ followerId: followers.followerId })
      .from(followers)
      .where(and(eq(followers.followerId, viewerId), eq(followers.followingId, postRow.userId)))
      .limit(1);
    return Boolean(rel);
  }

  if (vis === 'mentioned') {
    if (!viewerId || !viewerUsername) return false;
    return postRow.content.toLowerCase().includes(`@${viewerUsername.toLowerCase()}`);
  }

  return true;
}

export async function getPostById(
  postId: number,
  viewerId?: number | null,
  viewerUsername?: string | null
): Promise<HydratedPost | null> {
  try {
    const [row] = await db
      .select({
        id: posts.id,
        userId: posts.userId,
        content: posts.content,
        visibility: posts.visibility,
        quotedPostId: posts.quotedPostId,
        impressions: posts.impressions,
        editedAt: posts.editedAt,
        createdAt: posts.createdAt,
        authorIsPrivate: users.isPrivate,
      })
      .from(posts)
      .innerJoin(users, eq(users.id, posts.userId))
      .where(and(eq(posts.id, postId), isNull(posts.deletedAt), isNull(users.deletedAt), eq(users.isBanned, false)))
      .limit(1);

    if (!row) return null;

    const allowed = await canViewerSeePost(row, row.authorIsPrivate, viewerId, viewerUsername);
    if (!allowed) return null;

    await db
      .update(posts)
      .set({ impressions: sql`${posts.impressions} + 1` })
      .where(eq(posts.id, postId));

    const [hydrated] = await hydratePosts([{ ...row, impressions: (row.impressions ?? 1) + 1 }], viewerId);
    return hydrated || null;
  } catch (error) {
    throw new Error('Failed to fetch post', { cause: error });
  }
}

export async function getFeedPosts(options: {
  viewerId?: number | null;
  viewerUsername?: string | null;
  authorId?: number | null;
  feed?: 'for-you' | 'following';
  limit?: number;
  offset?: number;
  cursor?: string | null;
}): Promise<{ posts: HydratedPost[]; hasMore: boolean; nextCursor: string | null }> {
  const limit = Math.min(Math.max(options.limit || 20, 1), 50);
  const offset = Math.max(options.offset || 0, 0);
  const feedMode = options.feed === 'following' ? 'following' : 'for-you';

  // Decode opaque cursor (base64url ISO timestamp) if supplied
  let cursorDate: Date | null = null;
  if (options.cursor) {
    try {
      const decoded = Buffer.from(options.cursor, 'base64url').toString('utf8');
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
      getNotInterestedPostIds(options.viewerId),
    ]);

    let followedIds: number[] = [];
    if (options.viewerId) {
      const f = await db
        .select({ followingId: followers.followingId })
        .from(followers)
        .where(eq(followers.followerId, options.viewerId));
      followedIds = f.map((r) => r.followingId);
    }

    const conditions = [isNull(posts.deletedAt), isNull(users.deletedAt), eq(users.isBanned, false)];

    if (cursorDate) {
      conditions.push(lt(posts.createdAt, cursorDate));
    }

    if (options.authorId) {
      conditions.push(eq(posts.userId, options.authorId));
    } else if (feedMode === 'following' && options.viewerId) {
      const followingAndSelf = Array.from(new Set([options.viewerId, ...followedIds]));
      conditions.push(inArray(posts.userId, followingAndSelf));
    }

    if (hiddenUserIds.length > 0 && !options.authorId) {
      conditions.push(sql`${posts.userId} NOT IN (${sql.join(hiddenUserIds.map((id) => sql`${id}`), sql`, `)})`);
    }

    const allowedPrivateIds = Array.from(new Set([...(options.viewerId ? [options.viewerId] : []), ...followedIds]));
    if (allowedPrivateIds.length > 0) {
      conditions.push(or(eq(users.isPrivate, false), inArray(posts.userId, allowedPrivateIds))!);
      conditions.push(
        or(
          eq(posts.visibility, 'public'),
          and(eq(posts.visibility, 'followers'), inArray(posts.userId, allowedPrivateIds)),
          ...(options.viewerId ? [eq(posts.userId, options.viewerId)] : [])
        )!
      );
    } else {
      conditions.push(eq(users.isPrivate, false));
      conditions.push(eq(posts.visibility, 'public'));
    }

    const fetchLimit =
      feedMode === 'for-you' && !options.authorId && offset === 0 && !cursorDate
        ? Math.max(limit + 10, 50)
        : limit + 10;

    const rows = await db
      .select({
        id: posts.id,
        userId: posts.userId,
        content: posts.content,
        visibility: posts.visibility,
        quotedPostId: posts.quotedPostId,
        impressions: posts.impressions,
        editedAt: posts.editedAt,
        createdAt: posts.createdAt,
      })
      .from(posts)
      .innerJoin(users, eq(users.id, posts.userId))
      .where(and(...conditions))
      .orderBy(desc(posts.createdAt))
      .limit(fetchLimit)
      .offset(cursorDate ? 0 : offset);

    // Filter out not-interested posts and active muted keywords (unless viewing own posts)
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

    // Lightweight ranking for "For You" feed: freshness, relationships, engagement, diversity
    if (feedMode === 'for-you' && !options.authorId && offset === 0 && !cursorDate) {
      const followedSet = new Set(followedIds.map(String));
      const now = Date.now();
      hydrated.sort((a, b) => {
        const ageHoursA = Math.max(0.25, (now - new Date(a.createdAt).getTime()) / 3_600_000);
        const ageHoursB = Math.max(0.25, (now - new Date(b.createdAt).getTime()) / 3_600_000);
        const engA = a.likes * 2 + a.comments * 3 + a.reposts * 2.5 + (followedSet.has(a.authorId) ? 5 : 0);
        const engB = b.likes * 2 + b.comments * 3 + b.reposts * 2.5 + (followedSet.has(b.authorId) ? 5 : 0);
        const scoreA = (engA + 4) / Math.pow(ageHoursA + 1.5, 0.85);
        const scoreB = (engB + 4) / Math.pow(ageHoursB + 1.5, 0.85);
        return scoreB - scoreA;
      });
    }

    const sliced = hydrated.slice(0, limit);
    const lastItem = sliced[sliced.length - 1];
    const nextCursor = hasMore && lastItem ? Buffer.from(lastItem.createdAt, 'utf8').toString('base64url') : null;

    if (sliced.length > 0) {
      const servedIds = sliced.map((p) => Number(p.id)).filter(Number.isFinite);
      if (servedIds.length > 0) {
        db.update(posts)
          .set({ impressions: sql`${posts.impressions} + 1` })
          .where(inArray(posts.id, servedIds))
          .catch(() => {});
      }
    }

    return { posts: sliced, hasMore, nextCursor };
  } catch (error) {
    throw new Error('Failed to load feed posts', { cause: error });
  }
}

export async function indexPostHashtags(postId: number, content: string) {
  await db.delete(postHashtags).where(eq(postHashtags.postId, postId));
  const tagMatches = Array.from(
    new Set((content.match(/#([a-zA-Z0-9_]{2,40})/g) || []).map((t) => t.slice(1).toLowerCase()))
  );
  for (const tag of tagMatches) {
    await db.insert(hashtags).values({ tag }).onConflictDoNothing();
    const [ht] = await db.select().from(hashtags).where(eq(hashtags.tag, tag)).limit(1);
    if (ht) {
      await db.insert(postHashtags).values({ postId, hashtagId: ht.id }).onConflictDoNothing();
    }
  }
}

export async function createPostWithEntities(params: {
  userId: number;
  content: string;
  visibility?: 'public' | 'followers' | 'mentioned';
  mediaUrl?: string | null;
  mediaType?: 'image' | 'video' | 'gif';
  altText?: string | null;
  mediaItems?: Array<{ url: string; type: 'image' | 'video' | 'gif'; altText?: string | null }>;
  quotedPostId?: number | null;
}): Promise<{ post: HydratedPost; mentionedUserIds: number[]; quotedAuthorId: number | null }> {
  try {
    let validQuotedId: number | null = null;
    let quotedAuthorId: number | null = null;

    if (params.quotedPostId && Number.isFinite(params.quotedPostId)) {
      const [qp] = await db
        .select({ id: posts.id, userId: posts.userId })
        .from(posts)
        .where(and(eq(posts.id, params.quotedPostId), isNull(posts.deletedAt)))
        .limit(1);
      if (qp) {
        validQuotedId = qp.id;
        if (qp.userId !== params.userId) {
          quotedAuthorId = qp.userId;
        }
      }
    }

    const [created] = await db
      .insert(posts)
      .values({
        userId: params.userId,
        content: params.content,
        visibility: normalizeVisibility(params.visibility),
        quotedPostId: validQuotedId,
      })
      .returning();

    const attachments: Array<{ url: string; type: 'image' | 'video' | 'gif'; altText?: string | null }> =
      params.mediaItems && params.mediaItems.length > 0
        ? params.mediaItems.slice(0, 4)
        : params.mediaUrl
        ? [{ url: params.mediaUrl, type: params.mediaType || 'image', altText: params.altText || null }]
        : [];

    for (let i = 0; i < attachments.length; i++) {
      const att = attachments[i];
      await db.insert(postMedia).values({
        postId: created.id,
        mediaUrl: att.url,
        mediaType: att.type,
        altText: att.altText?.trim().slice(0, 400) || null,
        sortOrder: i,
      });
    }

    await indexPostHashtags(created.id, params.content);

    if (quotedAuthorId) {
      await db.insert(notifications).values({
        userId: quotedAuthorId,
        sourceUserId: params.userId,
        type: 'quote',
        postId: created.id,
        message: 'quoted your post',
      });
    }

    const mentionMatches = Array.from(
      new Set((params.content.match(/@([a-zA-Z0-9_]{2,30})/g) || []).map((m) => m.slice(1).toLowerCase()))
    );
    const mentionedUserIds: number[] = [];
    for (const handle of mentionMatches) {
      const [target] = await db
        .select({ id: users.id })
        .from(users)
        .where(and(ilike(users.username, handle), ne(users.id, params.userId)))
        .limit(1);
      if (target) {
        mentionedUserIds.push(target.id);
        await db.insert(notifications).values({
          userId: target.id,
          sourceUserId: params.userId,
          type: 'mention',
          postId: created.id,
          message: 'mentioned you in a post',
        });
      }
    }

    const [hydrated] = await hydratePosts([created], params.userId);
    return { post: hydrated, mentionedUserIds, quotedAuthorId };
  } catch (error) {
    throw new Error('Failed to create post', { cause: error });
  }
}

export async function getTrendingHashtags(limit = 8) {
  try {
    const rows = await db
      .select({
        id: hashtags.id,
        tag: hashtags.tag,
        postCount: count(postHashtags.postId),
      })
      .from(hashtags)
      .innerJoin(postHashtags, eq(postHashtags.hashtagId, hashtags.id))
      .innerJoin(posts, eq(posts.id, postHashtags.postId))
      .innerJoin(users, eq(users.id, posts.userId))
      .where(
        and(
          isNull(posts.deletedAt),
          eq(posts.visibility, 'public'),
          isNull(users.deletedAt),
          eq(users.isPrivate, false),
          eq(users.isBanned, false)
        )
      )
      .groupBy(hashtags.id, hashtags.tag)
      .orderBy(desc(count(postHashtags.postId)), desc(hashtags.createdAt))
      .limit(limit);

    return rows.map((r) => ({
      id: String(r.id),
      tag: `#${r.tag}`,
      name: `#${r.tag.charAt(0).toUpperCase()}${r.tag.slice(1)}`,
      category: 'Trending on BellBird',
      chirpsCount: Number(r.postCount),
    }));
  } catch (error) {
    throw new Error('Failed to load trending hashtags', { cause: error });
  }
}

export async function searchPlatform(params: {
  query: string;
  tab: string;
  viewerId?: number | null;
}) {
  const raw = params.query.trim();
  const clean = raw.replace(/^[@#]/, '');
  const likePattern = `%${clean}%`;

  try {
    const [blockedIds, activeKeywords] = await Promise.all([
      getBlockedAndMutedUserIds(params.viewerId),
      getActiveMutedKeywords(params.viewerId),
    ]);

    const userConds = [isNull(users.deletedAt), eq(users.isBanned, false)];
    if (blockedIds.length > 0) {
      userConds.push(sql`${users.id} NOT IN (${sql.join(blockedIds.map((id) => sql`${id}`), sql`, `)})`);
    }
    if (clean) {
      userConds.push(
        or(
          ilike(users.username, likePattern),
          ilike(profiles.displayName, likePattern),
          ilike(profiles.bio, likePattern)
        )!
      );
    }

    const matchedUsers = await db
      .select({ id: users.id })
      .from(users)
      .leftJoin(profiles, eq(profiles.userId, users.id))
      .where(and(...userConds))
      .limit(20);

    const userMap = await getHydratedUsersByIds(
      matchedUsers.map((u) => u.id),
      params.viewerId
    );
    const usersList = matchedUsers.map((u) => userMap.get(u.id)).filter((u): u is HydratedUser => Boolean(u));

    // Private/restricted posts never leak through search
    const postConds = [
      isNull(posts.deletedAt),
      isNull(users.deletedAt),
      eq(users.isBanned, false),
      eq(users.isPrivate, false),
      eq(posts.visibility, 'public'),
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
        )!
      );
    }

    const matchedPostRows = await db
      .select({
        id: posts.id,
        userId: posts.userId,
        content: posts.content,
        visibility: posts.visibility,
        quotedPostId: posts.quotedPostId,
        impressions: posts.impressions,
        editedAt: posts.editedAt,
        createdAt: posts.createdAt,
      })
      .from(posts)
      .innerJoin(users, eq(users.id, posts.userId))
      .leftJoin(profiles, eq(profiles.userId, users.id))
      .where(and(...postConds))
      .orderBy(desc(posts.createdAt))
      .limit(35);

    const lowerKeywords = activeKeywords.map((k) => k.keyword.toLowerCase());
    const unmutedRows =
      lowerKeywords.length > 0
        ? matchedPostRows.filter((r) => !lowerKeywords.some((kw) => r.content.toLowerCase().includes(kw)))
        : matchedPostRows;

    let hydratedPosts = await hydratePosts(unmutedRows, params.viewerId);

    if (params.tab === 'media') {
      hydratedPosts = hydratedPosts.filter((p) => p.media.length > 0);
    } else if (params.tab === 'top') {
      hydratedPosts.sort((a, b) => b.likes * 2 + b.comments + b.reposts - (a.likes * 2 + a.comments + a.reposts));
    }

    const trends = await getTrendingHashtags(8);

    return {
      query: raw,
      tab: params.tab,
      posts: hydratedPosts,
      users: usersList,
      trends,
      totalCount: hydratedPosts.length + usersList.length,
    };
  } catch (error) {
    throw new Error('Failed to execute search', { cause: error });
  }
}

export async function getPostComments(postId: number, viewerId?: number | null) {
  try {
    const rows = await db
      .select()
      .from(comments)
      .where(and(eq(comments.postId, postId), isNull(comments.deletedAt)))
      .orderBy(comments.createdAt)
      .limit(150);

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
      author: authorMap.get(c.userId) || null,
    }));
  } catch (error) {
    throw new Error('Failed to fetch comments', { cause: error });
  }
}

export async function getUserNotifications(userId: number) {
  try {
    const [rows, settings] = await Promise.all([
      db
        .select()
        .from(notifications)
        .where(eq(notifications.userId, userId))
        .orderBy(desc(notifications.createdAt))
        .limit(50),
      getUserSettings(userId),
    ]);

    const prefs = settings.notifications;
    const filteredRows = rows.filter((n) => {
      if (n.type === 'like' && !prefs.likes) return false;
      if (n.type === 'comment' && !prefs.replies) return false;
      if (n.type === 'repost' && !prefs.reposts) return false;
      if (n.type === 'quote' && !prefs.quotes) return false;
      if ((n.type === 'follow' || n.type === 'follow_request') && !prefs.follows) return false;
      if (n.type === 'mention' && !prefs.mentions) return false;
      return true;
    });

    const actorIds = filteredRows.map((r) => r.sourceUserId).filter((id): id is number => id !== null);
    const postIds = filteredRows.map((r) => r.postId).filter((id): id is number => id !== null);

    const [actorMap, relatedPosts] = await Promise.all([
      getHydratedUsersByIds(actorIds, userId),
      postIds.length > 0
        ? db.select({ id: posts.id, content: posts.content }).from(posts).where(inArray(posts.id, postIds))
        : Promise.resolve([]),
    ]);

    const postMap = new Map(relatedPosts.map((p) => [p.id, p]));

    return filteredRows.map((n) => ({
      id: String(n.id),
      type: n.type,
      message: n.message,
      read: n.isRead,
      createdAt: n.createdAt.toISOString(),
      actor: n.sourceUserId ? actorMap.get(n.sourceUserId) || null : null,
      post: n.postId ? postMap.get(n.postId) || null : null,
    }));
  } catch (error) {
    throw new Error('Failed to load notifications', { cause: error });
  }
}

// --- 24-HOUR STORIES ---

export async function getActiveStories(viewerId?: number | null): Promise<HydratedStory[]> {
  try {
    const now = new Date();
    const hiddenIds = await getBlockedAndMutedUserIds(viewerId);
    const conds = [gt(stories.expiresAt, now)];
    if (hiddenIds.length > 0) {
      conds.push(sql`${stories.userId} NOT IN (${sql.join(hiddenIds.map((id) => sql`${id}`), sql`, `)})`);
    }

    const rows = await db
      .select()
      .from(stories)
      .where(and(...conds))
      .orderBy(desc(stories.createdAt))
      .limit(40);

    if (rows.length === 0) return [];

    const storyIds = rows.map((r) => r.id);
    const [authorMap, viewRows] = await Promise.all([
      getHydratedUsersByIds(
        rows.map((r) => r.userId),
        viewerId
      ),
      db.select().from(storyViews).where(inArray(storyViews.storyId, storyIds)),
    ]);

    const viewsByStory = new Map<number, typeof viewRows>();
    for (const v of viewRows) {
      const list = viewsByStory.get(v.storyId) || [];
      list.push(v);
      viewsByStory.set(v.storyId, list);
    }

    return rows
      .map((s) => {
        const author = authorMap.get(s.userId);
        if (!author) return null;
        const sv = viewsByStory.get(s.id) || [];
        const myView = viewerId ? sv.find((v) => v.viewerId === viewerId) : undefined;
        const reactionCounts = new Map<string, number>();
        for (const v of sv) {
          if (v.reaction) {
            reactionCounts.set(v.reaction, (reactionCounts.get(v.reaction) || 0) + 1);
          }
        }
        return {
          id: String(s.id),
          userId: String(s.userId),
          mediaUrl: s.mediaUrl,
          mediaType: (s.mediaType === 'image' || s.mediaType === 'video' ? s.mediaType : 'text') as
            | 'text'
            | 'image'
            | 'video',
          caption: s.caption,
          bgColor: s.bgColor,
          expiresAt: s.expiresAt.toISOString(),
          createdAt: s.createdAt.toISOString(),
          viewsCount: sv.length,
          viewedByMe: Boolean(myView),
          myReaction: myView?.reaction || null,
          reactions: Array.from(reactionCounts.entries()).map(([emoji, count]) => ({ emoji, count })),
          author,
        };
      })
      .filter((s): s is HydratedStory => Boolean(s));
  } catch (error) {
    throw new Error('Failed to load active stories', { cause: error });
  }
}

// --- CUSTOM LISTS ---

export async function getUserLists(viewerId: number) {
  try {
    const rows = await db
      .select()
      .from(lists)
      .where(or(eq(lists.ownerId, viewerId), eq(lists.isPrivate, false)))
      .orderBy(desc(lists.createdAt))
      .limit(50);

    if (rows.length === 0) return [];
    const listIds = rows.map((r) => r.id);
    const [ownerMap, membersRows] = await Promise.all([
      getHydratedUsersByIds(
        rows.map((r) => r.ownerId),
        viewerId
      ),
      db.select().from(listMembers).where(inArray(listMembers.listId, listIds)),
    ]);

    const memberIds = Array.from(new Set(membersRows.map((m) => m.memberId)));
    const memberMap = await getHydratedUsersByIds(memberIds, viewerId);

    const membersByList = new Map<number, HydratedUser[]>();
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
      memberCount: (membersByList.get(l.id) || []).length,
    }));
  } catch (error) {
    throw new Error('Failed to load lists', { cause: error });
  }
}

export async function getListPosts(listId: number, viewerId?: number | null): Promise<HydratedPost[]> {
  try {
    const memberRows = await db
      .select({ memberId: listMembers.memberId })
      .from(listMembers)
      .where(eq(listMembers.listId, listId));
    const memberIds = memberRows.map((m) => m.memberId);
    if (memberIds.length === 0) return [];

    const rows = await db
      .select({
        id: posts.id,
        userId: posts.userId,
        content: posts.content,
        visibility: posts.visibility,
        quotedPostId: posts.quotedPostId,
        impressions: posts.impressions,
        editedAt: posts.editedAt,
        createdAt: posts.createdAt,
      })
      .from(posts)
      .innerJoin(users, eq(users.id, posts.userId))
      .where(
        and(
          inArray(posts.userId, memberIds),
          isNull(posts.deletedAt),
          isNull(users.deletedAt),
          eq(users.isBanned, false),
          eq(posts.visibility, 'public')
        )
      )
      .orderBy(desc(posts.createdAt))
      .limit(40);

    return hydratePosts(rows, viewerId);
  } catch (error) {
    throw new Error('Failed to load list timeline', { cause: error });
  }
}

// --- CREATOR ANALYTICS ---

export async function getCreatorAnalytics(userId: number) {
  try {
    const [userMap, myPostRows] = await Promise.all([
      getHydratedUsersByIds([userId], userId, true),
      db
        .select({
          id: posts.id,
          userId: posts.userId,
          content: posts.content,
          visibility: posts.visibility,
          quotedPostId: posts.quotedPostId,
          impressions: posts.impressions,
          editedAt: posts.editedAt,
          createdAt: posts.createdAt,
        })
        .from(posts)
        .where(and(eq(posts.userId, userId), isNull(posts.deletedAt)))
        .orderBy(desc(posts.createdAt))
        .limit(100),
    ]);

    const me = userMap.get(userId);
    const hydrated = await hydratePosts(myPostRows, userId);

    const totalImpressions = hydrated.reduce((acc, p) => acc + p.impressions, 0);
    const totalLikes = hydrated.reduce((acc, p) => acc + p.likes, 0);
    const totalComments = hydrated.reduce((acc, p) => acc + p.comments, 0);
    const totalReposts = hydrated.reduce((acc, p) => acc + p.reposts, 0);
    const totalEngagements = totalLikes + totalComments + totalReposts;
    const engagementRate = totalImpressions > 0 ? Number(((totalEngagements / totalImpressions) * 100).toFixed(1)) : 0;

    const today = new Date();
    const dailySeries: Array<{ date: string; posts: number; impressions: number; engagements: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const dayPosts = hydrated.filter((p) => p.createdAt.slice(0, 10) === key);
      dailySeries.push({
        date: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        posts: dayPosts.length,
        impressions: dayPosts.reduce((s, p) => s + p.impressions, 0),
        engagements: dayPosts.reduce((s, p) => s + p.likes + p.comments + p.reposts, 0),
      });
    }

    const topPosts = [...hydrated]
      .sort((a, b) => b.likes * 2 + b.comments * 3 + b.reposts * 2 + b.impressions * 0.1 - (a.likes * 2 + a.comments * 3 + a.reposts * 2 + a.impressions * 0.1))
      .slice(0, 6);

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
        profileVisits: me?.profileVisits || 0,
      },
      dailySeries,
      topPosts,
    };
  } catch (error) {
    throw new Error('Failed to load creator analytics', { cause: error });
  }
}

// --- GDPR / PRIVACY DATA EXPORT ---

export async function buildUserDataExport(userId: number) {
  const [userMap, settings, myPosts, myComments, myBookmarks, myKeywords, myRequests] = await Promise.all([
    getHydratedUsersByIds([userId], userId, true),
    getUserSettings(userId),
    db
      .select({
        id: posts.id,
        content: posts.content,
        visibility: posts.visibility,
        impressions: posts.impressions,
        editedAt: posts.editedAt,
        createdAt: posts.createdAt,
      })
      .from(posts)
      .where(and(eq(posts.userId, userId), isNull(posts.deletedAt)))
      .orderBy(desc(posts.createdAt))
      .limit(500),
    db
      .select({
        id: comments.id,
        postId: comments.postId,
        content: comments.content,
        createdAt: comments.createdAt,
      })
      .from(comments)
      .where(and(eq(comments.userId, userId), isNull(comments.deletedAt)))
      .orderBy(desc(comments.createdAt))
      .limit(500),
    db
      .select({ postId: bookmarks.postId, createdAt: bookmarks.createdAt })
      .from(bookmarks)
      .where(eq(bookmarks.userId, userId)),
    getActiveMutedKeywords(userId),
    db
      .select({
        id: userDataRequests.id,
        requestType: userDataRequests.requestType,
        status: userDataRequests.status,
        createdAt: userDataRequests.createdAt,
      })
      .from(userDataRequests)
      .where(eq(userDataRequests.userId, userId))
      .orderBy(desc(userDataRequests.createdAt)),
  ]);

  return {
    exportedAt: new Date().toISOString(),
    platform: 'BellBird',
    account: userMap.get(userId) || null,
    settings,
    mutedKeywords: myKeywords,
    posts: myPosts,
    comments: myComments,
    bookmarks: myBookmarks,
    dataRequests: myRequests,
  };
}

// --- ADMIN OVERVIEW & AUDIT LOGS ---

export async function logAdminAction(params: {
  actorId: number;
  action: string;
  targetType: string;
  targetId?: string | number | null;
  details?: string | null;
}) {
  try {
    await db.insert(auditLogs).values({
      actorId: params.actorId,
      action: params.action,
      targetType: params.targetType,
      targetId: params.targetId !== undefined && params.targetId !== null ? String(params.targetId) : null,
      details: params.details || null,
    });
  } catch {
    // Non-blocking audit trail write
  }
}

export async function getAdminOverview() {
  try {
    const [[uCount], [pCount], [openReports], [cCount], [mCount], [pendingVerif], [activeStories]] = await Promise.all([
      db.select({ total: count() }).from(users).where(isNull(users.deletedAt)),
      db.select({ total: count() }).from(posts).where(isNull(posts.deletedAt)),
      db.select({ total: count() }).from(reports).where(eq(reports.status, 'open')),
      db.select({ total: count() }).from(comments).where(isNull(comments.deletedAt)),
      db.select({ total: count() }).from(messages).where(isNull(messages.deletedAt)),
      db.select({ total: count() }).from(verificationRequests).where(eq(verificationRequests.status, 'pending')),
      db.select({ total: count() }).from(stories).where(gt(stories.expiresAt, new Date())),
    ]);

    return {
      totalUsers: Number(uCount.total),
      totalPosts: Number(pCount.total),
      openReports: Number(openReports.total),
      totalComments: Number(cCount.total),
      totalMessages: Number(mCount.total),
      pendingVerifications: Number(pendingVerif.total),
      activeStories: Number(activeStories.total),
    };
  } catch (error) {
    throw new Error('Failed to load admin overview metrics', { cause: error });
  }
}
