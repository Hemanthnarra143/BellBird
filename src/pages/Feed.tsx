import React, { useEffect, useState, useCallback } from 'react';
import { useAuthStore } from '../store/useStore';
import { apiFetch } from '../lib/api';
import PostCard, { Post } from '../components/PostCard';
import StoriesBar from '../components/StoriesBar';
import TranslationHeaderWidget from '../components/TranslationHeaderWidget';
import { safeAvatarSrc } from '../utils/avatarFallback';
import { Bird, RotateCcw, Sun, Moon, Feather, Loader2, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import clsx from 'clsx';

const PAGE_SIZE = 15;

function PostSkeleton() {
  return (
    <div className="p-5 border-b border-slate-200/80 dark:border-slate-800/80 animate-pulse flex gap-3.5">
      <div className="w-11 h-11 rounded-full bg-slate-200 dark:bg-slate-800 shrink-0" />
      <div className="flex-1 space-y-2.5">
        <div className="flex gap-2">
          <div className="h-3.5 w-28 bg-slate-200 dark:bg-slate-800 rounded" />
          <div className="h-3.5 w-20 bg-slate-100 dark:bg-slate-900 rounded" />
        </div>
        <div className="h-3.5 w-full bg-slate-200 dark:bg-slate-800 rounded" />
        <div className="h-3.5 w-3/4 bg-slate-200 dark:bg-slate-800 rounded" />
        <div className="flex gap-8 pt-2">
          <div className="h-4 w-10 bg-slate-100 dark:bg-slate-900 rounded" />
          <div className="h-4 w-10 bg-slate-100 dark:bg-slate-900 rounded" />
          <div className="h-4 w-10 bg-slate-100 dark:bg-slate-900 rounded" />
        </div>
      </div>
    </div>
  );
}

export default function Feed() {
  const [feedMode, setFeedMode] = useState<'for-you' | 'following'>('for-you');
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [feedNotice, setFeedNotice] = useState<string | null>(null);

  const newPostCount = useAuthStore((state) => state.newPostCount);
  const user = useAuthStore((state) => state.user);
  const theme = useAuthStore((state) => state.theme);
  const toggleTheme = useAuthStore((state) => state.toggleTheme);
  const openCompose = useAuthStore((state) => state.openCompose);

  const fetchFeed = useCallback(
    async (cursor: string | null = null, append = false) => {
      try {
        const cursorQuery = cursor ? `&cursor=${encodeURIComponent(cursor)}` : '';
        const res = await apiFetch(
          `/api/posts?paginated=true&feed=${feedMode}&limit=${PAGE_SIZE}${cursorQuery}`
        );
        if (!res.ok) return;
        const data = await res.json();
        const incoming: Post[] = Array.isArray(data) ? data : data.posts || [];
        setHasMore(Boolean(data.hasMore));
        setNextCursor(typeof data.nextCursor === 'string' ? data.nextCursor : null);
        setPosts((prev) => {
          if (!append) return incoming;
          const existingIds = new Set(prev.map((p) => p.id));
          return [...prev, ...incoming.filter((p) => !existingIds.has(p.id))];
        });
      } catch (err) {
        console.error('Failed to load feed:', err);
      } finally {
        setLoading(false);
        setLoadingMore(false);
        setIsRefreshing(false);
      }
    },
    [feedMode]
  );

  useEffect(() => {
    setLoading(true);
    setNextCursor(null);
    fetchFeed(null, false);
  }, [newPostCount, feedMode, fetchFeed]);

  // Listen for WebSocket live posts, edits, deletions, and profile avatar syncs
  useEffect(() => {
    const onNewPost = (e: Event) => {
      const incoming = (e as CustomEvent).detail as Post;
      if (!incoming?.id) return;
      setPosts((prev) => (prev.some((p) => p.id === incoming.id) ? prev : [incoming, ...prev]));
    };

    const onPostUpdated = (e: Event) => {
      const patch = (e as CustomEvent).detail;
      if (!patch?.id) return;
      setPosts((prev) =>
        prev.map((p) =>
          p.id === patch.id
            ? {
                ...p,
                ...(patch.content !== undefined ? { content: patch.content } : {}),
                ...(patch.editedAt !== undefined ? { editedAt: patch.editedAt } : {}),
                ...(patch.likes !== undefined ? { likes: patch.likes } : {}),
                ...(patch.comments !== undefined ? { comments: patch.comments } : {}),
                ...(patch.reposts !== undefined ? { reposts: patch.reposts } : {}),
              }
            : p
        )
      );
    };

    const onPostDeleted = (e: Event) => {
      const { postId } = (e as CustomEvent).detail || {};
      if (!postId) return;
      setPosts((prev) => prev.filter((p) => p.id !== postId));
    };

    const onUserUpdated = (e: Event) => {
      const updated = (e as CustomEvent).detail;
      if (!updated?.id) return;
      setPosts((prev) =>
        prev.map((p) =>
          p.author.id === updated.id
            ? {
                ...p,
                author: {
                  ...p.author,
                  name: updated.name || p.author.name,
                  avatar: updated.avatar || p.author.avatar,
                },
              }
            : p
        )
      );
    };

    window.addEventListener('bellbird:new-post', onNewPost);
    window.addEventListener('bellbird:post-updated', onPostUpdated);
    window.addEventListener('bellbird:post-deleted', onPostDeleted);
    window.addEventListener('bellbird:user-updated', onUserUpdated);
    return () => {
      window.removeEventListener('bellbird:new-post', onNewPost);
      window.removeEventListener('bellbird:post-updated', onPostUpdated);
      window.removeEventListener('bellbird:post-deleted', onPostDeleted);
      window.removeEventListener('bellbird:user-updated', onUserUpdated);
    };
  }, []);

  const handleRefresh = () => {
    setIsRefreshing(true);
    setNextCursor(null);
    fetchFeed(null, false);
  };

  const handleResetRecommendations = async () => {
    try {
      const res = await apiFetch('/api/feed/reset-recommendations', { method: 'POST' });
      if (res.ok) {
        setFeedNotice('Feed recommendation signals reset.');
        setTimeout(() => setFeedNotice(null), 2600);
        handleRefresh();
      }
    } catch {
      // ignore
    }
  };

  const handleLoadMore = () => {
    if (loadingMore || !hasMore || !nextCursor) return;
    setLoadingMore(true);
    fetchFeed(nextCursor, true);
  };

  const handleLike = async (postId: string) => {
    try {
      const res = await apiFetch(`/api/posts/${postId}/like`, { method: 'POST' });
      if (res.ok) {
        const updated = await res.json();
        setPosts((prev) => prev.map((p) => (p.id === postId ? updated : p)));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleRepost = async (postId: string) => {
    try {
      const res = await apiFetch(`/api/posts/${postId}/repost`, { method: 'POST' });
      if (res.ok) {
        const updated = await res.json();
        setPosts((prev) => prev.map((p) => (p.id === postId ? updated : p)));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleEdit = (updated: Post) => {
    setPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
  };

  const handleDelete = (postId: string) => {
    setPosts((prev) => prev.filter((p) => p.id !== postId));
  };

  const handleAuthorBlocked = (authorId: string) => {
    setPosts((prev) => prev.filter((p) => p.author.id !== authorId));
  };

  const handleNotInterested = (postId: string) => {
    setPosts((prev) => prev.filter((p) => p.id !== postId));
    setFeedNotice('Hidden from your feed. You can reset recommendations anytime.');
    setTimeout(() => setFeedNotice(null), 2800);
  };

  return (
    <div className="w-full bg-white dark:bg-slate-950 pb-24 min-h-screen transition-colors">
      {/* Sticky Header + For You / Following Tabs */}
      <header className="sticky top-0 z-30 bg-white/90 dark:bg-slate-950/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800">
        <div className="px-4 py-2.5 flex items-center justify-between min-h-[52px]">
          <div className="flex items-center gap-2.5">
            <Link to={`/profile/${user?.id || 'me'}`} className="md:hidden" aria-label="View Profile">
              <img
                src={safeAvatarSrc(user?.avatar, user?.name || 'You')}
                alt={user?.name || 'Profile'}
                className="w-8 h-8 rounded-full object-cover bg-slate-200 dark:bg-slate-800"
              />
            </Link>
            <h1 className="text-lg font-bold text-[#0A192F] dark:text-white hidden md:block">Home</h1>
          </div>

          <Link
            to="/"
            aria-label="BellBird Home"
            className="md:hidden flex items-center justify-center w-8 h-8 rounded-full bg-blue-50 dark:bg-blue-950/60 text-[#1769FF]"
          >
            <Bird size={19} />
          </Link>

          <div className="flex items-center gap-1.5">
            {feedMode === 'for-you' && (
              <button
                type="button"
                onClick={handleResetRecommendations}
                title="Reset feed recommendations"
                aria-label="Reset feed recommendations"
                className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[#1769FF] transition-colors cursor-pointer"
              >
                <Sparkles size={13} />
                <span>Reset feed</span>
              </button>
            )}
            <TranslationHeaderWidget />
            <button
              type="button"
              onClick={handleRefresh}
              disabled={isRefreshing}
              aria-label="Refresh feed"
              className="p-2 rounded-full text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[#1769FF] transition-colors cursor-pointer"
            >
              <RotateCcw size={16} className={isRefreshing ? 'animate-spin text-[#1769FF]' : ''} />
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="md:hidden p-2 rounded-full text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          </div>
        </div>

        {/* For You / Following Switcher */}
        <div className="grid grid-cols-2 border-t border-slate-100 dark:border-slate-900">
          {([
            { id: 'for-you', label: 'For you' },
            { id: 'following', label: 'Following' },
          ] as const).map((tab) => {
            const active = feedMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFeedMode(tab.id)}
                className={clsx(
                  'relative py-3 text-sm font-semibold transition-colors hover:bg-slate-50 dark:hover:bg-slate-900/60 cursor-pointer',
                  active ? 'text-[#0A192F] dark:text-white font-bold' : 'text-slate-500 dark:text-slate-400'
                )}
              >
                <span>{tab.label}</span>
                {active && (
                  <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-14 h-[3px] rounded-full bg-[#1769FF]" />
                )}
              </button>
            );
          })}
        </div>
      </header>

      {feedNotice && (
        <div className="px-4 py-2 bg-blue-50 dark:bg-blue-950/50 border-b border-blue-200/80 dark:border-blue-900 text-xs font-medium text-[#1769FF] text-center">
          {feedNotice}
        </div>
      )}

      {/* 24-Hour Stories Rail */}
      <StoriesBar />

      {/* Quick Inline Compose Prompt */}
      <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200/80 dark:border-slate-800 flex items-center gap-3">
        <img
          src={safeAvatarSrc(user?.avatar, user?.name || 'You')}
          alt={user?.name || 'You'}
          className="w-10 h-10 rounded-full object-cover shrink-0 bg-slate-200 dark:bg-slate-800"
        />
        <button
          type="button"
          onClick={openCompose}
          className="flex-1 text-left px-4 py-2.5 rounded-full bg-slate-100 dark:bg-slate-900 hover:bg-slate-200/80 dark:hover:bg-slate-800 text-sm text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
        >
          Share an update, photo, GIF, or video...
        </button>
        <button
          type="button"
          onClick={openCompose}
          className="px-4 py-2 rounded-full bg-[#1769FF] hover:bg-blue-600 text-white text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <Feather size={14} />
          <span>Post</span>
        </button>
      </div>

      {/* Feed Content */}
      {loading ? (
        <div>
          <PostSkeleton />
          <PostSkeleton />
          <PostSkeleton />
          <PostSkeleton />
        </div>
      ) : posts.length === 0 ? (
        <div className="p-12 text-center max-w-sm mx-auto">
          <div className="w-14 h-14 rounded-2xl bg-blue-50 dark:bg-blue-950/50 text-[#1769FF] flex items-center justify-center mx-auto mb-4">
            <Bird size={26} />
          </div>
          <h2 className="text-lg font-bold text-[#0A192F] dark:text-white mb-1">
            {feedMode === 'following' ? 'No posts from people you follow yet' : 'Your feed is quiet'}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mb-5">
            {feedMode === 'following'
              ? 'Follow creators in Explore or switch to For You to discover trending conversations.'
              : 'Be the first to share a post or explore trending hashtags to follow creators.'}
          </p>
          {feedMode === 'following' ? (
            <button
              type="button"
              onClick={() => setFeedMode('for-you')}
              className="px-5 py-2.5 rounded-full bg-[#1769FF] hover:bg-blue-600 text-white text-sm font-bold cursor-pointer"
            >
              Switch to For You
            </button>
          ) : (
            <button
              type="button"
              onClick={openCompose}
              className="px-5 py-2.5 rounded-full bg-[#1769FF] hover:bg-blue-600 text-white text-sm font-bold cursor-pointer"
            >
              Create first post
            </button>
          )}
        </div>
      ) : (
        <div>
          {posts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              onLike={handleLike}
              onRepost={handleRepost}
              onEdit={handleEdit}
              onDelete={handleDelete}
              onAuthorBlocked={handleAuthorBlocked}
              onNotInterested={handleNotInterested}
            />
          ))}

          {hasMore && (
            <div className="p-5 flex justify-center">
              <button
                type="button"
                onClick={handleLoadMore}
                disabled={loadingMore}
                className="px-5 py-2.5 rounded-full border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 hover:border-[#1769FF] hover:text-[#1769FF] transition-colors flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {loadingMore && <Loader2 size={14} className="animate-spin" />}
                <span>{loadingMore ? 'Loading more posts...' : 'Load older posts'}</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
