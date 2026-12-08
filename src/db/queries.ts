import { and, count, desc, eq, ilike, inArray, isNull, ne, or, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  users,
  profiles,
  posts,
  postMedia,
  followers,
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
  role: string;
  isPremium: boolean;
  isVerified: boolean;
  isPrivate: boolean;
  isSuspended: boolean;
  isBanned: boolean;
  followers: number;
  following: number;
  isFollowing: boolean;
  isBlocked: boolean;
  createdAt: string;
}

export interface HydratedPost {
  id: string;
  authorId: string;
  content: string;
  image: string | null;
  media: Array<{ id: string; url: string; type: 'image' | 'video' }>;
  likes: number;
  comments: number;
  reposts: number;
  createdAt: string;
  likedBy: string[];
  isLiked: boolean;
  isReposted: boolean;
  isBookmarked: boolean;
  author: HydratedUser;
}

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
    let viewerBlockedSet = new Set<number>();

    if (viewerId) {
      const vf = await db
        .select({ followingId: followers.followingId })
        .from(followers)
        .where(and(eq(followers.followerId, viewerId), inArray(followers.followingId, uniqueIds)));
      viewerFollowingSet = new Set(vf.map((r) => r.followingId));

      const vb = await db
        .select({ blockedUserId: blocks.blockedUserId })
        .from(blocks)
        .where(and(eq(blocks.blockerId, viewerId), inArray(blocks.blockedUserId, uniqueIds)));
      viewerBlockedSet = new Set(vb.map((r) => r.blockedUserId));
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
        role: u.role,
        isPremium: u.isVerified,
        isVerified: u.isVerified,
        isPrivate: u.isPrivate,
        isSuspended: u.isSuspended,
        isBanned: u.isBanned,
        followers: fwrMap.get(u.id) || 0,
        following: fwgMap.get(u.id) || 0,
        isFollowing: viewerFollowingSet.has(u.id),
        isBlocked: viewerBlockedSet.has(u.id),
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

// --- BLOCKED USER HELPER ---

export async function getBlockedUserIds(viewerId?: number | null): Promise<number[]> {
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

// --- POST HYDRATION & FEED ---

export async function hydratePosts(
  postRows: Array<{ id: number; userId: number; content: string; createdAt: Date }>,
  viewerId?: number | null
): Promise<HydratedPost[]> {
  if (postRows.length === 0) return [];
  try {
    const postIds = postRows.map((p) => p.id);
    const authorIds = postRows.map((p) => p.userId);

    const [userMap, mediaRows, likeRows, commentCounts, repostRows, bookmarkRows] = await Promise.all([
      getHydratedUsersByIds(authorIds, viewerId),
      db.select().from(postMedia).where(inArray(postMedia.postId, postIds)),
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

    const mediaByPost = new Map<number, Array<{ id: string; url: string; type: 'image' | 'video' }>>();
    for (const m of mediaRows) {
      const list = mediaByPost.get(m.postId) || [];
      list.push({ id: String(m.id), url: m.mediaUrl, type: m.mediaType === 'video' ? 'video' : 'image' });
      mediaByPost.set(m.postId, list);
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
        const firstImage = media.find((m) => m.type === 'image')?.url || null;

        return {
          id: String(p.id),
          authorId: String(p.userId),
          content: p.content,
          image: firstImage,
          media,
          likes: likedBy.length,
          comments: commentCountMap.get(p.id) || 0,
          reposts: repostUsers.length,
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

export async function getFeedPosts(options: {
  viewerId?: number | null;
  authorId?: number | null;
  limit?: number;
  offset?: number;
}): Promise<{ posts: HydratedPost[]; hasMore: boolean }> {
  const limit = Math.min(Math.max(options.limit || 20, 1), 50);
  const offset = Math.max(options.offset || 0, 0);

  try {
    const blockedIds = await getBlockedUserIds(options.viewerId);

    // Get accounts viewer follows so private accounts can still be seen by followers
    let followedIds: number[] = [];
    if (options.viewerId) {
      const f = await db
        .select({ followingId: followers.followingId })
        .from(followers)
        .where(eq(followers.followerId, options.viewerId));
      followedIds = f.map((r) => r.followingId);
    }

    const conditions = [isNull(posts.deletedAt), isNull(users.deletedAt), eq(users.isBanned, false)];

    if (options.authorId) {
      conditions.push(eq(posts.userId, options.authorId));
    }

    if (blockedIds.length > 0) {
      conditions.push(sql`${posts.userId} NOT IN (${sql.join(blockedIds.map((id) => sql`${id}`), sql`, `)})`);
    }

    // Privacy rule: show public accounts, or own posts, or followed private accounts
    const allowedPrivateIds = Array.from(new Set([...(options.viewerId ? [options.viewerId] : []), ...followedIds]));
    if (allowedPrivateIds.length > 0) {
      conditions.push(
        or(
          eq(users.isPrivate, false),
          inArray(posts.userId, allowedPrivateIds)
        )!
      );
    } else {
      conditions.push(eq(users.isPrivate, false));
    }

    const rows = await db
      .select({
        id: posts.id,
        userId: posts.userId,
        content: posts.content,
        createdAt: posts.createdAt,
      })
      .from(posts)
      .innerJoin(users, eq(users.id, posts.userId))
      .where(and(...conditions))
      .orderBy(desc(posts.createdAt))
      .limit(limit + 1)
      .offset(offset);

    const hasMore = rows.length > limit;
    const sliced = hasMore ? rows.slice(0, limit) : rows;
    const hydrated = await hydratePosts(sliced, options.viewerId);
    return { posts: hydrated, hasMore };
  } catch (error) {
    throw new Error('Failed to load feed posts', { cause: error });
  }
}

export async function createPostWithEntities(params: {
  userId: number;
  content: string;
  mediaUrl?: string | null;
  mediaType?: 'image' | 'video';
}): Promise<{ post: HydratedPost; mentionedUserIds: number[] }> {
  try {
    const [created] = await db
      .insert(posts)
      .values({
        userId: params.userId,
        content: params.content,
      })
      .returning();

    if (params.mediaUrl) {
      await db.insert(postMedia).values({
        postId: created.id,
        mediaUrl: params.mediaUrl,
        mediaType: params.mediaType || 'image',
      });
    }

    // Extract #hashtags and link in hashtags + post_hashtags
    const tagMatches = Array.from(new Set((params.content.match(/#([a-zA-Z0-9_]{2,40})/g) || []).map((t) => t.slice(1).toLowerCase())));
    for (const tag of tagMatches) {
      await db.insert(hashtags).values({ tag }).onConflictDoNothing();
      const [ht] = await db.select().from(hashtags).where(eq(hashtags.tag, tag)).limit(1);
      if (ht) {
        await db.insert(postHashtags).values({ postId: created.id, hashtagId: ht.id }).onConflictDoNothing();
      }
    }

    // Extract @mentions and create notifications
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
    return { post: hydrated, mentionedUserIds };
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
      .leftJoin(postHashtags, eq(postHashtags.hashtagId, hashtags.id))
      .groupBy(hashtags.id, hashtags.tag)
      .orderBy(desc(count(postHashtags.postId)), desc(hashtags.createdAt))
      .limit(limit);

    return rows.map((r) => ({
      id: String(r.id),
      tag: `#${r.tag}`,
      name: `#${r.tag.charAt(0).toUpperCase()}${r.tag.slice(1)}`,
      category: 'Trending on BellBird',
      chirpsCount: Number(r.postCount) || 1,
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
    const blockedIds = await getBlockedUserIds(params.viewerId);

    // Search users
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

    // Search posts
    const postConds = [isNull(posts.deletedAt), isNull(users.deletedAt), eq(users.isBanned, false), eq(users.isPrivate, false)];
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
        createdAt: posts.createdAt,
      })
      .from(posts)
      .innerJoin(users, eq(users.id, posts.userId))
      .leftJoin(profiles, eq(profiles.userId, users.id))
      .where(and(...postConds))
      .orderBy(desc(posts.createdAt))
      .limit(30);

    let hydratedPosts = await hydratePosts(matchedPostRows, params.viewerId);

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
      .limit(100);

    const authorMap = await getHydratedUsersByIds(
      rows.map((r) => r.userId),
      viewerId
    );

    return rows.map((c) => ({
      id: String(c.id),
      postId: String(c.postId),
      userId: String(c.userId),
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
    const rows = await db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, userId))
      .orderBy(desc(notifications.createdAt))
      .limit(50);

    const actorIds = rows.map((r) => r.sourceUserId).filter((id): id is number => id !== null);
    const postIds = rows.map((r) => r.postId).filter((id): id is number => id !== null);

    const [actorMap, relatedPosts] = await Promise.all([
      getHydratedUsersByIds(actorIds, userId),
      postIds.length > 0
        ? db.select({ id: posts.id, content: posts.content }).from(posts).where(inArray(posts.id, postIds))
        : Promise.resolve([]),
    ]);

    const postMap = new Map(relatedPosts.map((p) => [p.id, p]));

    return rows.map((n) => ({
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

export async function getAdminOverview() {
  try {
    const [[uCount], [pCount], [openReports], [cCount], [mCount]] = await Promise.all([
      db.select({ total: count() }).from(users).where(isNull(users.deletedAt)),
      db.select({ total: count() }).from(posts).where(isNull(posts.deletedAt)),
      db.select({ total: count() }).from(reports).where(eq(reports.status, 'open')),
      db.select({ total: count() }).from(comments).where(isNull(comments.deletedAt)),
      db.select({ total: count() }).from(messages).where(isNull(messages.deletedAt)),
    ]);

    return {
      totalUsers: Number(uCount.total),
      totalPosts: Number(pCount.total),
      openReports: Number(openReports.total),
      totalComments: Number(cCount.total),
      totalMessages: Number(mCount.total),
    };
  } catch (error) {
    throw new Error('Failed to load admin overview metrics', { cause: error });
  }
}
