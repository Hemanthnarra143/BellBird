import type { Request } from 'express';
import { and, desc, eq, ilike, inArray, isNull, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { hashtags, postHashtags, posts, profiles, seoPageSettings, users } from '../db/schema.ts';
import { findUserByIdentifier, getFeedPosts, getPostById, hydratePosts, type HydratedPost } from '../db/queries.ts';
import {
  BRAND_ALTERNATE_NAMES,
  BRAND_SAME_AS,
  CURATED_TOPICS,
  HELP_ARTICLES,
  HOME_FAQ,
  HOME_SEO,
  OFFICIAL_DOMAIN,
  PLAY_STORE_ASO,
  SITE_FULL_NAME,
  SITE_NAME,
  STATIC_SEO_PAGES,
  buildAllPageSeoRecords,
  findCuratedTopic,
  findHelpArticle,
  findPageSeoRecord,
  findStaticSeoPage,
  type BreadcrumbItem,
  type CuratedTopic,
  type HelpArticle,
  type SeoIndexStatus,
  type SeoPageRecord,
  type SeoStaticPage,
} from './seoCatalog.ts';

export type SitemapPartition = 'core' | 'help' | 'topics' | 'profiles' | 'posts';

export const SITEMAP_PARTITIONS: SitemapPartition[] = [
  'core',
  'help',
  'topics',
  'profiles',
  'posts',
];

export interface ServerSeoPayload {
  statusCode: number;
  title: string;
  description: string;
  canonicalUrl: string;
  ogType: 'website' | 'article' | 'profile';
  imageUrl: string;
  imageAlt: string;
  noIndex: boolean;
  jsonLd: Record<string, unknown>;
  ssrBodyHtml: string;
}

export interface TopicPostsResponse {
  slug: string;
  isCurated: boolean;
  isIndexable: boolean;
  topic: CuratedTopic | {
    slug: string;
    tag: string;
    name: string;
    title: string;
    description: string;
    summary: string;
    relatedSlugs: string[];
  };
  posts: HydratedPost[];
  page: number;
  limit: number;
  totalPosts: number;
  totalPages: number;
}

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
  '/profile/me',
];

const SITEMAP_CACHE_TTL_MS = 5 * 60 * 1000;
const OVERRIDES_CACHE_TTL_MS = 30 * 1000;
const partitionCache = new Map<string, { xml: string; expiresAt: number }>();

type SeoOverrideRow = typeof seoPageSettings.$inferSelect;
let overridesCache: { map: Map<string, SeoOverrideRow>; expiresAt: number } | null = null;

export function invalidateSeoCaches(): void {
  partitionCache.clear();
  overridesCache = null;
}

async function loadSeoOverridesMap(): Promise<Map<string, SeoOverrideRow>> {
  const now = Date.now();
  if (overridesCache && overridesCache.expiresAt > now) {
    return overridesCache.map;
  }
  const map = new Map<string, SeoOverrideRow>();
  try {
    const rows = await db.select().from(seoPageSettings);
    for (const row of rows) {
      map.set(row.path, row);
    }
  } catch (err) {
    console.warn('[SEO] Override table fallback:', err);
  }
  overridesCache = { map, expiresAt: now + OVERRIDES_CACHE_TTL_MS };
  return map;
}

export async function getAllMergedSeoPages(origin: string): Promise<SeoPageRecord[]> {
  const base = buildAllPageSeoRecords(origin);
  const overrides = await loadSeoOverridesMap();
  const cleanOrigin = origin.replace(/\/+$/, '');

  return base.map((record) => {
    const ov = overrides.get(record.path);
    if (!ov) return record;
    const normalizedStatus: SeoIndexStatus =
      ov.indexStatus === 'Index, Follow' ||
      ov.indexStatus === 'Noindex, Nofollow' ||
      ov.indexStatus === 'Conditional (Quality & Privacy Gated)'
        ? ov.indexStatus
        : ov.indexable
        ? 'Index, Follow'
        : 'Noindex, Nofollow';

    return {
      ...record,
      pageUrl: record.path === '/' ? `${cleanOrigin}/` : `${cleanOrigin}${record.path}`,
      urlSlug: ov.urlSlug || record.urlSlug,
      parentPage: ov.parentPage || record.parentPage,
      focusKeyword: ov.focusKeyword || record.focusKeyword,
      titleTag: ov.titleTag || record.titleTag,
      metaDescription: ov.metaDescription || record.metaDescription,
      indexable: Boolean(ov.indexable),
      indexStatus: normalizedStatus,
      isCustomized: true,
      updatedAt: ov.updatedAt ? new Date(ov.updatedAt).toISOString() : undefined,
    };
  });
}

export interface SaveSeoPageInput {
  path: string;
  urlSlug: string;
  parentPage: string;
  focusKeyword: string;
  titleTag: string;
  metaDescription: string;
  indexable: boolean;
  indexStatus: SeoIndexStatus;
}

export async function saveSeoPageSetting(
  input: SaveSeoPageInput,
  updatedByUserId: number | null,
  origin: string
): Promise<SeoPageRecord> {
  const cleanPath = input.path === '/' ? '/' : input.path.replace(/\/+$/, '');
  const now = new Date();
  await db
    .insert(seoPageSettings)
    .values({
      path: cleanPath,
      urlSlug: input.urlSlug.trim(),
      parentPage: input.parentPage.trim(),
      focusKeyword: input.focusKeyword.trim(),
      titleTag: input.titleTag.trim(),
      metaDescription: input.metaDescription.trim(),
      indexable: input.indexable,
      indexStatus: input.indexStatus,
      updatedBy: updatedByUserId,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: seoPageSettings.path,
      set: {
        urlSlug: input.urlSlug.trim(),
        parentPage: input.parentPage.trim(),
        focusKeyword: input.focusKeyword.trim(),
        titleTag: input.titleTag.trim(),
        metaDescription: input.metaDescription.trim(),
        indexable: input.indexable,
        indexStatus: input.indexStatus,
        updatedBy: updatedByUserId,
        updatedAt: now,
      },
    });

  invalidateSeoCaches();
  const merged = await getAllMergedSeoPages(origin);
  const found = merged.find((p) => p.path === cleanPath);
  if (!found) {
    throw new Error('Page path not found in BellBird SEO registry');
  }
  return found;
}

export async function resetSeoPageSettings(targetPath?: string): Promise<void> {
  if (targetPath) {
    const cleanPath = targetPath === '/' ? '/' : targetPath.replace(/\/+$/, '');
    await db.delete(seoPageSettings).where(eq(seoPageSettings.path, cleanPath));
  } else {
    await db.delete(seoPageSettings);
  }
  invalidateSeoCaches();
}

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

function buildBreadcrumbJsonLd(origin: string, items: BreadcrumbItem[]): Record<string, unknown> {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => {
      const isLast = idx === items.length - 1;
      const entry: Record<string, unknown> = {
        '@type': 'ListItem',
        position: idx + 1,
        name: item.name,
      };
      if (!isLast) {
        entry.item = `${origin}${item.path}`;
      }
      return entry;
    }),
  };
}

