import React, { useEffect, useState } from 'react';
import { useAuthStore } from '../store/useStore';
import { apiFetch } from '../lib/api';
import PostCard, { Post } from '../components/PostCard';
import TranslationHeaderWidget from '../components/TranslationHeaderWidget';
import { Bookmark, Trash2, ArrowLeft, Search } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';

export default function Bookmarks() {
  const user = useAuthStore((state) => state.user);
  const clearAllBookmarks = useAuthStore((state) => state.clearAllBookmarks);
  const navigate = useNavigate();

  const [bookmarkedPosts, setBookmarkedPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const res = await apiFetch('/api/bookmarks');
        if (res.ok && !cancelled) {
          const data = await res.json();
          setBookmarkedPosts(Array.isArray(data) ? data : []);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleLike = async (postId: string) => {
    const res = await apiFetch(`/api/posts/${postId}/like`, { method: 'POST' });
    if (res.ok) {
      const updated = await res.json();
      setBookmarkedPosts((prev) => prev.map((p) => (p.id === postId ? updated : p)));
    }
  };

  const handleRepost = async (postId: string) => {
    const res = await apiFetch(`/api/posts/${postId}/repost`, { method: 'POST' });
    if (res.ok) {
      const updated = await res.json();
      setBookmarkedPosts((prev) => prev.map((p) => (p.id === postId ? updated : p)));
    }
  };

  const handleBookmarkToggle = (postId: string) => {
    setBookmarkedPosts((prev) => prev.filter((p) => p.id !== postId));
  };

  const handleClearAll = async () => {
    clearAllBookmarks();
    setBookmarkedPosts([]);
    setShowClearConfirm(false);
    await apiFetch('/api/bookmarks', { method: 'DELETE' });
  };

  const filteredPosts = bookmarkedPosts.filter(
    (post) =>
      post.content.toLowerCase().includes(searchQuery.toLowerCase()) ||
      post.author.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      post.author.username.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="w-full bg-white dark:bg-slate-950 pb-24 min-h-screen transition-colors">
      <header className="sticky top-0 z-30 bg-white/90 dark:bg-slate-950/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label="Back"
            className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors md:hidden cursor-pointer"
          >
            <ArrowLeft size={19} />
          </button>
          <div>
            <h1 className="text-lg font-bold text-[#0A192F] dark:text-white">Bookmarks</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">@{user?.username}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <TranslationHeaderWidget />
          {bookmarkedPosts.length > 0 && (
            <button
              type="button"
              onClick={() => setShowClearConfirm(true)}
              className="p-2 text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-full transition-colors flex items-center gap-1 text-xs font-semibold cursor-pointer"
            >
              <Trash2 size={15} />
              <span className="hidden sm:inline">Clear all</span>
            </button>
          )}
        </div>
      </header>

      {showClearConfirm && (
        <div className="p-4 bg-red-50 dark:bg-red-950/40 border-b border-red-200 dark:border-red-900 flex items-center justify-between gap-3">
          <p className="text-xs text-red-800 dark:text-red-200 font-medium">
            Remove all saved bookmarks?
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowClearConfirm(false)}
              className="px-3 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-full text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleClearAll}
              className="px-3 py-1 bg-red-600 text-white rounded-full text-xs font-bold hover:bg-red-700 cursor-pointer"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {bookmarkedPosts.length > 1 && (
        <div className="p-3 px-4 border-b border-slate-200/80 dark:border-slate-800">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
            <input
              type="text"
              placeholder="Filter saved bookmarks..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-slate-100 dark:bg-slate-900 border border-transparent focus:border-[#1769FF] rounded-full text-xs text-slate-900 dark:text-white focus:outline-none"
            />
          </div>
        </div>
      )}

      {loading ? (
        <div className="p-8 space-y-4 animate-pulse">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 bg-slate-100 dark:bg-slate-900 rounded-xl" />
          ))}
        </div>
      ) : filteredPosts.length > 0 ? (
        filteredPosts.map((post) => (
          <PostCard
            key={post.id}
            post={post}
            onLike={handleLike}
            onRepost={handleRepost}
            onBookmark={handleBookmarkToggle}
          />
        ))
      ) : (
        <div className="p-12 text-center max-w-sm mx-auto flex flex-col items-center">
          <div className="w-14 h-14 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-[#1769FF] flex items-center justify-center mb-4">
            <Bookmark size={26} />
          </div>
          <h2 className="text-lg font-bold text-[#0A192F] dark:text-white mb-1">Save posts for later</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
            Tap the bookmark button under any post to keep it in your private saved library.
          </p>
          <Link
            to="/"
            className="px-5 py-2.5 bg-[#1769FF] hover:bg-blue-600 text-white font-bold rounded-full text-xs transition-colors"
          >
            Explore Feed
          </Link>
        </div>
      )}
    </div>
  );
}
