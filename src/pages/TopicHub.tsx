import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Heart, MessageCircle, Repeat2 } from 'lucide-react';
import { Breadcrumbs, PublicPageLayout } from '../components/PublicChrome';
import { useSeo } from '../hooks/useSeo';
import { trackSeoEvent } from '../lib/seoAnalytics';
import { CURATED_TOPICS, SITE_NAME, findCuratedTopic } from '../seo/seoCatalog';
import NotFound from './NotFound';

interface TopicPost {
  id: number;
  content: string;
  createdAt: string;
  likes: number;
  comments: number;
  reposts: number;
  author: {
    id: number;
    name: string;
    username: string;
    avatar: string;
    isVerified: boolean;
  };
  media?: Array<{ url: string; type: string; altText?: string | null }>;
}

interface TopicPayload {
  slug: string;
  isCurated: boolean;
  isIndexable: boolean;
  topic: {
    slug: string;
    tag: string;
    name: string;
    title: string;
    description: string;
    summary: string;
    relatedSlugs: string[];
  };
  posts: TopicPost[];
  page: number;
  limit: number;
  totalPosts: number;
  totalPages: number;
}

export default function TopicHub() {
  const { slug = '' } = useParams<{ slug: string }>();
  const [searchParams] = useSearchParams();
  const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);

  const curatedFallback = findCuratedTopic(slug);
  const [data, setData] = useState<TopicPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setNotFound(false);

    fetch(`/api/topics/${encodeURIComponent(slug)}?page=${page}&limit=10`)
      .then(async (res) => {
        if (res.status === 404) {
          if (!cancelled) setNotFound(true);
          return null;
        }
        if (!res.ok) return null;
        return (await res.json()) as TopicPayload;
      })
      .then((payload) => {
        if (!cancelled && payload) {
          setData(payload);
          trackSeoEvent('organic_landing_view', { source: `topic_${payload.slug}` });
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [slug, page]);

  const activeTopic = data?.topic || curatedFallback;
  const canonicalPath =
    page > 1 ? `/topics/${activeTopic?.slug || slug}?page=${page}` : `/topics/${activeTopic?.slug || slug}`;

  const jsonLd = useMemo(() => {
    if (!activeTopic || typeof window === 'undefined') return null;
    const origin = window.location.origin;
    return {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'CollectionPage',
          name: activeTopic.name,
          description: activeTopic.description,
          url: `${origin}${canonicalPath}`,
          isPartOf: { '@type': 'WebSite', name: SITE_NAME, url: `${origin}/` },
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
            { '@type': 'ListItem', position: 2, name: 'Discovery', item: `${origin}/features/discovery` },
            { '@type': 'ListItem', position: 3, name: activeTopic.name },
          ],
        },
      ],
    };
  }, [activeTopic, canonicalPath]);

  useSeo({
    enabled: !notFound && Boolean(activeTopic),
    title: activeTopic
      ? page > 1
        ? `${activeTopic.title} – Page ${page}`
        : activeTopic.title
      : 'Topics – BellBird',
    description: activeTopic?.description || '',
    canonicalPath,
    ogType: 'website',
    noIndex: data ? !data.isIndexable : false,
    jsonLd,
  });

  if (notFound) {
    return <NotFound />;
  }

  const posts = data?.posts || [];
  const totalPosts = data?.totalPosts ?? 0;
  const totalPages = data?.totalPages ?? 1;
  const relatedSlugs = activeTopic?.relatedSlugs || CURATED_TOPICS.slice(0, 4).map((t) => t.slug);

  return (
    <PublicPageLayout>
      <Breadcrumbs
        items={[
          { name: 'Home', path: '/' },
          { name: 'Discovery', path: '/features/discovery' },
          { name: activeTopic?.name || `#${slug}`, path: `/topics/${activeTopic?.slug || slug}` },
        ]}
      />

      <header className="pb-8 border-b border-slate-200 dark:border-slate-800">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#1769FF] mb-2">
          Topic Hub · #{activeTopic?.tag || slug}
        </p>
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#0A192F] dark:text-white leading-[1.1] text-balance mb-4">
          {activeTopic?.name || `#${slug}`} on BellBird
        </h1>
        <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
          {activeTopic?.summary}
        </p>
        <p className="mt-4 text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
          {loading ? 'Loading public posts…' : `${totalPosts} public ${totalPosts === 1 ? 'post' : 'posts'} · Page ${page} of ${totalPages}`}
        </p>
      </header>

      <section aria-label="Public topic posts" className="divide-y divide-slate-200/80 dark:divide-slate-800/80">
        {loading && posts.length === 0 ? (
          <div className="py-12 space-y-4">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-24 rounded-lg bg-slate-100 dark:bg-slate-900 animate-pulse" />
            ))}
          </div>
        ) : posts.length === 0 ? (
          <div className="py-12">
            <h2 className="text-base font-bold text-[#0A192F] dark:text-white mb-2">
              Start the #{activeTopic?.tag || slug} conversation
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mb-5 max-w-xl">
              No public posts have been tagged #{activeTopic?.tag || slug} yet. Sign in to BellBird to publish the first update in this topic hub.
            </p>
            <Link
              to="/auth"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#1769FF] hover:bg-blue-600 text-white text-xs font-semibold transition-colors"
            >
              Sign in to post
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
        ) : (
          posts.map((post) => (
            <article key={post.id} className="py-6">
              <div className="flex items-center justify-between gap-2 mb-2">
                <Link
                  to={`/@${encodeURIComponent(post.author.username)}`}
                  className="text-sm font-bold text-[#0A192F] dark:text-white hover:text-[#1769FF] transition-colors"
                >
                  {post.author.name}{' '}
                  <span className="font-normal text-slate-500 dark:text-slate-400">
                    @{post.author.username}
                  </span>
                </Link>
                <time
                  dateTime={post.createdAt}
                  className="text-xs text-slate-500 dark:text-slate-400 tabular-nums"
                >
                  {new Date(post.createdAt).toLocaleDateString()}
                </time>
              </div>

              <p className="text-sm sm:text-base text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-wrap mb-3">
                {post.content}
              </p>

              {post.media && post.media.length > 0 && post.media[0].type !== 'video' && (
                <img
                  src={post.media[0].url}
                  alt={post.media[0].altText || `Media shared by @${post.author.username}`}
                  loading="lazy"
                  className="mb-3 rounded-xl max-h-80 w-auto object-cover border border-slate-200 dark:border-slate-800"
                />
              )}

              <div className="flex items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                <div className="flex items-center gap-5">
                  <span className="inline-flex items-center gap-1.5">
                    <Heart size={14} aria-hidden="true" /> {post.likes}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <MessageCircle size={14} aria-hidden="true" /> {post.comments}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Repeat2 size={14} aria-hidden="true" /> {post.reposts}
                  </span>
                </div>
                <Link
                  to={`/post/${post.id}`}
                  className="font-semibold text-[#1769FF] hover:underline"
                >
                  Read thread
                </Link>
              </div>
            </article>
          ))
        )}
      </section>

      {/* Crawlable cursor/page links — never rely on infinite scroll alone */}
      {totalPages > 1 && (
        <nav
          aria-label="Topic pagination"
          className="pt-8 flex items-center justify-between border-t border-slate-200 dark:border-slate-800 text-sm font-semibold"
        >
          {page > 1 ? (
            <Link
              to={page === 2 ? `/topics/${slug}` : `/topics/${slug}?page=${page - 1}`}
              className="inline-flex items-center gap-1.5 text-[#1769FF] hover:underline"
            >
              <ArrowLeft size={15} aria-hidden="true" />
              Previous page
            </Link>
          ) : (
            <span className="text-slate-400 dark:text-slate-600">Previous page</span>
          )}

          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
            Page {page} of {totalPages}
          </span>

          {page < totalPages ? (
            <Link
              to={`/topics/${slug}?page=${page + 1}`}
              className="inline-flex items-center gap-1.5 text-[#1769FF] hover:underline"
            >
              Next page
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          ) : (
            <span className="text-slate-400 dark:text-slate-600">Next page</span>
          )}
        </nav>
      )}

      <section
        aria-label="Related topic hubs"
        className="mt-12 pt-8 border-t border-slate-200 dark:border-slate-800"
      >
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-4">
          Explore related topics
        </h2>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-semibold">
          {relatedSlugs.map((relSlug) => {
            const found = findCuratedTopic(relSlug);
            return (
              <Link
                key={relSlug}
                to={`/topics/${relSlug}`}
                className="text-[#1769FF] hover:underline"
              >
                {found ? `${found.name} (#${found.tag})` : `#${relSlug}`}
              </Link>
            );
          })}
        </div>
      </section>
    </PublicPageLayout>
  );
}