function renderSsrShell(params: {
  h1: string;
  kicker?: string;
  lead: string;
  breadcrumbs?: BreadcrumbItem[];
  bodyHtml: string;
}): string {
  const navLinks = [
    { label: 'Home', href: '/' },
    { label: 'Features', href: '/features' },
    { label: 'Safety', href: '/safety' },
    { label: 'Privacy', href: '/privacy' },
    { label: 'Download', href: '/download' },
    { label: 'Help', href: '/help' },
    { label: 'About', href: '/about' },
  ];

  const breadcrumbHtml =
    params.breadcrumbs && params.breadcrumbs.length > 0
      ? `<nav aria-label="Breadcrumb" style="font-size:13px;color:#475569;margin-bottom:16px;">${params.breadcrumbs
          .map((b, i) =>
            i === params.breadcrumbs!.length - 1
              ? `<span>${escapeHtml(b.name)}</span>`
              : `<a href="${escapeHtml(b.path)}" style="color:#1769FF;text-decoration:none;">${escapeHtml(b.name)}</a>`
          )
          .join(' / ')}</nav>`
      : '';

  return `<div data-ssr-preview="true" style="max-width:860px;margin:0 auto;padding:24px 20px 64px;font-family:system-ui,-apple-system,sans-serif;color:#0f172a;line-height:1.6;">
  <header style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;padding-bottom:16px;margin-bottom:28px;border-bottom:1px solid #e2e8f0;">
    <a href="/" style="font-weight:800;font-size:18px;color:#0f172a;text-decoration:none;">${SITE_NAME}</a>
    <nav aria-label="Primary navigation" style="display:flex;flex-wrap:wrap;gap:14px;font-size:14px;">
      ${navLinks
        .map((l) => `<a href="${l.href}" style="color:#334155;text-decoration:none;">${l.label}</a>`)
        .join('')}
      <a href="/auth" style="color:#1769FF;font-weight:600;text-decoration:none;">Sign in</a>
    </nav>
  </header>
  <main>
    ${breadcrumbHtml}
    ${params.kicker ? `<p style="font-size:13px;font-weight:600;color:#1769FF;margin:0 0 8px;">${escapeHtml(params.kicker)}</p>` : ''}
    <h1 style="font-size:32px;line-height:1.2;font-weight:800;margin:0 0 12px;">${escapeHtml(params.h1)}</h1>
    <p style="font-size:17px;color:#334155;margin:0 0 28px;">${escapeHtml(params.lead)}</p>
    ${params.bodyHtml}
  </main>
  <footer style="margin-top:48px;padding-top:20px;border-top:1px solid #e2e8f0;font-size:13px;color:#64748b;display:flex;flex-wrap:wrap;gap:14px;">
    <span>${SITE_FULL_NAME}</span>
    <a href="/features" style="color:#475569;text-decoration:none;">Features</a>
    <a href="/safety" style="color:#475569;text-decoration:none;">Safety</a>
    <a href="/privacy" style="color:#475569;text-decoration:none;">Privacy</a>
    <a href="/download" style="color:#475569;text-decoration:none;">Download</a>
    <a href="/help" style="color:#475569;text-decoration:none;">Help Center</a>
    <a href="/about" style="color:#475569;text-decoration:none;">About</a>
    <a href="/terms" style="color:#475569;text-decoration:none;">Terms</a>
    <a href="/privacy-policy" style="color:#475569;text-decoration:none;">Privacy Policy</a>
    <a href="/policies" style="color:#475569;text-decoration:none;">Policies</a>
  </footer>
</div>`;
}

function isPreviewHostname(hostname: string): boolean {
  const clean = hostname.toLowerCase().replace(/:\d+$/, '');
  return /^ais-(dev|pre)-[a-z0-9.-]+\.run\.app$/i.test(clean);
}

export function isPreviewStagingHost(req: Request): boolean {
  const rawHost = (req.get('x-forwarded-host')?.split(',')[0]?.trim() || req.get('host') || '').toLowerCase();
  return isPreviewHostname(rawHost);
}

export function resolveAppOrigin(req: Request): string {
  const canonicalEnv = process.env.CANONICAL_ORIGIN?.trim();
  if (canonicalEnv && /^https?:\/\/[^/\s]+/i.test(canonicalEnv)) {
    return canonicalEnv.replace(/\/+$/, '');
  }
  const forwardedProto = req.get('x-forwarded-proto')?.split(',')[0]?.trim();
  const proto = forwardedProto === 'https' || forwardedProto === 'http' ? forwardedProto : req.protocol || 'https';
  const reqHost = req.get('x-forwarded-host')?.split(',')[0]?.trim() || req.get('host') || '';
  if (isPreviewStagingHost(req)) {
    return OFFICIAL_DOMAIN;
  }
  if (reqHost && !/^(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?$/i.test(reqHost)) {
    return `${proto}://${reqHost}`.replace(/\/+$/, '');
  }
  const configured = process.env.APP_URL?.trim();
  if (configured && /^https?:\/\/[^/\s]+/i.test(configured)) {
    try {
      const parsed = new URL(configured);
      if (isPreviewHostname(parsed.hostname)) {
        return OFFICIAL_DOMAIN;
      }
      return configured.replace(/\/+$/, '');
    } catch {
      // fall through to OFFICIAL_DOMAIN
    }
  }
  return OFFICIAL_DOMAIN;
}

export function buildRobotsTxt(origin: string): string {
  return [
    '# BellBird Search Engine Crawl Policy',
    '# Indexability is enforced server-side with HTTP status codes and robots meta directives.',
    'User-agent: *',
    'Allow: /',
    'Allow: /features',
    'Allow: /safety',
    'Allow: /privacy',
    'Allow: /about',
    'Allow: /download',
    'Allow: /help',
    'Allow: /topics/',
    'Allow: /post/',
    'Allow: /@',
    'Allow: /policies',
    'Allow: /terms',
    'Allow: /privacy-policy',
    'Allow: /feed.xml',
    'Disallow: /api/',
    'Disallow: /admin',
    'Disallow: /auth',
    'Disallow: /messages',
    'Disallow: /notifications',
    'Disallow: /settings',
    'Disallow: /bookmarks',
    'Disallow: /lists',
    'Disallow: /analytics',
    'Disallow: /search',
    '',
    `Sitemap: ${origin}/sitemap.xml`,
    '',
  ].join('\n');
}

export function buildSitemapIndexXml(origin: string): string {
  const nowIso = new Date().toISOString();
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...SITEMAP_PARTITIONS.map(
      (part) =>
        `  <sitemap><loc>${escapeXml(`${origin}/sitemaps/${part}.xml`)}</loc><lastmod>${escapeXml(nowIso)}</lastmod></sitemap>`
    ),
    '</sitemapindex>',
  ].join('\n');
}

function renderUrlset(
  urls: Array<{ loc: string; lastmod: string; changefreq: string; priority: string }>
): string {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls.map(
      (u) =>
        `  <url><loc>${escapeXml(u.loc)}</loc><lastmod>${escapeXml(u.lastmod)}</lastmod><changefreq>${u.changefreq}</changefreq><priority>${u.priority}</priority></url>`
    ),
    '</urlset>',
  ].join('\n');
}

