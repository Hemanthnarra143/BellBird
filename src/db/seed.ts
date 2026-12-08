import { count, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  users,
  profiles,
  posts,
  postMedia,
  followers,
  likes,
  comments,
  hashtags,
  postHashtags,
  notifications,
  messages,
} from './schema.ts';
import { hashPassword } from '../middleware/security.ts';

function svgAvatar(initials: string, bg: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160"><rect width="160" height="160" fill="${bg}"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#ffffff" font-family="system-ui,sans-serif" font-size="56" font-weight="700">${initials}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function svgCover(c1: string, c2: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="400" viewBox="0 0 1200 400"><defs><linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/></linearGradient></defs><rect width="1200" height="400" fill="url(#g)"/><circle cx="980" cy="90" r="180" fill="#ffffff" fill-opacity="0.08"/><circle cx="220" cy="340" r="220" fill="#ffffff" fill-opacity="0.06"/></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

let seededPromise: Promise<void> | null = null;

export function ensureSeeded(): Promise<void> {
  if (!seededPromise) {
    seededPromise = runSeed().catch((err) => {
      seededPromise = null;
      console.error('[Seed] Initial seed failed:', err);
    });
  }
  return seededPromise;
}

async function runSeed() {
  const [{ total }] = await db.select({ total: count() }).from(users);
  if (Number(total) > 0) return;

  const demoPasswordHash = await hashPassword('BellBird2026!');

  const seedUsers = [
    {
      uid: 'seed_admin_1',
      username: 'bellbird_hq',
      email: 'hq@bellbird.app',
      displayName: 'BellBird Official',
      bio: 'Official updates, product releases, and community announcements. #bellbird #updates',
      location: 'Global',
      website: 'https://bellbird.app',
      role: 'admin',
      isVerified: true,
      avatar: svgAvatar('BB', '#1769FF'),
      cover: svgCover('#0A192F', '#1769FF'),
    },
    {
      uid: 'seed_user_2',
      username: 'maya_patel',
      email: 'maya@bellbird.app',
      displayName: 'Maya Patel',
      bio: 'Product designer & accessibility advocate. Crafting inclusive systems for web & mobile. #designsystems #wcag',
      location: 'Bengaluru, India',
      website: 'https://mayapatel.design',
      role: 'user',
      isVerified: true,
      avatar: svgAvatar('MP', '#0F766E'),
      cover: svgCover('#0F766E', '#14B8A6'),
    },
    {
      uid: 'seed_user_3',
      username: 'alex_dev',
      email: 'alex@bellbird.app',
      displayName: 'Alex Rivera',
      bio: 'Full-stack TypeScript engineer exploring PostgreSQL, React 19, and real-time WebSockets. #webdev #react19',
      location: 'Seattle, WA',
      website: 'https://alexrivera.dev',
      role: 'user',
      isVerified: false,
      avatar: svgAvatar('AR', '#1D4ED8'),
      cover: svgCover('#1E293B', '#2563EB'),
    },
    {
      uid: 'seed_user_4',
      username: 'sarah_lens',
      email: 'sarah@bellbird.app',
      displayName: 'Sarah Chen',
      bio: 'Urban photographer & visual storyteller capturing light and geometry. #photography #minimalism',
      location: 'London, UK',
      website: 'https://sarahchen.studio',
      role: 'user',
      isVerified: true,
      avatar: svgAvatar('SC', '#7C3AED'),
      cover: svgCover('#312E81', '#7C3AED'),
    },
    {
      uid: 'seed_user_5',
      username: 'bellbird_user',
      email: 'demo@bellbird.app',
      displayName: 'BellBird Demo',
      bio: 'Exploring the BellBird community. Building calm, fast social experiences. #technology #bellbird',
      location: 'San Francisco, CA',
      website: 'https://bellbird.app',
      role: 'admin',
      isVerified: true,
      avatar: svgAvatar('BD', '#0A192F'),
      cover: svgCover('#0A192F', '#3B82F6'),
    },
  ];

  const insertedUsers: Array<{ id: number; username: string }> = [];

  for (const su of seedUsers) {
    const [u] = await db
      .insert(users)
      .values({
        uid: su.uid,
        username: su.username,
        email: su.email,
        passwordHash: demoPasswordHash,
        provider: 'password',
        role: su.role,
        isVerified: su.isVerified,
      })
      .onConflictDoNothing()
      .returning({ id: users.id, username: users.username });

    if (u) {
      insertedUsers.push(u);
      await db
        .insert(profiles)
        .values({
          userId: u.id,
          displayName: su.displayName,
          bio: su.bio,
          profileImage: su.avatar,
          coverImage: su.cover,
          location: su.location,
          website: su.website,
        })
        .onConflictDoNothing();
    }
  }

  if (insertedUsers.length < 5) return;

  const [hq, maya, alex, sarah, demo] = insertedUsers;

  // Seed follows
  await db
    .insert(followers)
    .values([
      { followerId: demo.id, followingId: hq.id },
      { followerId: demo.id, followingId: maya.id },
      { followerId: demo.id, followingId: alex.id },
      { followerId: maya.id, followingId: hq.id },
      { followerId: maya.id, followingId: sarah.id },
      { followerId: alex.id, followingId: demo.id },
      { followerId: sarah.id, followingId: demo.id },
    ])
    .onConflictDoNothing();

  // Seed posts
  const seedPostsData = [
    {
      userId: hq.id,
      content:
        'Welcome to BellBird! Real-time WebSocket messaging, PostgreSQL-backed feeds, light & dark modes, and built-in community safety tools are now live. #bellbird #updates #technology',
      tags: ['bellbird', 'updates', 'technology'],
      hoursAgo: 1,
    },
    {
      userId: maya.id,
      content:
        'Great contrast ratios, keyboard focus rings, and clean typography make social feeds dramatically easier on the eyes—especially when switching between light and dark mode. #designsystems #wcag',
      tags: ['designsystems', 'wcag'],
      hoursAgo: 3,
    },
    {
      userId: alex.id,
      content:
        'Just shipped parameterized PostgreSQL queries with Drizzle ORM, composite unique constraints on likes & follows, and real-time group chat over WebSockets! Shoutout to @maya_patel for the UI review. #webdev #react19',
      tags: ['webdev', 'react19'],
      hoursAgo: 5,
    },
    {
      userId: sarah.id,
      content:
        'Chasing blue-hour reflections across quiet city plazas this evening. Sometimes the simplest framing tells the best story. #photography #minimalism',
      tags: ['photography', 'minimalism'],
      hoursAgo: 9,
      mediaUrl: svgCover('#0F172A', '#38BDF8'),
    },
    {
      userId: demo.id,
      content:
        'Testing out hashtags, comments, reposts, and instant translation across the flock. Drop a reply below with your favorite #technology trend this year! #bellbird',
      tags: ['technology', 'bellbird'],
      hoursAgo: 14,
    },
  ];

  const createdPostIds: number[] = [];

  for (const sp of seedPostsData) {
    const [createdPost] = await db
      .insert(posts)
      .values({
        userId: sp.userId,
        content: sp.content,
        createdAt: new Date(Date.now() - sp.hoursAgo * 3600 * 1000),
      })
      .returning({ id: posts.id });

    createdPostIds.push(createdPost.id);

    if (sp.mediaUrl) {
      await db.insert(postMedia).values({
        postId: createdPost.id,
        mediaUrl: sp.mediaUrl,
        mediaType: 'image',
      });
    }

    for (const tag of sp.tags) {
      const normalized = tag.toLowerCase();
      await db.insert(hashtags).values({ tag: normalized }).onConflictDoNothing();
      const [ht] = await db.select().from(hashtags).where(eq(hashtags.tag, normalized)).limit(1);
      if (ht) {
        await db
          .insert(postHashtags)
          .values({ postId: createdPost.id, hashtagId: ht.id })
          .onConflictDoNothing();
      }
    }
  }

  // Seed likes & comments
  await db
    .insert(likes)
    .values([
      { userId: maya.id, postId: createdPostIds[0] },
      { userId: alex.id, postId: createdPostIds[0] },
      { userId: demo.id, postId: createdPostIds[0] },
      { userId: demo.id, postId: createdPostIds[1] },
      { userId: sarah.id, postId: createdPostIds[2] },
      { userId: maya.id, postId: createdPostIds[4] },
    ])
    .onConflictDoNothing();

  await db.insert(comments).values([
    {
      userId: maya.id,
      postId: createdPostIds[0],
      content: 'The dark mode palette and fast keyboard navigation feel super crisp!',
    },
    {
      userId: alex.id,
      postId: createdPostIds[1],
      content: 'WCAG AA contrast makes a massive difference on mobile outdoors too.',
    },
    {
      userId: sarah.id,
      postId: createdPostIds[4],
      content: 'Local-first privacy and transparent moderation tools are my favorite trend this year.',
    },
  ]);

  // Seed notifications for demo user
  await db.insert(notifications).values([
    {
      userId: demo.id,
      sourceUserId: maya.id,
      type: 'like',
      postId: createdPostIds[4],
      message: 'liked your post',
    },
    {
      userId: demo.id,
      sourceUserId: alex.id,
      type: 'follow',
      message: 'started following you',
    },
    {
      userId: demo.id,
      sourceUserId: sarah.id,
      type: 'comment',
      postId: createdPostIds[4],
      message: 'commented on your post',
    },
  ]);

  // Seed initial direct message & group chat message
  await db.insert(messages).values([
    {
      senderId: maya.id,
      receiverId: demo.id,
      content: 'Hey! Welcome to BellBird. Let me know what you think of the new theme toggle!',
    },
    {
      senderId: hq.id,
      groupRoomId: 'flock-lounge',
      groupName: 'Flock Lounge',
      content: 'Welcome to the Flock Lounge group chat! Say hello to the community in real time.',
    },
    {
      senderId: alex.id,
      groupRoomId: 'builders-hub',
      groupName: 'Builders & Creators',
      content: 'Anyone else building with React 19 and PostgreSQL this week?',
    },
  ]);
}
