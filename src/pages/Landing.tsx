import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Heart, MessageCircle, Repeat2 } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { apiFetch } from '../lib/api';
import { safeAvatarSrc } from '../utils/avatarFallback';
import VerifiedBadge from '../components/VerifiedBadge';
import type { Post } from '../components/PostCard';
import { PublicFooter, PublicTopBar } from '../components/PublicChrome';
import { useSeo } from '../hooks/useSeo';
import { trackSeoEvent } from '../lib/seoAnalytics';
import { CURATED_TOPICS, HOME_FAQ, HOME_SEO } from '../seo/seoCatalog';

interface TrendItem {
  id: string;
  tag: string;
  name: string;
  chirpsCount: number;
}

const CAPABILITIES = [
  {
    index: '01.',
    title: 'Publishing with audience and alt-text controls',
    body: 'Share posts up to 500 characters with up to four photos, descriptive alt text, short video, quote posts, and threaded replies — choosing between public, followers-only, or mentioned-only audiences.',
    href: '/features/posts-and-conversations',
    linkLabel: 'Posts & Conversations',
  },
  {
    index: '02.',
    title: 'Chronological Following and transparent For You feeds',
    body: 'Switch cleanly between a chronological Following feed and a ranked For You timeline. Mute keywords with custom expirations, mark posts as not interested, or reset recommendations at any time.',
    href: '/features/discovery',
    linkLabel: 'Discovery & Topics',
  },
  {
    index: '03.',
    title: 'Private messaging and protected social graph',
    body: 'Connect through direct conversations and community rooms with delivery/read receipts and typing indicators. Lock your profile with approve/decline follow requests, blocking, and silent muting.',
    href: '/features/profiles-and-following',
    linkLabel: 'Profiles & Following',
  },
  {
    index: '04.',
    title: 'Account ownership, sessions, and accessibility',
    body: 'Inspect and revoke active login sessions, export your complete account archive in JSON, tune reduced-motion and contrast preferences, and rely on audited moderation workflows.',
    href: '/privacy',
    linkLabel: 'Privacy & Data Controls',
  },
];