export async function buildSitemapPartitionXml(
  partition: SitemapPartition,
  origin: string
): Promise<string> {
  const cacheKey = `${origin}::${partition}`;
  const now = Date.now();
  const cached = partitionCache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    return cached.xml;
  }

  const nowIso = new Date().toISOString();
  const overrides = await loadSeoOverridesMap();
  const isPathAllowedInSitemap = (routePath: string) => {
    const ov = overrides.get(routePath);
    return ov ? Boolean(ov.indexable) : true;
  };
  const urls: Array<{ loc: string; lastmod: string; changefreq: string; priority: string }> = [];

  if (partition === 'core') {
    if (isPathAllowedInSitemap('/')) {
      urls.push({
        loc: `${origin}/`,
        lastmod: nowIso,
        changefreq: 'daily',
        priority: '1.0',
      });
    }
    for (const page of STATIC_SEO_PAGES) {
      if (!isPathAllowedInSitemap(page.path)) continue;
      urls.push({
        loc: `${origin}${page.path}`,
        lastmod: `${page.updatedAt}T00:00:00.000Z`,
        changefreq: page.changefreq,
        priority: page.priority,
      });
    }
    if (isPathAllowedInSitemap('/help')) {
      urls.push({
        loc: `${origin}/help`,
        lastmod: nowIso,
        changefreq: 'weekly',
        priority: '0.8',
      });
    }
    if (isPathAllowedInSitemap('/policies')) {
      urls.push({
        loc: `${origin}/policies`,
        lastmod: nowIso,
        changefreq: 'monthly',
        priority: '0.5',
      });
    }
    if (isPathAllowedInSitemap('/terms')) {
      urls.push({
        loc: `${origin}/terms`,
        lastmod: nowIso,
        changefreq: 'monthly',
        priority: '0.6',
      });
    }
    if (isPathAllowedInSitemap('/privacy-policy')) {
      urls.push({
        loc: `${origin}/privacy-policy`,
        lastmod: nowIso,
        changefreq: 'monthly',
        priority: '0.6',
      });
    }
  } else if (partition === 'help') {
    for (const article of HELP_ARTICLES) {
      if (!isPathAllowedInSitemap(article.path)) continue;
      urls.push({
        loc: `${origin}${article.path}`,
        lastmod: `${article.updatedAt}T00:00:00.000Z`,
        changefreq: 'monthly',
        priority: '0.75',
      });
    }
  } else if (partition === 'topics') {
    const seen = new Set<string>();
    for (const topic of CURATED_TOPICS) {
      seen.add(topic.slug);
      if (!isPathAllowedInSitemap(`/topics/${topic.slug}`)) continue;
      urls.push({
        loc: `${origin}/topics/${topic.slug}`,
        lastmod: nowIso,
        changefreq: 'daily',
        priority: '0.8',
      });
    }
    try {
      // Include active non-curated hashtags ONLY if they have >= 2 public eligible posts
      const tagRows = await db
        .select({
          tag: hashtags.tag,
          postCount: sql<number>`count(distinct ${posts.id})::int`,
        })
        .from(hashtags)
        .innerJoin(postHashtags, eq(postHashtags.hashtagId, hashtags.id))
        .innerJoin(posts, eq(posts.id, postHashtags.postId))
        .innerJoin(users, eq(users.id, posts.userId))
        .where(
          and(
            isNull(posts.deletedAt),
            isNull(users.deletedAt),
            eq(posts.visibility, 'public'),
            eq(users.isPrivate, false),
            eq(users.isBanned, false),
            eq(users.isSuspended, false)
          )
        )
        .groupBy(hashtags.tag)
        .limit(100);

      for (const row of tagRows) {
        const slug = row.tag.toLowerCase().replace(/^#/, '');
        if (!/^[a-z0-9_-]{2,40}$/.test(slug) || seen.has(slug)) continue;
        if (Number(row.postCount) >= 2) {
          seen.add(slug);
          urls.push({
            loc: `${origin}/topics/${slug}`,
            lastmod: nowIso,
            changefreq: 'daily',
            priority: '0.65',
          });
        }
      }
    } catch (err) {
      console.warn('[SEO] Topics sitemap DB fallback:', err);
    }
  } else if (partition === 'profiles') {
    try {
      // Canonical /@username URLs only — exclude private, banned, suspended, deleted, and empty profiles
      const publicUsers = await db
        .select({
          id: users.id,
          username: users.username,
          isVerified: users.isVerified,
          createdAt: users.createdAt,
          bio: profiles.bio,
          updatedAt: profiles.updatedAt,
          publicPostCount: sql<number>`(
            SELECT count(*)::int FROM posts p
            WHERE p.user_id = ${users.id}
              AND p.deleted_at IS NULL
              AND p.visibility = 'public'
          )`,
        })
        .from(users)
        .leftJoin(profiles, eq(profiles.userId, users.id))
        .where(
          and(
            isNull(users.deletedAt),
            eq(users.isPrivate, false),
            eq(users.isBanned, false),
            eq(users.isSuspended, false)
          )
        )
        .orderBy(desc(users.createdAt))
        .limit(500);

      for (const u of publicUsers) {
        const hasSubstance =
          (u.bio && u.bio.trim().length >= 10) ||
          Number(u.publicPostCount) >= 1 ||
          Boolean(u.isVerified);
        if (!hasSubstance || !u.username) continue;
        urls.push({
          loc: `${origin}/@${encodeURIComponent(u.username)}`,
          lastmod: (u.updatedAt || u.createdAt).toISOString(),
          changefreq: 'weekly',
          priority: '0.7',
        });
      }
    } catch (err) {
      console.warn('[SEO] Profiles sitemap DB fallback:', err);
    }
  } else if (partition === 'posts') {
    try {
      // Selective indexing: public, non-deleted, public unbanned unsuspended author, non-thin (text >= 20 chars or media)
      const eligiblePosts = await db
        .select({
          id: posts.id,
          content: posts.content,
          createdAt: posts.createdAt,
          editedAt: posts.editedAt,
          mediaCount: sql<number>`(
            SELECT count(*)::int FROM post_media pm WHERE pm.post_id = ${posts.id}
          )`,
        })
        .from(posts)
        .innerJoin(users, eq(users.id, posts.userId))
        .where(
          and(
            isNull(posts.deletedAt),
            isNull(users.deletedAt),
            eq(posts.visibility, 'public'),
            eq(users.isPrivate, false),
            eq(users.isBanned, false),
            eq(users.isSuspended, false)
          )
        )
        .orderBy(desc(posts.createdAt))
        .limit(500);

      for (const p of eligiblePosts) {
        const isSubstantive = p.content.trim().length >= 20 || Number(p.mediaCount) > 0;
        if (!isSubstantive) continue;
        urls.push({
          loc: `${origin}/post/${p.id}`,
          lastmod: (p.editedAt || p.createdAt).toISOString(),
          changefreq: 'daily',
          priority: '0.75',
        });
      }
    } catch (err) {
      console.warn('[SEO] Posts sitemap DB fallback:', err);
    }
  }

  const xml = renderUrlset(urls);
  partitionCache.set(cacheKey, { xml, expiresAt: now + SITEMAP_CACHE_TTL_MS });
  return xml;
}

export async function buildPublicRssXml(origin: string): Promise<string> {
  const cacheKey = `${origin}::rss`;
  const now = Date.now();
  const cached = partitionCache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    return cached.xml;
  }

  const items: string[] = [];
  try {
    const recentRows = await db
      .select({
        id: posts.id,
        content: posts.content,
        createdAt: posts.createdAt,
        authorName: profiles.displayName,
        authorUsername: users.username,
      })
      .from(posts)
      .innerJoin(users, eq(users.id, posts.userId))
      .leftJoin(profiles, eq(profiles.userId, users.id))
      .where(
        and(
          isNull(posts.deletedAt),
          isNull(users.deletedAt),
          eq(posts.visibility, 'public'),
          eq(users.isPrivate, false),
          eq(users.isBanned, false),
          eq(users.isSuspended, false)
        )
      )
      .orderBy(desc(posts.createdAt))
      .limit(25);

    for (const row of recentRows) {
      const text = row.content.trim();
      if (text.length < 20) continue;
      const itemLink = `${origin}/post/${row.id}`;
      const displayName = row.authorName?.trim() || row.authorUsername;
      const itemTitle = truncateText(`${displayName} (@${row.authorUsername}): ${text}`, 100);
      items.push(
        [
          '    <item>',
          `      <title>${escapeXml(itemTitle)}</title>`,
          `      <link>${escapeXml(itemLink)}</link>`,
          `      <guid isPermaLink="true">${escapeXml(itemLink)}</guid>`,
          `      <pubDate>${new Date(row.createdAt).toUTCString()}</pubDate>`,
          `      <description>${escapeXml(truncateText(text, 280))}</description>`,
          '    </item>',
        ].join('\n')
      );
    }
  } catch (err) {
    console.warn('[SEO] RSS feed DB fallback:', err);
  }

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    '  <channel>',
    `    <title>${escapeXml(`${SITE_NAME} – Latest Public Conversations`)}</title>`,
    `    <link>${escapeXml(`${origin}/`)}</link>`,
    `    <description>${escapeXml(HOME_SEO.description)}</description>`,
    '    <language>en</language>',
    `    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>`,
    `    <atom:link href="${escapeXml(`${origin}/feed.xml`)}" rel="self" type="application/rss+xml" />`,
    ...items,
    '  </channel>',
    '</rss>',
  ].join('\n');

  partitionCache.set(cacheKey, { xml, expiresAt: now + SITEMAP_CACHE_TTL_MS });
  return xml;
}

