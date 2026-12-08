import React, { useEffect, useState, useTransition } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Search as SearchIcon, X, TrendingUp, Sparkles, UserPlus, Check, Flame } from 'lucide-react';
import PostCard, { Post } from '../components/PostCard';
import TranslationHeaderWidget from '../components/TranslationHeaderWidget';
import { apiFetch } from '../lib/api';
import { safeAvatarSrc } from '../utils/avatarFallback';
import clsx from 'clsx';

interface UserItem {
  id: string;
  username: string;
  name: string;
  avatar: string;
  bio: string;
  followers: number;
  following: number;
  isFollowing?: boolean;
}

interface TrendItem {
  id: string;
  tag: string;
  name: string;
  category: string;
  chirpsCount: number;
}

type TabType = 'top' | 'latest' | 'people' | 'media';

export default function Search() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuery = searchParams.get('q') || '';
  const initialTab = (searchParams.get('tab') as TabType) || 'top';

  const [query, setQuery] = useState(initialQuery);
  const [activeTab, setActiveTab] = useState<TabType>(initialTab);
  const [loading, setLoading] = useState(false);
  const [posts, setPosts] = useState<Post[]>([]);
  const [users, setUsers] = useState<UserItem[]>([]);
  const [trends, setTrends] = useState<TrendItem[]>([]);
  const [recentSearches, setRecentSearches] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('bellbird_recent_searches');
      return saved ? JSON.parse(saved) : ['#bellbird', '#technology', 'design'];
    } catch {
      return ['#bellbird', '#technology'];
    }
  });

  const [, startTransition] = useTransition();

  useEffect(() => {
    const q = searchParams.get('q') || '';
    const tab = (searchParams.get('tab') as TabType) || 'top';
    setQuery(q);
    setActiveTab(tab);
    executeSearch(q, tab);
  }, [searchParams]);

  useEffect(() => {
    apiFetch('/api/trending')
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setTrends(data);
      })
      .catch(() => {});
  }, []);

  const saveRecentSearch = (term: string) => {
    if (!term.trim()) return;
    setRecentSearches((prev) => {
      const filtered = prev.filter((s) => s.toLowerCase() !== term.toLowerCase());
      const updated = [term, ...filtered].slice(0, 5);
      try {
        localStorage.setItem('bellbird_recent_searches', JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  const removeRecentSearch = (term: string) => {
    setRecentSearches((prev) => {
      const updated = prev.filter((s) => s !== term);
      try {
        localStorage.setItem('bellbird_recent_searches', JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  const clearAllRecent = () => {
    setRecentSearches([]);
    try {
      localStorage.removeItem('bellbird_recent_searches');
    } catch {}
  };

  const executeSearch = async (searchTerm: string, tab: TabType) => {
    setLoading(true);
    try {
      const encoded = encodeURIComponent(searchTerm.trim());
      const res = await apiFetch(`/api/search?q=${encoded}&tab=${tab}`);
      if (res.ok) {
        const data = await res.json();
        setPosts(data.posts || []);
        setUsers(data.users || []);
        if (Array.isArray(data.trends)) setTrends(data.trends);
      }
    } catch (err) {
      console.error('Search failed:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSearchSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = query.trim();
    saveRecentSearch(trimmed);
    startTransition(() => {
      setSearchParams({ q: trimmed, tab: activeTab });
    });
  };

  const handleTabChange = (newTab: TabType) => {
    setActiveTab(newTab);
    startTransition(() => {
      setSearchParams({ q: query.trim(), tab: newTab });
    });
  };

  const handleTrendClick = (tag: string) => {
    setQuery(tag);
    saveRecentSearch(tag);
    startTransition(() => {
      setSearchParams({ q: tag, tab: 'top' });
    });
  };

  const handleClearQuery = () => {
    setQuery('');
    startTransition(() => {
      setSearchParams({});
    });
  };

  const handleLike = async (postId: string) => {
    const res = await apiFetch(`/api/posts/${postId}/like`, { method: 'POST' });
    if (res.ok) {
      const updatedPost = await res.json();
      setPosts((prev) => prev.map((p) => (p.id === postId ? updatedPost : p)));
    }
  };

  const handleRepost = async (postId: string) => {
    const res = await apiFetch(`/api/posts/${postId}/repost`, { method: 'POST' });
    if (res.ok) {
      const updatedPost = await res.json();
      setPosts((prev) => prev.map((p) => (p.id === postId ? updatedPost : p)));
    }
  };

  const handleFollowToggle = async (userId: string) => {
    const res = await apiFetch(`/api/users/${userId}/follow`, { method: 'POST' });
    if (res.ok) {
      const updatedUser = await res.json();
      setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, ...updatedUser } : u)));
    }
  };

  const hasQuery = query.trim().length > 0;

  return (
    <div className="w-full bg-white dark:bg-slate-950 pb-24 min-h-screen transition-colors">
      {/* Sticky Search Header */}
      <div className="sticky top-0 z-20 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 py-3">
        <div className="flex items-center gap-2">
          <form onSubmit={handleSearchSubmit} className="relative flex-1 flex items-center">
            <SearchIcon size={17} className="absolute left-3.5 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search posts, #hashtags, or @people..."
              aria-label="Search BellBird"
              className="w-full pl-10 pr-10 py-2.5 bg-slate-100 dark:bg-slate-900 focus:bg-white dark:focus:bg-slate-900 border border-transparent focus:border-[#1769FF] rounded-full text-sm text-slate-900 dark:text-white placeholder:text-slate-500 focus:outline-none transition-all"
            />
            {hasQuery && (
              <button
                type="button"
                onClick={handleClearQuery}
                aria-label="Clear search"
                className="absolute right-3 p-1 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X size={16} />
              </button>
            )}
          </form>
          <TranslationHeaderWidget />
        </div>

        {hasQuery && (
          <div className="flex border-t border-slate-100 dark:border-slate-800 mt-2.5 pt-1">
            {(
              [
                { id: 'top', label: 'Top' },
                { id: 'latest', label: 'Latest' },
                { id: 'people', label: 'People' },
                { id: 'media', label: 'Media' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleTabChange(tab.id)}
                className={clsx(
                  'flex-1 py-2 text-center text-xs sm:text-sm font-semibold relative transition-colors cursor-pointer',
                  activeTab === tab.id
                    ? 'text-[#0A192F] dark:text-white font-bold'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                )}
              >
                {tab.label}
                {activeTab === tab.id && (
                  <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-10 h-0.5 bg-[#1769FF] rounded-full" />
                )}
              </button>
            ))}
          </div>
        )}
      </div>

      {loading ? (
        <div className="p-8 space-y-4 animate-pulse">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-16 bg-slate-100 dark:bg-slate-900 rounded-xl" />
          ))}
        </div>
      ) : hasQuery ? (
        <div>
          {(activeTab === 'people' || (activeTab === 'top' && users.length > 0)) && (
            <div className="border-b border-slate-200/80 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800/80">
              {activeTab === 'top' && (
                <div className="px-4 py-2 bg-slate-50 dark:bg-slate-900/60 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  People
                </div>
              )}
              {users.map((u) => (
                <div
                  key={u.id}
                  className="p-4 flex items-center justify-between hover:bg-slate-50/70 dark:hover:bg-slate-900/40 transition-colors"
                >
                  <Link to={`/profile/${u.id}`} className="flex items-center gap-3 min-w-0 flex-1 pr-3 group">
                    <img
                      src={safeAvatarSrc(u.avatar, u.name)}
                      alt={u.name}
                      className="w-11 h-11 rounded-full object-cover shrink-0 bg-slate-200 dark:bg-slate-800"
                    />
                    <div className="min-w-0 flex-1">
                      <span className="font-bold text-[#0A192F] dark:text-white group-hover:underline text-sm block truncate">
                        {u.name}
                      </span>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">@{u.username}</p>
                      <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-1 mt-0.5">{u.bio}</p>
                    </div>
                  </Link>

                  <button
                    type="button"
                    onClick={() => handleFollowToggle(u.id)}
                    className={clsx(
                      'px-4 py-1.5 rounded-full text-xs font-bold transition-all min-h-[36px] flex items-center justify-center gap-1 shrink-0 cursor-pointer',
                      u.isFollowing
                        ? 'border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-red-400 hover:text-red-500'
                        : 'bg-[#0A192F] dark:bg-[#1769FF] hover:bg-[#1769FF] text-white'
                    )}
                  >
                    {u.isFollowing ? (
                      <>
                        <Check size={13} /> Following
                      </>
                    ) : (
                      <>
                        <UserPlus size={13} /> Follow
                      </>
                    )}
                  </button>
                </div>
              ))}
            </div>
          )}

          {activeTab !== 'people' && (
            <div>
              {posts.length > 0 ? (
                posts.map((post) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    onLike={handleLike}
                    onRepost={handleRepost}
                    onDelete={(id) => setPosts((prev) => prev.filter((p) => p.id !== id))}
                  />
                ))
              ) : (
                users.length === 0 && (
                  <div className="p-12 text-center">
                    <SearchIcon size={30} className="mx-auto text-slate-300 dark:text-slate-700 mb-3" />
                    <h3 className="text-base font-bold text-[#0A192F] dark:text-white mb-1">
                      No results for &ldquo;{query}&rdquo;
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
                      Try searching a different keyword, hashtag, or username.
                    </p>
                    <button
                      type="button"
                      onClick={handleClearQuery}
                      className="px-5 py-2 rounded-full bg-[#1769FF] text-white text-xs font-bold cursor-pointer"
                    >
                      Clear search
                    </button>
                  </div>
                )
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
          {recentSearches.length > 0 && (
            <div className="p-4">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-bold text-[#0A192F] dark:text-white flex items-center gap-1.5">
                  <Sparkles size={15} className="text-[#1769FF]" /> Recent searches
                </h2>
                <button
                  type="button"
                  onClick={clearAllRecent}
                  className="text-xs text-[#1769FF] hover:underline font-semibold cursor-pointer"
                >
                  Clear all
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {recentSearches.map((term) => (
                  <div
                    key={term}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-lg text-xs font-medium text-slate-800 dark:text-slate-200"
                  >
                    <button
                      type="button"
                      onClick={() => handleTrendClick(term)}
                      className="hover:text-[#1769FF] cursor-pointer"
                    >
                      {term}
                    </button>
                    <button
                      type="button"
                      onClick={() => removeRecentSearch(term)}
                      aria-label={`Remove ${term}`}
                      className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                    >
                      <X size={12} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="p-4">
            <div className="flex items-center gap-2 mb-3">
              <Flame size={17} className="text-[#1769FF]" />
              <h2 className="text-sm font-bold text-[#0A192F] dark:text-white">Trending hashtags</h2>
            </div>

            <div className="space-y-1">
              {trends.map((trend) => (
                <button
                  key={trend.id}
                  type="button"
                  onClick={() => handleTrendClick(trend.tag)}
                  className="w-full text-left p-3 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors flex items-center justify-between group cursor-pointer"
                >
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{trend.category}</p>
                    <p className="text-sm font-bold text-[#0A192F] dark:text-white group-hover:text-[#1769FF]">
                      {trend.name}
                    </p>
                    <p className="text-xs text-slate-400 tabular-nums mt-0.5">
                      {trend.chirpsCount} {trend.chirpsCount === 1 ? 'post' : 'posts'}
                    </p>
                  </div>
                  <TrendingUp size={16} className="text-slate-400 group-hover:text-[#1769FF]" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
