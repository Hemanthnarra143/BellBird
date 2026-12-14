import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bird, ArrowRight, Heart, MessageCircle, Repeat2 } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { apiFetch } from '../lib/api';
import { safeAvatarSrc } from '../utils/avatarFallback';
import VerifiedBadge from '../components/VerifiedBadge';
import type { Post } from '../components/PostCard';
import { useSeo } from '../hooks/useSeo';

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
  },
  {
    index: '02.',
    title: 'Chronological Following and transparent For You feeds',
    body: 'Switch cleanly between a chronological Following feed and a ranked For You timeline. Mute keywords with custom expirations, mark posts as not interested, or reset recommendations at any time.',
  },
  {
    index: '03.',
    title: 'Private messaging and protected social graph',
    body: 'Connect through direct conversations and community rooms with delivery/read receipts and typing indicators. Lock your profile with approve/decline follow requests, blocking, and silent muting.',
  },
  {
    index: '04.',
    title: 'Account ownership, sessions, and accessibility',
    body: 'Inspect and revoke active login sessions, export your complete account archive in JSON, tune reduced-motion and contrast preferences, and rely on audited moderation workflows.',
  },
];

export default function Landing() {
  const [publicPosts, setPublicPosts] = useState<Post[]>([]);
  const [trends, setTrends] = useState<TrendItem[]>([]);
  const [loading, setLoading] = useState(true);

  useSeo({
    title: 'BellBird – Real-Time Social Community & Conversations',
    description:
      'Join BellBird to share posts, photos, and stories, follow creators, and connect in real-time conversations with built-in privacy controls.',
    canonicalPath: '/',
    ogType: 'website',
  });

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

  return (
    <div className="min-h-screen bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          <Link
            to="/"
            className="flex items-center gap-2 text-lg font-bold tracking-tight text-[#0A192F] dark:text-white whitespace-nowrap shrink-0"
          >
            <Bird size={22} className="text-[#1769FF]" />
            <span>BellBird</span>
          </Link>

          <nav aria-label="Guest navigation" className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#conversations" className="hover:text-[#1769FF] transition-colors whitespace-nowrap shrink-0">
              Conversations
            </a>
            <a href="#capabilities" className="hover:text-[#1769FF] transition-colors whitespace-nowrap shrink-0">
              Capabilities
            </a>
            <Link to="/policies?section=guidelines" className="hover:text-[#1769FF] transition-colors whitespace-nowrap shrink-0">
              Guidelines
            </Link>
            <Link to="/policies?section=privacy" className="hover:text-[#1769FF] transition-colors whitespace-nowrap shrink-0">
              Privacy
            </Link>
          </nav>

          <div className="flex items-center shrink-0">
            <Link
              to="/auth"
              className="px-4 py-2 rounded-lg bg-[#1769FF] hover:bg-blue-600 text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              Sign in
            </Link>
          </div>
        </div>
      </header>

      {/* Hero + Live Public Feed Preview */}
      <section className="max-w-6xl mx-auto px-5 sm:px-8 pt-12 pb-16 lg:pt-20 lg:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-6 space-y-6">
            <p className="text-xs font-semibold text-[#1769FF] tracking-wide">
              Global social networking · Privacy and safety from day one
            </p>
            <h1
              className="font-bold tracking-tight text-[#0A192F] dark:text-white leading-[1.08] max-w-xl"
              style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)', textWrap: 'balance' }}
            >
              Real-time public conversation built for clarity and control.
            </h1>
            <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-lg">
              Publish text, multi-photo posts with alt text, and short video, follow people you trust, message privately, and manage your privacy, sessions, and personal data directly.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link
                to="/auth"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#1769FF] hover:bg-blue-600 text-white text-sm font-bold transition-colors whitespace-nowrap shrink-0"
              >
                <span>Create an account</span>
                <ArrowRight size={16} />
              </Link>
              <a
                href="#conversations"
                className="text-sm font-semibold text-slate-700 dark:text-slate-300 hover:text-[#1769FF] transition-colors whitespace-nowrap shrink-0"
              >
                Browse live posts
              </a>
            </div>

            {trends.length > 0 && (
              <div className="pt-6 border-t border-slate-200 dark:border-slate-800 space-y-2">
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Active topics right now</p>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm">
                  {trends.map((t, idx) => (
                    <React.Fragment key={t.id}>
                      <Link
                        to="/auth"
                        className="font-semibold text-[#0A192F] dark:text-slate-200 hover:text-[#1769FF] transition-colors"
                      >
                        {t.name}{' '}
                        <span className="text-xs font-mono font-normal text-slate-400 tabular-nums">
                          {t.chirpsCount}
                        </span>
                      </Link>
                      {idx < trends.length - 1 && (
                        <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                          ·
                        </span>
                      )}
                    </React.Fragment>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Live Public Feed Preview */}
          <div id="conversations" className="lg:col-span-6">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#0A192F] dark:text-white">Live public conversations</h2>
                <span className="text-xs text-slate-500 dark:text-slate-400">Read-only preview</span>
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
                  {publicPosts.map((post) => (
                    <article key={post.id} className="p-4 sm:p-5 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                      <div className="flex items-start gap-3">
                        <Link to={`/profile/${post.author.id}`} className="shrink-0">
                          <img
                            src={safeAvatarSrc(post.author.avatar, post.author.name)}
                            alt={post.author.name}
                            className="w-9 h-9 rounded-full object-cover bg-slate-200 dark:bg-slate-800"
                          />
                        </Link>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 text-xs mb-1">
                            <Link
                              to={`/profile/${post.author.id}`}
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
                              <MessageCircle size={13} />
                              {post.comments}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Repeat2 size={13} />
                              {post.reposts ?? 0}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Heart size={13} />
                              {post.likes}
                            </span>
                          </div>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Core Capabilities */}
      <section id="capabilities" className="border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-16 lg:py-20">
          <div className="max-w-2xl mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0A192F] dark:text-white mb-2">
              Designed around privacy, speed, and accountability
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400">
              Every timeline, message, and moderation action is backed by relational PostgreSQL integrity and explicit user controls.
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
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-8 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-2 font-semibold text-[#0A192F] dark:text-white">
            <Bird size={16} className="text-[#1769FF]" />
            <span>BellBird</span>
            <span className="font-normal text-slate-400">· © {new Date().getFullYear()}</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <Link to="/policies?section=guidelines" className="hover:text-[#1769FF] hover:underline">
              Community Guidelines
            </Link>
            <Link to="/policies?section=privacy" className="hover:text-[#1769FF] hover:underline">
              Privacy Policy
            </Link>
            <Link to="/policies?section=terms" className="hover:text-[#1769FF] hover:underline">
              Terms of Service
            </Link>
            <Link to="/auth" className="hover:text-[#1769FF] hover:underline font-semibold text-slate-700 dark:text-slate-300">
              Sign in
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