export async function getTopicPublicPosts(
  rawSlug: string,
  rawPage = 1,
  rawLimit = 10
): Promise<TopicPostsResponse | null> {
  const slug = rawSlug.trim().toLowerCase().replace(/^#/, '');
  if (!/^[a-z0-9_-]{2,40}$/.test(slug)) {
    return null;
  }

  const curated = findCuratedTopic(slug);
  const page = Math.max(1, Math.min(Number.isFinite(rawPage) ? Math.floor(rawPage) : 1, 50));
  const limit = Math.max(1, Math.min(Number.isFinite(rawLimit) ? Math.floor(rawLimit) : 10, 20));
  const offset = (page - 1) * limit;

  let matchedPostIds: number[] = [];
  let totalPosts = 0;

  try {
    const [tagRow] = await db
      .select({ id: hashtags.id })
      .from(hashtags)
      .where(ilike(hashtags.tag, slug))
      .limit(1);

    if (tagRow) {
      const [countRow] = await db
        .select({ count: sql<number>`count(distinct ${posts.id})::int` })
        .from(postHashtags)
        .innerJoin(posts, eq(posts.id, postHashtags.postId))
        .innerJoin(users, eq(users.id, posts.userId))
        .where(
          and(
            eq(postHashtags.hashtagId, tagRow.id),
            isNull(posts.deletedAt),
            isNull(users.deletedAt),
            eq(posts.visibility, 'public'),
            eq(users.isPrivate, false),
            eq(users.isBanned, false),
            eq(users.isSuspended, false)
          )
        );
      totalPosts = Number(countRow?.count ?? 0);

      if (totalPosts > 0) {
        const rows = await db
          .select({ id: posts.id })
          .from(postHashtags)
          .innerJoin(posts, eq(posts.id, postHashtags.postId))
          .innerJoin(users, eq(users.id, posts.userId))
          .where(
            and(
              eq(postHashtags.hashtagId, tagRow.id),
              isNull(posts.deletedAt),
              isNull(users.deletedAt),
              eq(posts.visibility, 'public'),
              eq(users.isPrivate, false),
              eq(users.isBanned, false),
              eq(users.isSuspended, false)
            )
          )
          .orderBy(desc(posts.createdAt))
          .limit(limit)
          .offset(offset);
        matchedPostIds = rows.map((r) => r.id);
      }
    }

    // Also include text matches if curated topic has fewer hashtag-indexed rows
    if (matchedPostIds.length === 0 && curated) {
      const pattern = `%#${slug}%`;
      const [countRow] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(posts)
        .innerJoin(users, eq(users.id, posts.userId))
        .where(
          and(
            ilike(posts.content, pattern),
            isNull(posts.deletedAt),
            isNull(users.deletedAt),
            eq(posts.visibility, 'public'),
            eq(users.isPrivate, false),
            eq(users.isBanned, false),
            eq(users.isSuspended, false)
          )
        );
      totalPosts = Number(countRow?.count ?? 0);
      if (totalPosts > 0) {
        const rows = await db
          .select({ id: posts.id })
          .from(posts)
          .innerJoin(users, eq(users.id, posts.userId))
          .where(
            and(
              ilike(posts.content, pattern),
              isNull(posts.deletedAt),
              isNull(users.deletedAt),
              eq(posts.visibility, 'public'),
              eq(users.isPrivate, false),
              eq(users.isBanned, false),
              eq(users.isSuspended, false)
            )
          )
          .orderBy(desc(posts.createdAt))
          .limit(limit)
          .offset(offset);
        matchedPostIds = rows.map((r) => r.id);
      }
    }
  } catch (err) {
    console.warn('[SEO] Topic posts query fallback:', err);
  }

  // Reject uncurated empty/unknown topics with null -> 404
  if (!curated && totalPosts === 0) {
    return null;
  }

  let hydrated: HydratedPost[] = [];
  if (matchedPostIds.length > 0) {
    try {
      const rawRows = await db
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
        .where(inArray(posts.id, matchedPostIds))
        .orderBy(desc(posts.createdAt));
      hydrated = await hydratePosts(rawRows, null);
    } catch {
      hydrated = [];
    }
  }

  const isIndexable = Boolean(curated) || totalPosts >= 2;
  const totalPages = Math.max(1, Math.ceil(totalPosts / limit));

  const topicInfo = curated ?? {
    slug,
    tag: slug,
    name: `#${slug}`,
    title: `#${slug} Discussions on BellBird`,
    description: `Browse public posts and conversations tagged #${slug} on BellBird Social Media.`,
    summary: `Public posts from BellBird members sharing updates, questions, and ideas in #${slug}.`,
    relatedSlugs: CURATED_TOPICS.slice(0, 4).map((t) => t.slug),
  };

  return {
    slug,
    isCurated: Boolean(curated),
    isIndexable,
    topic: topicInfo,
    posts: hydrated,
    page,
    limit,
    totalPosts,
    totalPages,
  };
}

function buildHomeJsonLd(origin: string): Record<string, unknown> {
  const siteNavLinks = [
    { name: 'Features', url: `${origin}/features` },
    { name: 'Download BellBird App', url: `${origin}/download` },
    { name: 'Help Center', url: `${origin}/help` },
    { name: 'Community Safety', url: `${origin}/safety` },
    { name: 'Privacy Controls', url: `${origin}/privacy` },
    { name: 'About BellBird', url: `${origin}/about` },
    { name: 'Terms & Conditions', url: `${origin}/terms` },
    { name: 'Privacy Policy', url: `${origin}/privacy-policy` },
  ];

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${origin}/#organization`,
        name: SITE_NAME,
        legalName: SITE_FULL_NAME,
        alternateName: BRAND_ALTERNATE_NAMES,
        url: `${origin}/`,
        logo: {
          '@type': 'ImageObject',
          '@id': `${origin}/#logo`,
          url: `${origin}/icons/icon-512.png`,
          width: 512,
          height: 512,
        },
        image: `${origin}/og-card.jpg`,
        description: HOME_SEO.description,
        sameAs: BRAND_SAME_AS,
        knowsAbout: [
          'Social Networking',
          'Public Conversations',
          'Online Communities',
          'Digital Privacy',
        ],
        contactPoint: {
          '@type': 'ContactPoint',
          contactType: 'customer support',
          url: `${origin}/help`,
          availableLanguage: ['English'],
        },
      },
      {
        '@type': 'WebSite',
        '@id': `${origin}/#website`,
        name: SITE_NAME,
        alternateName: BRAND_ALTERNATE_NAMES,
        url: `${origin}/`,
        inLanguage: 'en',
        description: HOME_SEO.description,
        publisher: { '@id': `${origin}/#organization` },
      },
      {
        '@type': 'WebPage',
        '@id': `${origin}/#webpage`,
        url: `${origin}/`,
        name: HOME_SEO.title,
        description: HOME_SEO.description,
        inLanguage: 'en',
        isPartOf: { '@id': `${origin}/#website` },
        about: { '@id': `${origin}/#organization` },
        primaryImageOfPage: {
          '@type': 'ImageObject',
          url: `${origin}/og-card.jpg`,
          width: 1200,
          height: 675,
        },
      },
      {
        '@type': 'WebApplication',
        '@id': `${origin}/#webapp`,
        name: SITE_FULL_NAME,
        alternateName: SITE_NAME,
        url: `${origin}/`,
        downloadUrl: `${origin}${PLAY_STORE_ASO.downloadPath}`,
        applicationCategory: 'SocialNetworkingApplication',
        operatingSystem: 'Web, Android, iOS',
        description: HOME_SEO.description,
        publisher: { '@id': `${origin}/#organization` },
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
        },
      },
      {
        '@type': 'ItemList',
        '@id': `${origin}/#sitenav`,
        name: 'BellBird Primary Navigation',
        itemListElement: siteNavLinks.map((link, idx) => ({
          '@type': 'SiteNavigationElement',
          position: idx + 1,
          name: link.name,
          url: link.url,
        })),
      },
      {
        '@type': 'FAQPage',
        '@id': `${origin}/#faq`,
        mainEntity: HOME_FAQ.map((item) => ({
          '@type': 'Question',
          name: item.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: item.answer,
          },
        })),
      },
    ],
  };
}