export default function Landing() {
  const [publicPosts, setPublicPosts] = useState<Post[]>([]);
  const [trends, setTrends] = useState<TrendItem[]>([]);
  const [loading, setLoading] = useState(true);

  useSeo({
    title: HOME_SEO.title,
    description: HOME_SEO.description,
    canonicalPath: '/',
    ogType: 'website',
    imageAlt: HOME_SEO.ogImageAlt,
  });

  useEffect(() => {
    trackSeoEvent('organic_landing_view', { source: 'landing' });
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([apiFetch('/api/posts?limit=4&feed=for-you'), apiFetch('/api/trending')])
      .then(async ([pRes, tRes]) => {
        if (!cancelled && pRes.ok) {
          const data = await pRes.json();
          setPublicPosts(Array.isArray(data) ? data.slice(0, 4) : []);
        }
        if (!cancelled && tRes.ok) {
          const tData = await tRes.json();
          setTrends(Array.isArray(tData) ? tData.slice(0, 5) : []);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const topicLinks =
    trends.length > 0
      ? trends.map((t) => ({
          key: t.id,
          slug: t.tag.replace(/^#/, '').toLowerCase(),
          label: t.name.startsWith('#') ? t.name : `#${t.name}`,
          count: t.chirpsCount,
        }))
      : CURATED_TOPICS.slice(0, 5).map((t) => ({
          key: t.slug,
          slug: t.slug,
          label: `#${t.tag}`,
          count: null as number | null,
        }));

  return (
    <div className="min-h-screen bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      <PublicTopBar />

      {/* Hero + Live Public Feed Preview */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 pt-12 pb-16 lg:pt-18 lg:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-6 space-y-6">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#1769FF]">
              BellBird Social Media · Web, Android &amp; iOS
            </p>
            <h1
              className="font-extrabold tracking-tight text-[#0A192F] dark:text-white leading-[1.08] max-w-xl"
              style={{ fontSize: 'clamp(2.25rem, 4vw, 3.4rem)', textWrap: 'balance' }}
            >
              {HOME_SEO.h1}
            </h1>
            <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-lg">
              Share posts, photos with alt text, and short videos, follow people and curated topics, and participate in clear conversations backed by built-in safety and privacy controls.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link
                to="/auth"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#1769FF] hover:bg-blue-600 text-white text-sm font-bold transition-colors whitespace-nowrap shrink-0"
              >
                <span>Create an account</span>
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <Link
                to="/download"
                className="text-sm font-semibold text-slate-700 dark:text-slate-300 hover:text-[#1769FF] transition-colors whitespace-nowrap shrink-0"
              >
                Download app
              </Link>
            </div>

            <div className="pt-6 border-t border-slate-200 dark:border-slate-800 space-y-2">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Explore active topic hubs
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm">
                {topicLinks.map((t, idx) => (
                  <React.Fragment key={t.key}>
                    <Link
                      to={`/topics/${encodeURIComponent(t.slug)}`}
                      className="font-semibold text-[#0A192F] dark:text-slate-200 hover:text-[#1769FF] transition-colors"
                    >
                      {t.label}
                      {t.count !== null && (
                        <span className="ml-1 text-xs font-mono font-normal text-slate-400 tabular-nums">
                          {t.count}
                        </span>
                      )}
                    </Link>
                    {idx < topicLinks.length - 1 && (
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                        ·
                      </span>
                    )}
                  </React.Fragment>
                ))}
              </div>
            </div>
          </div>

          {/* Live Public Feed Preview */}
          <div id="conversations" className="lg:col-span-6">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#0A192F] dark:text-white">
                  Live public conversations
                </h2>
                <Link
                  to="/features/discovery"
                  className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-[#1769FF] transition-colors"
                >
                  How discovery works
                </Link>
              </div>

              {loading ? (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 animate-pulse">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="p-4 flex gap-3">
                      <div className="w-9 h-9 rounded-full bg-slate-200 dark:bg-slate-800 shrink-0" />
                      <div className="flex-1 space-y-2">
                        <div className="h-3.5 w-36 bg-slate-200 dark:bg-slate-800 rounded" />
                        <div className="h-3.5 w-full bg-slate-100 dark:bg-slate-800/70 rounded" />
                        <div className="h-3.5 w-2/3 bg-slate-100 dark:bg-slate-800/70 rounded" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : publicPosts.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                  No public posts yet. Sign in to publish the first conversation on BellBird.
                </div>
              ) : (
                <div className="divide-y divide-slate-200/80 dark:divide-slate-800">
                  {publicPosts.map((post) => {
                    const authorUrl = `/@${encodeURIComponent(post.author.username)}`;
                    return (
                      <article
                        key={post.id}
                        className="p-4 sm:p-5 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <div className="flex items-start gap-3">
                          <Link to={authorUrl} className="shrink-0">
                            <img
                              src={safeAvatarSrc(post.author.avatar, post.author.name)}
                              alt={post.author.name}
                              loading="lazy"
                              className="w-9 h-9 rounded-full object-cover bg-slate-200 dark:bg-slate-800"
                            />
                          </Link>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5 text-xs mb-1">
                              <Link
                                to={authorUrl}
                                className="font-bold text-[#0A192F] dark:text-white hover:underline truncate"
                              >
                                {post.author.name}
                              </Link>
                              <VerifiedBadge
                                isVerified={post.author.isVerified}
                                badgeType={post.author.badgeType}
                                size={13}
                              />
                              <span className="text-slate-500 dark:text-slate-400 truncate">
                                @{post.author.username}
                              </span>
                              <span className="text-slate-400">·</span>
                              <Link
                                to={`/post/${post.id}`}
                                className="text-slate-400 hover:underline shrink-0 tabular-nums"
                              >
                                {formatDistanceToNow(new Date(post.createdAt), { addSuffix: false })}
                              </Link>
                            </div>
                            <Link to={`/post/${post.id}`} className="block">
                              <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed line-clamp-3 break-words">
                                {post.content}
                              </p>
                            </Link>
                            <div className="flex items-center gap-5 mt-2.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                              <span className="inline-flex items-center gap-1">
                                <MessageCircle size={13} aria-hidden="true" />
                                {post.comments}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Repeat2 size={13} aria-hidden="true" />
                                {post.reposts ?? 0}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Heart size={13} aria-hidden="true" />
                                {post.likes}
                              </span>
                            </div>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Core Capabilities */}
      <section
        id="capabilities"
        className="border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40"
      >
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-16 lg:py-20">
          <div className="max-w-2xl mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0A192F] dark:text-white mb-2">
              Designed around privacy, speed, and accountability
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400">
              Explore how BellBird handles public posting, topic discovery, profile privacy, and community safety.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-10">
            {CAPABILITIES.map((cap) => (
              <div key={cap.index} className="space-y-2 border-t border-slate-200 dark:border-slate-800 pt-5">
                <h3 className="text-base font-bold text-[#0A192F] dark:text-white">
                  <span className="font-mono text-[#1769FF] mr-2 tabular-nums">{cap.index}</span>
                  {cap.title}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{cap.body}</p>
                <Link
                  to={cap.href}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#1769FF] hover:underline pt-1"
                >
                  <span>{cap.linkLabel}</span>
                  <ArrowRight size={13} aria-hidden="true" />
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Frequently Asked Questions — matches server-rendered FAQPage JSON-LD 1:1 */}
      <section
        id="faq"
        aria-labelledby="faq-heading"
        className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
      >
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-16 lg:py-20">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div className="max-w-2xl">
              <h2
                id="faq-heading"
                className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0A192F] dark:text-white mb-2"
              >
                Frequently asked questions about BellBird
              </h2>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400">
                Clear answers about joining BellBird, downloading the app, and protecting your account.
              </p>
            </div>
            <Link
              to="/help"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1769FF] hover:underline whitespace-nowrap shrink-0"
            >
              <span>Visit Help Center</span>
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>

          <dl className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-b border-slate-200 dark:border-slate-800">
            {HOME_FAQ.map((item) => (
              <div
                key={item.question}
                className="py-6 grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-8"
              >
                <dt className="md:col-span-5 text-base font-bold text-[#0A192F] dark:text-white">
                  {item.question}
                </dt>
                <dd className="md:col-span-7 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {item.answer}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <PublicFooter />
    </div>
  );
}
