import type { Request } from 'express';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { posts, profiles, users } from '../db/schema.ts';
import { findUserByIdentifier, getPostById } from '../db/queries.ts';

export interface ServerSeoPayload {
  title: string;
  description: string;
  canonicalUrl: string;
  ogType: 'website' | 'article' | 'profile';
  imageUrl: string;
  imageAlt: string;
  noIndex: boolean;
  jsonLd: Record<string, unknown>;
}

const SITE_NAME = 'BellBird';
const DEFAULT_TITLE = 'BellBird – Real-Time Social Community & Conversations';
const DEFAULT_DESCRIPTION =
  'Join BellBird to share posts, photos, and stories, follow creators, and connect in real-time conversations with built-in privacy controls.';

const NOINDEX_PREFIXES = [
  '/auth',
  '/settings',
  '/messages',
  '/notifications',
  '/bookmarks',
  '/lists',
  '/analytics',
  '/admin',
  '/search',
];

let sitemapCache: { origin: string; xml: string; expiresAt: number } | null = null;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function safeJsonLdStringify(payload: Record<string, unknown>): string {
  return JSON.stringify(payload).replace(/</g, '\\u003c');
}

function truncateText(text: string, maxLen: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, Math.max(0, maxLen - 1)).trimEnd()}…`;
}

export function resolveAppOrigin(req: Request): string {
  const configured = process.env.APP_URL?.trim();
  if (configured && /^https?:\/\/[^/\s]+/i.test(configured)) {
    return configured.replace(/\/+$/, '');
  }
  const forwardedProto = req.get('x-forwarded-proto')?.split(',')[0]?.trim();
  const proto = forwardedProto === 'https' || forwardedProto === 'http' ? forwardedProto : req.protocol || 'https';
  const host = req.get('x-forwarded-host')?.split(',')[0]?.trim() || req.get('host') || 'localhost:3000';
  return `${proto}://${host}`.replace(/\/+$/, '');
}

export function buildRobotsTxt(origin: string): string {
  return [
    'User-agent: *',
    'Allow: /',
    'Allow: /post/',
    'Allow: /profile/',
    'Allow: /policies',
    'Disallow: /api/',
    'Disallow: /admin',
    'Disallow: /auth',
    'Disallow: /messages',
    'Disallow: /notifications',
    'Disallow: /settings',
    'Disallow: /bookmarks',
    'Disallow: /lists',
    'Disallow: /analytics',
    '',
    `Sitemap: ${origin}/sitemap.xml`,
    '',
  ].join('\n');
}

export async function buildSitemapXml(origin: string): Promise<string> {
  const now = Date.now();
  if (sitemapCache && sitemapCache.origin === origin && sitemapCache.expiresAt > now) {
    return sitemapCache.xml;
  }

  const urls: Array<{ loc: string; lastmod: string; changefreq: string; priority: string }> = [
    {
      loc: `${origin}/`,
      lastmod: new Date().toISOString(),
      changefreq: 'hourly',
      priority: '1.0',
    },
    {
      loc: `${origin}/policies`,
      lastmod: new Date().toISOString(),
      changefreq: 'monthly',
      priority: '0.4',
    },
  ];

  try {
    const [publicPosts, publicUsers] = await Promise.all([
      db
        .select({
          id: posts.id,
          createdAt: posts.createdAt,
          editedAt: posts.editedAt,
        })
        .from(posts)
        .innerJoin(users, eq(users.id, posts.userId))
        .where(
          and(
            isNull(posts.deletedAt),
            isNull(users.deletedAt),
            eq(users.isPrivate, false),
            eq(users.isBanned, false),
            eq(posts.visibility, 'public')
          )
        )
        .orderBy(desc(posts.createdAt))
        .limit(250),
      db
        .select({
          id: users.id,
          createdAt: users.createdAt,
          updatedAt: profiles.updatedAt,
        })
        .from(users)
        .leftJoin(profiles, eq(profiles.userId, users.id))
        .where(
          and(
            isNull(users.deletedAt),
            eq(users.isPrivate, false),
            eq(users.isBanned, false)
          )
        )
        .orderBy(desc(users.createdAt))
        .limit(250),
    ]);

    for (const p of publicPosts) {
      urls.push({
        loc: `${origin}/post/${p.id}`,
        lastmod: (p.editedAt || p.createdAt).toISOString(),
        changefreq: 'daily',
        priority: '0.8',
      });
    }

    for (const u of publicUsers) {
      urls.push({
        loc: `${origin}/profile/${u.id}`,
        lastmod: (u.updatedAt || u.createdAt).toISOString(),
        changefreq: 'weekly',
        priority: '0.7',
      });
    }
  } catch (err) {
    console.warn('[SEO] Sitemap database query fallback:', err);
  }

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls.map(
      (u) =>
        `  <url><loc>${escapeXml(u.loc)}</loc><lastmod>${escapeXml(u.lastmod)}</lastmod><changefreq>${u.changefreq}</changefreq><priority>${u.priority}</priority></url>`
    ),
    '</urlset>',
  ].join('\n');

  sitemapCache = { origin, xml, expiresAt: now + 5 * 60 * 1000 };
  return xml;
}