function buildStaticPagePayload(page: SeoStaticPage, origin: string, defaultImage: string): ServerSeoPayload {
  const canonicalUrl = `${origin}${page.path}`;
  const graph: Array<Record<string, unknown>> = [
    {
      '@type': 'WebPage',
      '@id': `${canonicalUrl}#webpage`,
      name: page.h1,
      description: page.description,
      url: canonicalUrl,
      dateModified: page.updatedAt,
      isPartOf: { '@type': 'WebSite', name: SITE_NAME, url: `${origin}/` },
    },
    buildBreadcrumbJsonLd(origin, page.breadcrumbs),
  ];

  if (page.path === '/download') {
    graph.push({
      '@type': 'SoftwareApplication',
      name: PLAY_STORE_ASO.appName,
      applicationCategory: 'SocialNetworkingApplication',
      operatingSystem: 'Android 7.0+, iOS, Web',
      softwareVersion: PLAY_STORE_ASO.versionName,
      description: PLAY_STORE_ASO.shortDescription,
      url: canonicalUrl,
      downloadUrl: `${origin}${PLAY_STORE_ASO.downloadPath}`,
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'USD',
      },
    });
  }

  const sectionsHtml = page.sections
    .map(
      (sec) => `<section style="margin-bottom:24px;">
      <h2 style="font-size:20px;font-weight:700;margin:0 0 8px;">${escapeHtml(sec.heading)}</h2>
      <p style="margin:0 0 10px;color:#334155;">${escapeHtml(sec.body)}</p>
      ${
        sec.bullets && sec.bullets.length > 0
          ? `<ul style="padding-left:20px;margin:0;color:#334155;">${sec.bullets
              .map((b) => `<li style="margin-bottom:4px;">${escapeHtml(b)}</li>`)
              .join('')}</ul>`
          : ''
      }
    </section>`
    )
    .join('');

  const relatedHtml =
    page.relatedLinks.length > 0
      ? `<section style="margin-top:28px;padding-top:20px;border-top:1px solid #e2e8f0;">
          <h2 style="font-size:18px;font-weight:700;margin:0 0 12px;">Related BellBird pages</h2>
          <ul style="padding-left:20px;margin:0;">
            ${page.relatedLinks
              .map(
                (r) =>
                  `<li style="margin-bottom:6px;"><a href="${escapeHtml(r.path)}" style="color:#1769FF;font-weight:600;text-decoration:none;">${escapeHtml(r.label)}</a> — ${escapeHtml(r.note)}</li>`
              )
              .join('')}
          </ul>
        </section>`
      : '';

  return {
    statusCode: 200,
    title: page.title,
    description: page.description,
    canonicalUrl,
    ogType: 'website',
    imageUrl: defaultImage,
    imageAlt: `${page.h1} — ${SITE_NAME}`,
    noIndex: false,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': graph,
    },
    ssrBodyHtml: renderSsrShell({
      h1: page.h1,
      kicker: page.kicker,
      lead: page.summary,
      breadcrumbs: page.breadcrumbs,
      bodyHtml: `${sectionsHtml}${relatedHtml}`,
    }),
  };
}

function buildHelpArticlePayload(article: HelpArticle, origin: string, defaultImage: string): ServerSeoPayload {
  const canonicalUrl = `${origin}${article.path}`;
  const breadcrumbs: BreadcrumbItem[] = [
    { name: 'Home', path: '/' },
    { name: 'Help Center', path: '/help' },
    { name: article.h1, path: article.path },
  ];

  const stepsHtml = article.steps
    .map(
      (step) => `<section style="margin-bottom:20px;">
      <h2 style="font-size:19px;font-weight:700;margin:0 0 6px;">${escapeHtml(step.title)}</h2>
      <p style="margin:0;color:#334155;">${escapeHtml(step.body)}</p>
    </section>`
    )
    .join('');

  return {
    statusCode: 200,
    title: article.title,
    description: article.description,
    canonicalUrl,
    ogType: 'article',
    imageUrl: defaultImage,
    imageAlt: `${article.h1} — ${SITE_NAME} Help Center`,
    noIndex: false,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Article',
          headline: article.h1,
          description: article.description,
          dateModified: article.updatedAt,
          datePublished: article.updatedAt,
          url: canonicalUrl,
          author: {
            '@type': 'Organization',
            name: article.reviewer,
          },
          publisher: {
            '@type': 'Organization',
            name: SITE_NAME,
            url: `${origin}/`,
            logo: {
              '@type': 'ImageObject',
              url: `${origin}/icons/icon-512.png`,
            },
          },
        },
        buildBreadcrumbJsonLd(origin, breadcrumbs),
      ],
    },
    ssrBodyHtml: renderSsrShell({
      h1: article.h1,
      kicker: `BellBird Help · ${article.category}`,
      lead: article.shortAnswer,
      breadcrumbs,
      bodyHtml: `${stepsHtml}<p style="font-size:13px;color:#64748b;margin-top:24px;">Reviewed by ${escapeHtml(article.reviewer)} · Updated ${escapeHtml(article.updatedAt)}</p>`,
    }),
  };
}

function buildNotFoundPayload(pathname: string, origin: string, defaultImage: string): ServerSeoPayload {
  const canonicalUrl = `${origin}${pathname}`;
  return {
    statusCode: 404,
    title: 'Page Not Found (404) – BellBird',
    description: 'The BellBird page you requested could not be found. Browse features, help guides, curated topics, or return to the homepage.',
    canonicalUrl,
    ogType: 'website',
    imageUrl: defaultImage,
    imageAlt: `${SITE_NAME} — Page Not Found`,
    noIndex: true,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: 'Page Not Found',
      url: canonicalUrl,
    },
    ssrBodyHtml: renderSsrShell({
      h1: 'Page not found',
      kicker: 'Error 404',
      lead: 'This BellBird page may have moved, been removed, or switched to private visibility.',
      bodyHtml: `<ul style="padding-left:20px;margin:0;">
        <li style="margin-bottom:8px;"><a href="/" style="color:#1769FF;font-weight:600;text-decoration:none;">Return to BellBird Home</a></li>
        <li style="margin-bottom:8px;"><a href="/features" style="color:#1769FF;font-weight:600;text-decoration:none;">Explore BellBird Features</a></li>
        <li style="margin-bottom:8px;"><a href="/help" style="color:#1769FF;font-weight:600;text-decoration:none;">Browse the Help Center</a></li>
        <li style="margin-bottom:8px;"><a href="/topics/technology" style="color:#1769FF;font-weight:600;text-decoration:none;">Read Public Topic Discussions</a></li>
        <li style="margin-bottom:8px;"><a href="/download" style="color:#1769FF;font-weight:600;text-decoration:none;">Download BellBird App</a></li>
      </ul>`,
    }),
  };
}

async function resolveProfileSeo(
  identifier: string,
  origin: string,
  defaultImage: string,
  requestedPath: string
): Promise<ServerSeoPayload> {
  try {
    const target = await findUserByIdentifier(identifier, null);
    if (!target || target.isBanned || target.isSuspended) {
      return buildNotFoundPayload(requestedPath, origin, defaultImage);
    }

    const canonicalProfilePath = `/@${encodeURIComponent(target.username)}`;
    const canonicalUrl = `${origin}${canonicalProfilePath}`;

    if (target.isPrivate) {
      return {
        statusCode: 200,
        title: `${target.name} (@${target.username}) – Private Profile | BellBird`,
        description: `This BellBird account is private. Sign in and request to follow @${target.username} to view posts.`,
        canonicalUrl,
        ogType: 'profile',
        imageUrl: defaultImage,
        imageAlt: `Private profile on ${SITE_NAME}`,
        noIndex: true,
        jsonLd: buildHomeJsonLd(origin),
        ssrBodyHtml: renderSsrShell({
          h1: `${target.name} (@${target.username})`,
          kicker: 'Private BellBird Account',
          lead: 'This profile is private. Only approved followers can see posts from this account.',
          bodyHtml: `<p><a href="/auth" style="color:#1769FF;font-weight:600;">Sign in to request to follow</a></p>`,
        }),
      };
    }

    // Fetch up to 6 recent public posts for both quality eligibility and substantive SSR HTML
    const { posts: recentPosts } = await getFeedPosts({
      viewerId: null,
      authorId: Number(target.id),
      limit: 6,
    });
    const publicPosts = recentPosts.filter((p) => p.visibility === 'public');

    const isQualityEligible =
      (target.bio && target.bio.trim().length >= 10) ||
      publicPosts.length >= 1 ||
      Boolean(target.isVerified);

    const title = truncateText(`${target.name} (@${target.username}) – BellBird`, 60);
    const description = truncateText(
      target.bio
        ? `${target.name} (@${target.username}) on BellBird: ${target.bio}`
        : `Follow ${target.name} (@${target.username}) on BellBird for public posts and conversations.`,
      155
    );
    const imageUrl =
      target.avatar && /^https?:\/\//i.test(target.avatar) ? target.avatar : defaultImage;
    const breadcrumbs: BreadcrumbItem[] = [
      { name: 'Home', path: '/' },
      { name: `@${target.username}`, path: canonicalProfilePath },
    ];

    const postsHtml =
      publicPosts.length > 0
        ? `<section style="margin-top:24px;">
            <h2 style="font-size:18px;font-weight:700;margin:0 0 12px;">Recent public posts</h2>
            ${publicPosts
              .map(
                (p) => `<article style="padding:14px 0;border-bottom:1px solid #e2e8f0;">
                  <p style="margin:0 0 6px;color:#0f172a;">${escapeHtml(p.content)}</p>
                  <a href="/post/${p.id}" style="font-size:13px;color:#1769FF;text-decoration:none;">View thread</a>
                </article>`
              )
              .join('')}
          </section>`
        : '<p style="color:#64748b;">No public posts shared yet.</p>';

    return {
      statusCode: 200,
      title,
      description,
      canonicalUrl,
      ogType: 'profile',
      imageUrl,
      imageAlt: `${target.name} (@${target.username}) profile on ${SITE_NAME}`,
      noIndex: !isQualityEligible,
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'ProfilePage',
            url: canonicalUrl,
            mainEntity: {
              '@type': 'Person',
              name: target.name,
              alternateName: `@${target.username}`,
              ...(target.bio ? { description: target.bio } : {}),
              url: canonicalUrl,
              image: imageUrl,
              interactionStatistic: {
                '@type': 'InteractionCounter',
                interactionType: 'https://schema.org/FollowAction',
                userInteractionCount: target.followers,
              },
            },
          },
          buildBreadcrumbJsonLd(origin, breadcrumbs),
        ],
      },
      ssrBodyHtml: renderSsrShell({
        h1: `${target.name} (@${target.username})`,
        kicker: 'BellBird Public Profile',
        lead: target.bio || `Public member profile on ${SITE_FULL_NAME}.`,
        breadcrumbs,
        bodyHtml: `<p style="font-size:14px;color:#475569;margin:0 0 16px;">${target.followers} followers · ${target.following} following</p>${postsHtml}`,
      }),
    };
  } catch {
    return buildNotFoundPayload(requestedPath, origin, defaultImage);
  }
}

export async function resolveRouteSeo(rawUrl: string, origin: string): Promise<ServerSeoPayload> {
  const [rawPath] = rawUrl.split('?');
  const pathname = (rawPath || '/').replace(/\/+$/, '') || '/';
  const payload = await resolveRouteSeoBase(rawUrl, origin);
  if (payload.statusCode !== 200) {
    return payload;
  }
  const overrides = await loadSeoOverridesMap();
  const ov = overrides.get(pathname);
  if (!ov) {
    return payload;
  }
  return {
    ...payload,
    title: ov.titleTag || payload.title,
    description: ov.metaDescription || payload.description,
    noIndex: !ov.indexable,
  };
}