function buildHomeJsonLd(origin: string): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${origin}/#organization`,
        name: SITE_NAME,
        url: `${origin}/`,
        logo: {
          '@type': 'ImageObject',
          url: `${origin}/icons/icon-512.png`,
        },
        description:
          'Real-time social community platform built for fast conversations, creator discovery, and privacy-first sharing.',
      },
      {
        '@type': 'WebSite',
        '@id': `${origin}/#website`,
        name: SITE_NAME,
        url: `${origin}/`,
        description: DEFAULT_DESCRIPTION,
        publisher: { '@id': `${origin}/#organization` },
        potentialAction: {
          '@type': 'SearchAction',
          target: `${origin}/search?q={search_term_string}`,
          'query-input': 'required name=search_term_string',
        },
      },
      {
        '@type': 'WebApplication',
        '@id': `${origin}/#webapp`,
        name: SITE_NAME,
        url: `${origin}/`,
        applicationCategory: 'SocialNetworkingApplication',
        operatingSystem: 'All',
        description: DEFAULT_DESCRIPTION,
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
        },
      },
    ],
  };
}

export async function resolveRouteSeo(rawPath: string, origin: string): Promise<ServerSeoPayload> {
  const pathname = rawPath.split('?')[0] || '/';
  const defaultImage = `${origin}/og-card.jpg`;
  const canonicalUrl = `${origin}${pathname === '/' ? '/' : pathname.replace(/\/+$/, '')}`;

  const isNoIndexRoute = NOINDEX_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  if (isNoIndexRoute) {
    const labelMap: Record<string, string> = {
      '/auth': 'Sign In or Join BellBird',
      '/settings': 'Settings & Privacy – BellBird',
      '/messages': 'Direct Messages – BellBird',
      '/notifications': 'Notifications – BellBird',
      '/bookmarks': 'Saved Bookmarks – BellBird',
      '/lists': 'Curated Lists – BellBird',
      '/analytics': 'Creator Analytics – BellBird',
      '/admin': 'Moderation Console – BellBird',
      '/search': 'Search & Explore – BellBird',
    };
    const matchedPrefix = NOINDEX_PREFIXES.find(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
    );
    return {
      title: (matchedPrefix && labelMap[matchedPrefix]) || DEFAULT_TITLE,
      description: DEFAULT_DESCRIPTION,
      canonicalUrl,
      ogType: 'website',
      imageUrl: defaultImage,
      imageAlt: `${SITE_NAME} social platform`,
      noIndex: true,
      jsonLd: buildHomeJsonLd(origin),
    };
  }

  if (pathname === '/policies') {
    return {
      title: 'Community Guidelines, Privacy & Terms – BellBird',
      description:
        'Review BellBird community guidelines, privacy protections, content moderation standards, and terms of service.',
      canonicalUrl,
      ogType: 'website',
      imageUrl: defaultImage,
      imageAlt: 'BellBird Community Guidelines and Privacy Policy',
      noIndex: false,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: 'BellBird Community Guidelines, Privacy & Terms',
        url: canonicalUrl,
        isPartOf: { '@type': 'WebSite', name: SITE_NAME, url: `${origin}/` },
      },
    };
  }

  // Dynamic Post SEO (/post/:id)
  const postMatch = pathname.match(/^\/post\/(\d+)$/);
  if (postMatch) {
    const postId = Number(postMatch[1]);
    try {
      const post = await getPostById(postId, null);
      if (post && post.visibility === 'public' && !post.author.isPrivate) {
        const snippet = truncateText(post.content, 48);
        const title = truncateText(`${post.author.name} on BellBird: "${snippet}"`, 60);
        const description = truncateText(
          `${post.author.name} (@${post.author.username}): ${post.content}`,
          155
        );
        const firstHttpMedia = post.media?.find(
          (m) => m.type !== 'video' && /^https?:\/\//i.test(m.url)
        );
        const imageUrl = firstHttpMedia?.url || defaultImage;

        return {
          title,
          description,
          canonicalUrl,
          ogType: 'article',
          imageUrl,
          imageAlt: firstHttpMedia?.altText || `Post by ${post.author.name} on BellBird`,
          noIndex: false,
          jsonLd: {
            '@context': 'https://schema.org',
            '@type': 'SocialMediaPosting',
            headline: truncateText(post.content, 110),
            articleBody: post.content,
            datePublished: post.createdAt,
            ...(post.editedAt ? { dateModified: post.editedAt } : {}),
            url: canonicalUrl,
            image: imageUrl,
            author: {
              '@type': 'Person',
              name: post.author.name,
              alternateName: `@${post.author.username}`,
              url: `${origin}/profile/${post.author.id}`,
            },
            publisher: {
              '@type': 'Organization',
              name: SITE_NAME,
              url: `${origin}/`,
            },
            interactionStatistic: [
              {
                '@type': 'InteractionCounter',
                interactionType: 'https://schema.org/LikeAction',
                userInteractionCount: post.likes,
              },
              {
                '@type': 'InteractionCounter',
                interactionType: 'https://schema.org/CommentAction',
                userInteractionCount: post.comments,
              },
              {
                '@type': 'InteractionCounter',
                interactionType: 'https://schema.org/ShareAction',
                userInteractionCount: post.reposts,
              },
            ],
          },
        };
      }
      return {
        title: 'Post Unavailable – BellBird',
        description: DEFAULT_DESCRIPTION,
        canonicalUrl,
        ogType: 'article',
        imageUrl: defaultImage,
        imageAlt: `${SITE_NAME} post`,
        noIndex: true,
        jsonLd: buildHomeJsonLd(origin),
      };
    } catch {
      // Fall through to default metadata
    }
  }

  // Dynamic Profile SEO (/profile/:id)
  const profileMatch = pathname.match(/^\/profile\/([^/]+)$/);
  if (profileMatch && profileMatch[1] !== 'me') {
    try {
      const target = await findUserByIdentifier(decodeURIComponent(profileMatch[1]), null);
      if (target && !target.isPrivate) {
        const title = truncateText(`${target.name} (@${target.username}) – BellBird`, 60);
        const description = truncateText(
          target.bio
            ? `${target.name} (@${target.username}) on BellBird: ${target.bio}`
            : `Follow ${target.name} (@${target.username}) on BellBird for real-time posts, photos, and conversations.`,
          155
        );
        const imageUrl =
          target.avatar && /^https?:\/\//i.test(target.avatar) ? target.avatar : defaultImage;

        return {
          title,
          description,
          canonicalUrl: `${origin}/profile/${target.id}`,
          ogType: 'profile',
          imageUrl,
          imageAlt: `${target.name} (@${target.username}) profile on BellBird`,
          noIndex: false,
          jsonLd: {
            '@context': 'https://schema.org',
            '@type': 'ProfilePage',
            url: `${origin}/profile/${target.id}`,
            mainEntity: {
              '@type': 'Person',
              name: target.name,
              alternateName: `@${target.username}`,
              description: target.bio || undefined,
              url: `${origin}/profile/${target.id}`,
              image: imageUrl,
              interactionStatistic: {
                '@type': 'InteractionCounter',
                interactionType: 'https://schema.org/FollowAction',
                userInteractionCount: target.followers,
              },
            },
          },
        };
      }
      return {
        title: 'Profile – BellBird',
        description: DEFAULT_DESCRIPTION,
        canonicalUrl,
        ogType: 'profile',
        imageUrl: defaultImage,
        imageAlt: `${SITE_NAME} profile`,
        noIndex: true,
        jsonLd: buildHomeJsonLd(origin),
      };
    } catch {
      // Fall through to default metadata
    }
  }

  // Default Home / Guest Landing SEO
  return {
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    canonicalUrl: `${origin}/`,
    ogType: 'website',
    imageUrl: defaultImage,
    imageAlt: `${SITE_NAME} — Real-Time Social Community & Conversations`,
    noIndex: false,
    jsonLd: buildHomeJsonLd(origin),
  };
}

export function injectSeoIntoHtml(html: string, seo: ServerSeoPayload): string {
  const robotsValue = seo.noIndex
    ? 'noindex, nofollow'
    : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';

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