async function resolveRouteSeoBase(rawUrl: string, origin: string): Promise<ServerSeoPayload> {
  const [rawPath, rawQuery = ''] = rawUrl.split('?');
  const pathname = (rawPath || '/').replace(/\/+$/, '') || '/';
  const searchParams = new URLSearchParams(rawQuery);
  const defaultImage = `${origin}/og-card.jpg`;
  const canonicalUrl = `${origin}${pathname}`;

  // 1. Operational / private routes — return 200 for app shell, strictly noindex
  const isNoIndexRoute =
    pathname === '/profile' ||
    NOINDEX_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));

  if (isNoIndexRoute) {
    const catalogRecord = findPageSeoRecord(pathname);
    return {
      statusCode: 200,
      title: catalogRecord?.titleTag || HOME_SEO.title,
      description: catalogRecord?.metaDescription || HOME_SEO.description,
      canonicalUrl,
      ogType: 'website',
      imageUrl: defaultImage,
      imageAlt: HOME_SEO.ogImageAlt,
      noIndex: true,
      jsonLd: buildHomeJsonLd(origin),
      ssrBodyHtml: '',
    };
  }

  // 2. Homepage (/)
  if (pathname === '/') {
    let previewHtml = '';
    try {
      const { posts: publicPosts } = await getFeedPosts({ viewerId: null, limit: 5 });
      if (publicPosts.length > 0) {
        previewHtml = `<section style="margin-top:28px;">
          <h2 style="font-size:20px;font-weight:700;margin:0 0 12px;">Latest public conversations on BellBird</h2>
          ${publicPosts
            .map(
              (p) => `<article style="padding:14px 0;border-bottom:1px solid #e2e8f0;">
                <p style="margin:0 0 4px;font-size:14px;font-weight:600;">
                  <a href="/@${escapeHtml(p.author.username)}" style="color:#0f172a;text-decoration:none;">${escapeHtml(p.author.name)} (@${escapeHtml(p.author.username)})</a>
                </p>
                <p style="margin:0 0 6px;color:#334155;">${escapeHtml(p.content)}</p>
                <a href="/post/${p.id}" style="font-size:13px;color:#1769FF;text-decoration:none;">Open discussion</a>
              </article>`
            )
            .join('')}
        </section>`;
      }
    } catch {
      previewHtml = '';
    }

    const topicLinksHtml = `<section style="margin-top:28px;">
      <h2 style="font-size:20px;font-weight:700;margin:0 0 12px;">Explore curated topics</h2>
      <p style="margin:0;display:flex;flex-wrap:wrap;gap:12px;">
        ${CURATED_TOPICS.map(
          (t) => `<a href="/topics/${t.slug}" style="color:#1769FF;text-decoration:none;font-weight:600;">#${escapeHtml(t.tag)}</a>`
        ).join('')}
      </p>
    </section>`;

    const faqHtml = `<section style="margin-top:32px;padding-top:20px;border-top:1px solid #e2e8f0;">
      <h2 style="font-size:20px;font-weight:700;margin:0 0 14px;">Frequently asked questions about BellBird</h2>
      ${HOME_FAQ.map(
        (item) => `<div style="padding:12px 0;border-bottom:1px solid #e2e8f0;">
          <h3 style="font-size:16px;font-weight:700;margin:0 0 6px;color:#0f172a;">${escapeHtml(item.question)}</h3>
          <p style="margin:0;color:#334155;font-size:14px;">${escapeHtml(item.answer)}</p>
        </div>`
      ).join('')}
    </section>`;

    return {
      statusCode: 200,
      title: HOME_SEO.title,
      description: HOME_SEO.description,
      canonicalUrl: `${origin}/`,
      ogType: 'website',
      imageUrl: defaultImage,
      imageAlt: HOME_SEO.ogImageAlt,
      noIndex: false,
      jsonLd: buildHomeJsonLd(origin),
      ssrBodyHtml: renderSsrShell({
        h1: HOME_SEO.h1,
        kicker: SITE_FULL_NAME,
        lead: HOME_SEO.description,
        bodyHtml: `<section style="margin-bottom:24px;">
          <h2 style="font-size:20px;font-weight:700;margin:0 0 10px;">Why people join BellBird</h2>
          <ul style="padding-left:20px;margin:0;color:#334155;">
            <li style="margin-bottom:6px;"><a href="/features/posts-and-conversations" style="color:#1769FF;text-decoration:none;font-weight:600;">Posts &amp; Conversations</a> — Share updates, photos with alt text, videos, quote posts, and threaded replies.</li>
            <li style="margin-bottom:6px;"><a href="/features/discovery" style="color:#1769FF;text-decoration:none;font-weight:600;">Discovery &amp; Curated Topics</a> — Switch between chronological Following and ranked For You feeds.</li>
            <li style="margin-bottom:6px;"><a href="/features/profiles-and-following" style="color:#1769FF;text-decoration:none;font-weight:600;">Profiles &amp; Following</a> — Claim a readable @handle, organize custom lists, or lock your account privately.</li>
            <li style="margin-bottom:6px;"><a href="/safety" style="color:#1769FF;text-decoration:none;font-weight:600;">Safety &amp; Privacy</a> — Block, mute accounts or words, report abuse, and export your data anytime.</li>
          </ul>
        </section>${topicLinksHtml}${previewHtml}${faqHtml}`,
      }),
    };
  }

  // 3. Core Static SEO Pages (/features, /features/*, /safety, /privacy, /about, /download)
  const staticPage = findStaticSeoPage(pathname);
  if (staticPage) {
    return buildStaticPagePayload(staticPage, origin, defaultImage);
  }

  // 4. Help Center Hub (/help) & Articles (/help/:slug)
  if (pathname === '/help') {
    const breadcrumbs: BreadcrumbItem[] = [
      { name: 'Home', path: '/' },
      { name: 'Help Center', path: '/help' },
    ];
    const listHtml = `<ul style="padding-left:20px;margin:0;">
      ${HELP_ARTICLES.map(
        (a) =>
          `<li style="margin-bottom:12px;"><a href="${a.path}" style="color:#1769FF;font-weight:700;text-decoration:none;">${escapeHtml(a.h1)}</a><p style="margin:4px 0 0;color:#475569;font-size:14px;">${escapeHtml(a.shortAnswer)}</p></li>`
      ).join('')}
    </ul>`;

    const helpRecord = findPageSeoRecord('/help');
    return {
      statusCode: 200,
      title: helpRecord?.titleTag || 'BellBird Help Center | Guides, Privacy & Troubleshooting',
      description:
        helpRecord?.metaDescription ||
        'Browse the BellBird help center for step-by-step guides on creating an account, publishing posts, managing privacy, safety controls, and troubleshooting.',
      canonicalUrl,
      ogType: 'website',
      imageUrl: defaultImage,
      imageAlt: 'BellBird Help Center guides and documentation',
      noIndex: false,
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'CollectionPage',
            name: 'BellBird Help Center',
            description: 'Original guides and troubleshooting resources for BellBird Social Media.',
            url: canonicalUrl,
          },
          buildBreadcrumbJsonLd(origin, breadcrumbs),
        ],
      },
      ssrBodyHtml: renderSsrShell({
        h1: 'BellBird Help Center',
        kicker: 'Guides & Support',
        lead: 'Practical step-by-step guides for getting started, managing account privacy, publishing accessible posts, and staying safe on BellBird.',
        breadcrumbs,
        bodyHtml: listHtml,
      }),
    };
  }

  const helpMatch = pathname.match(/^\/help\/([^/]+)$/);
  if (helpMatch) {
    const article = findHelpArticle(decodeURIComponent(helpMatch[1]));
    if (article) {
      return buildHelpArticlePayload(article, origin, defaultImage);
    }
    return buildNotFoundPayload(pathname, origin, defaultImage);
  }

  // 5. Policies, Terms & Conditions, and Privacy Policy Pages (/policies, /terms, /privacy-policy)
  if (pathname === '/policies' || pathname === '/terms' || pathname === '/privacy-policy') {
    const isTerms = pathname === '/terms';
    const isPrivacyDoc = pathname === '/privacy-policy';
    const legalRecord = findPageSeoRecord(pathname);
    const pageTitle =
      legalRecord?.titleTag ||
      (isTerms
        ? 'BellBird Terms & Conditions | Global Country Regulations'
        : isPrivacyDoc
        ? 'BellBird Privacy Policy | Global Data Protection Laws'
        : 'BellBird Community Guidelines, Privacy & Legal Policies');
    const pageDesc =
      legalRecord?.metaDescription ||
      (isTerms
        ? 'Read BellBird terms and conditions aligned with country government regulations worldwide, including EU DSA, UK Online Safety Act, India IT Rules, and US laws.'
        : isPrivacyDoc
        ? 'Read BellBird privacy policy aligned with global government privacy laws including GDPR, India DPDP Act 2023, CCPA/CPRA, LGPD, APPI, PIPA, PDPA, and POPIA.'
        : 'Review BellBird community guidelines, privacy protections, content moderation standards, appeals, and global legal policies.');
    const pageH1 = isTerms
      ? 'BellBird Terms & Conditions'
      : isPrivacyDoc
      ? 'BellBird Privacy Policy'
      : 'Community Guidelines, Privacy Policy & Terms';
    const crumbName = isTerms ? 'Terms & Conditions' : isPrivacyDoc ? 'Privacy Policy' : 'Policies';
    const breadcrumbs: BreadcrumbItem[] =
      isTerms || isPrivacyDoc
        ? [
            { name: 'Home', path: '/' },
            { name: 'Policies', path: '/policies' },
            { name: crumbName, path: pathname },
          ]
        : [
            { name: 'Home', path: '/' },
            { name: crumbName, path: pathname },
          ];
    return {
      statusCode: 200,
      title: pageTitle,
      description: pageDesc,
      canonicalUrl,
      ogType: 'website',
      imageUrl: defaultImage,
      imageAlt: `${pageH1} — ${SITE_NAME}`,
      noIndex: false,
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'WebPage',
            name: pageTitle,
            url: canonicalUrl,
            isPartOf: { '@type': 'WebSite', name: SITE_NAME, url: `${origin}/` },
          },
          buildBreadcrumbJsonLd(origin, breadcrumbs),
        ],
      },
      ssrBodyHtml: renderSsrShell({
        h1: pageH1,
        kicker: 'BellBird Legal & Global Government Regulations',
        lead: pageDesc,
        breadcrumbs,
        bodyHtml: `<p style="color:#334155;">Select your country inside the document to inspect national government regulations. See also our <a href="/safety" style="color:#1769FF;">Community Safety</a> and <a href="/privacy" style="color:#1769FF;">Privacy Controls</a> pages.</p>`,
      }),
    };
  }

  // 6. Topic Hubs (/topics/:slug) with crawlable pagination
  const topicMatch = pathname.match(/^\/topics\/([^/]+)$/);
  if (topicMatch) {
    const pageNum = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
    const topicData = await getTopicPublicPosts(decodeURIComponent(topicMatch[1]), pageNum, 10);
    if (!topicData) {
      return buildNotFoundPayload(pathname, origin, defaultImage);
    }

    const topicCanonical =
      pageNum > 1
        ? `${origin}/topics/${topicData.slug}?page=${pageNum}`
        : `${origin}/topics/${topicData.slug}`;
    const breadcrumbs: BreadcrumbItem[] = [
      { name: 'Home', path: '/' },
      { name: 'Discovery', path: '/features/discovery' },
      { name: topicData.topic.name, path: `/topics/${topicData.slug}` },
    ];

    const postsHtml =
      topicData.posts.length > 0
        ? topicData.posts
            .map(
              (p) => `<article style="padding:14px 0;border-bottom:1px solid #e2e8f0;">
                <p style="margin:0 0 4px;font-size:14px;font-weight:600;">
                  <a href="/@${escapeHtml(p.author.username)}" style="color:#0f172a;text-decoration:none;">${escapeHtml(p.author.name)} (@${escapeHtml(p.author.username)})</a>
                </p>
                <p style="margin:0 0 6px;color:#334155;">${escapeHtml(p.content)}</p>
                <a href="/post/${p.id}" style="font-size:13px;color:#1769FF;text-decoration:none;">Read thread</a>
              </article>`
            )
            .join('')
        : `<p style="color:#475569;">Be the first to share a public post tagged #${escapeHtml(topicData.topic.tag)} on BellBird.</p>`;

    const paginationLinks: string[] = [];
    if (topicData.page > 1) {
      const prevHref =
        topicData.page === 2
          ? `/topics/${topicData.slug}`
          : `/topics/${topicData.slug}?page=${topicData.page - 1}`;
      paginationLinks.push(`<a href="${prevHref}" style="color:#1769FF;font-weight:600;">Previous page</a>`);
    }
    if (topicData.page < topicData.totalPages) {
      paginationLinks.push(
        `<a href="/topics/${topicData.slug}?page=${topicData.page + 1}" style="color:#1769FF;font-weight:600;">Next page</a>`
      );
    }

    const relatedHtml = topicData.topic.relatedSlugs
      .map((s) => `<a href="/topics/${s}" style="color:#1769FF;text-decoration:none;margin-right:12px;">#${escapeHtml(s)}</a>`)
      .join('');

    return {
      statusCode: 200,
      title: pageNum > 1 ? `${topicData.topic.title} – Page ${pageNum}` : topicData.topic.title,
      description: topicData.topic.description,
      canonicalUrl: topicCanonical,
      ogType: 'website',
      imageUrl: defaultImage,
      imageAlt: `${topicData.topic.name} discussions on ${SITE_NAME}`,
      noIndex: !topicData.isIndexable,
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'CollectionPage',
            name: topicData.topic.name,
            description: topicData.topic.description,
            url: topicCanonical,
            isPartOf: { '@type': 'WebSite', name: SITE_NAME, url: `${origin}/` },
          },
          buildBreadcrumbJsonLd(origin, breadcrumbs),
        ],
      },
      ssrBodyHtml: renderSsrShell({
        h1: `${topicData.topic.name} on BellBird`,
        kicker: `Topic Hub · #${topicData.topic.tag}`,
        lead: topicData.topic.summary,
        breadcrumbs,
        bodyHtml: `${postsHtml}${paginationLinks.length > 0 ? `<nav aria-label="Pagination" style="margin-top:20px;display:flex;gap:16px;">${paginationLinks.join('')}</nav>` : ''}<section style="margin-top:24px;"><h2 style="font-size:16px;font-weight:700;margin:0 0 8px;">Related topics</h2><p style="margin:0;">${relatedHtml}</p></section>`,
      }),
    };
  }

  // 7. Dynamic Post SEO (/post/:id) — selective indexing with quality & privacy gates
  const postMatch = pathname.match(/^\/post\/(\d+)$/);
  if (postMatch) {
    const postId = Number(postMatch[1]);
    try {
      const post = await getPostById(postId, null);
      if (
        !post ||
        post.visibility !== 'public' ||
        post.author.isPrivate ||
        post.author.isBanned ||
        post.author.isSuspended
      ) {
        return buildNotFoundPayload(pathname, origin, defaultImage);
      }

      const isSubstantive = post.content.trim().length >= 20 || (post.media?.length ?? 0) > 0;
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
      const authorProfilePath = `/@${encodeURIComponent(post.author.username)}`;
      const breadcrumbs: BreadcrumbItem[] = [
        { name: 'Home', path: '/' },
        { name: `@${post.author.username}`, path: authorProfilePath },
        { name: `Post #${post.id}`, path: `/post/${post.id}` },
      ];

      return {
        statusCode: 200,
        title,
        description,
        canonicalUrl: `${origin}/post/${post.id}`,
        ogType: 'article',
        imageUrl,
        imageAlt: firstHttpMedia?.altText || `Post by ${post.author.name} on ${SITE_NAME}`,
        noIndex: !isSubstantive,
        jsonLd: {
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'SocialMediaPosting',
              headline: truncateText(post.content, 110),
              articleBody: post.content,
              datePublished: post.createdAt,
              ...(post.editedAt ? { dateModified: post.editedAt } : {}),
              url: `${origin}/post/${post.id}`,
              image: imageUrl,
              author: {
                '@type': 'Person',
                name: post.author.name,
                alternateName: `@${post.author.username}`,
                url: `${origin}${authorProfilePath}`,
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
            buildBreadcrumbJsonLd(origin, breadcrumbs),
          ],
        },
        ssrBodyHtml: renderSsrShell({
          h1: `${post.author.name} (@${post.author.username}) on BellBird`,
          kicker: 'Public Thread',
          lead: post.content,
          breadcrumbs,
          bodyHtml: `<p style="font-size:14px;color:#475569;">Posted by <a href="${authorProfilePath}" style="color:#1769FF;font-weight:600;text-decoration:none;">${escapeHtml(post.author.name)} (@${escapeHtml(post.author.username)})</a> · ${post.likes} likes · ${post.comments} replies · ${post.reposts} reposts</p>`,
        }),
      };
    } catch {
      return buildNotFoundPayload(pathname, origin, defaultImage);
    }
  }

  // 8. Canonical Handle Profile (/@:handle) and Legacy Profile (/profile/:id)
  const handleMatch = pathname.match(/^\/@([^/]+)$/);
  if (handleMatch) {
    return resolveProfileSeo(decodeURIComponent(handleMatch[1]), origin, defaultImage, pathname);
  }

  const profileMatch = pathname.match(/^\/profile\/([^/]+)$/);
  if (profileMatch && profileMatch[1] !== 'me') {
    return resolveProfileSeo(decodeURIComponent(profileMatch[1]), origin, defaultImage, pathname);
  }

  // 9. Unknown route — true HTTP 404 (avoid soft 404s)
  return buildNotFoundPayload(pathname, origin, defaultImage);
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

  // Sync hreflang tags for indexable pages (or remove on noIndex routes)
  out = out.replace(/\s*<link\s+rel="alternate"\s+hreflang="(?:en|x-default)"[\s\S]*?\/>/gi, '');
  const extraHeadTags: string[] = [];
  if (!seo.noIndex) {
    extraHeadTags.push(
      `    <link rel="alternate" hreflang="en" href="${escapeHtml(seo.canonicalUrl)}" />`,
      `    <link rel="alternate" hreflang="x-default" href="${escapeHtml(seo.canonicalUrl)}" />`
    );
  }

  // Optional search engine verification meta tags (Google Search Console & Bing Webmaster Tools)
  const googleVerify = process.env.GOOGLE_SITE_VERIFICATION?.trim();
  if (googleVerify) {
    extraHeadTags.push(
      `    <meta name="google-site-verification" content="${escapeHtml(googleVerify)}" />`
    );
  }
  const bingVerify = process.env.BING_SITE_VERIFICATION?.trim();
  if (bingVerify) {
    extraHeadTags.push(`    <meta name="msvalidate.01" content="${escapeHtml(bingVerify)}" />`);
  }

  if (extraHeadTags.length > 0) {
    out = out.replace(/<\/head>/i, `${extraHeadTags.join('\n')}\n  </head>`);
  }

  if (seo.ssrBodyHtml) {
    out = out.replace(/<div\s+id="root">\s*<\/div>/i, `<div id="root">${seo.ssrBodyHtml}</div>`);
  }

  return out;
}
