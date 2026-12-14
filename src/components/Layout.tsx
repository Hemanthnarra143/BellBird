import React, { useState, useEffect } from 'react';
import { Outlet, NavLink, useNavigate, Link } from 'react-router-dom';
import { signOut } from 'firebase/auth';
import {
  Home,
  Search,
  User,
  Bell,
  Mail,
  LogOut,
  Bird,
  Feather,
  Bookmark,
  Globe,
  Sun,
  Moon,
  ShieldAlert,
  TrendingUp,
  List as ListIcon,
  BarChart3,
  Settings as SettingsIcon,
} from 'lucide-react';
import { auth } from '../lib/firebase';
import { apiFetch } from '../lib/api';
import { useAuthStore } from '../store/useStore';
import { useTranslationStore, SUPPORTED_LANGUAGES } from '../store/useTranslationStore';
import ComposeModal from './ComposeModal';
import TranslationModal from './TranslationModal';
import VerifiedBadge from './VerifiedBadge';
import { PWAInstallButton } from './PWAInstallButton';
import { safeAvatarSrc } from '../utils/avatarFallback';
import clsx from 'clsx';

interface TrendItem {
  id: string;
  tag: string;
  name: string;
  category: string;
  chirpsCount: number;
}

interface SuggestedUser {
  id: string;
  username: string;
  name: string;
  avatar: string;
  isVerified?: boolean;
  badgeType?: 'blue' | 'gold' | 'silver';
  isFollowing?: boolean;
}

export default function Layout() {
  const logout = useAuthStore((state) => state.logout);
  const user = useAuthStore((state) => state.user);
  const openCompose = useAuthStore((state) => state.openCompose);
  const bookmarks = useAuthStore((state) => state.bookmarks);
  const unreadNotifications = useAuthStore((state) => state.unreadNotifications);
  const theme = useAuthStore((state) => state.theme);
  const toggleTheme = useAuthStore((state) => state.toggleTheme);

  const navigate = useNavigate();
  const [desktopSearch, setDesktopSearch] = useState('');
  const [trends, setTrends] = useState<TrendItem[]>([]);
  const [suggestedUsers, setSuggestedUsers] = useState<SuggestedUser[]>([]);

  const { isRealtimeActive, targetLanguage, openModal: openTranslationModal } = useTranslationStore();
  const currentLang =
    SUPPORTED_LANGUAGES.find((l) => l.code === targetLanguage) || SUPPORTED_LANGUAGES[0];

  useEffect(() => {
    let cancelled = false;
    Promise.all([apiFetch('/api/trending'), apiFetch('/api/users')])
      .then(async ([tRes, uRes]) => {
        if (!cancelled && tRes.ok) {
          const tData = await tRes.json();
          if (Array.isArray(tData)) setTrends(tData.slice(0, 5));
        }
        if (!cancelled && uRes.ok) {
          const uData = await uRes.json();
          if (Array.isArray(uData)) {
            setSuggestedUsers(uData.filter((u: SuggestedUser) => u.id !== user?.id).slice(0, 3));
          }
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  const handleLogout = async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore network error on logout
    }
    try {
      await signOut(auth);
    } catch {
      // ignore if local session
    }
    logout();
    navigate('/');
  };

  const handleDesktopSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (desktopSearch.trim()) {
      navigate(`/search?q=${encodeURIComponent(desktopSearch.trim())}`);
      setDesktopSearch('');
    } else {
      navigate('/search');
    }
  };

  const isAdmin = user?.role === 'admin' || user?.role === 'moderator';

  const desktopNavItems = [
    { to: '/', icon: Home, label: 'Feed', badge: 0 },
    { to: '/search', icon: Search, label: 'Search', badge: 0 },
    { to: '/notifications', icon: Bell, label: 'Alerts', badge: unreadNotifications },
    { to: '/messages', icon: Mail, label: 'Messages', badge: 0 },
    { to: '/lists', icon: ListIcon, label: 'Lists', badge: 0 },
    { to: '/bookmarks', icon: Bookmark, label: 'Bookmarks', badge: bookmarks.length },
    { to: '/analytics', icon: BarChart3, label: 'Analytics', badge: 0 },
    { to: `/profile/${user?.id || 'me'}`, icon: User, label: 'Profile', badge: 0 },
    { to: '/settings', icon: SettingsIcon, label: 'Settings', badge: 0 },
    ...(isAdmin ? [{ to: '/admin', icon: ShieldAlert, label: 'Admin', badge: 0 }] : []),
  ];

  const mobileNavItems = [
    { to: '/', icon: Home, label: 'Feed', badge: 0 },
    { to: '/search', icon: Search, label: 'Search', badge: 0 },
    { to: '/notifications', icon: Bell, label: 'Alerts', badge: unreadNotifications },
    { to: '/messages', icon: Mail, label: 'Messages', badge: 0 },
    { to: `/profile/${user?.id || 'me'}`, icon: User, label: 'Profile', badge: 0 },
  ];

  return (
    <div className="max-w-7xl mx-auto flex h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 overflow-hidden transition-colors">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex flex-col w-64 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 sticky top-0 h-screen">
        <div className="p-5 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5 text-[#1769FF] group">
            <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 flex items-center justify-center group-hover:bg-blue-100 dark:group-hover:bg-blue-900/60 transition-colors">
              <Bird size={22} className="text-[#1769FF]" />
            </div>
            <span className="text-xl font-bold tracking-tight text-[#0A192F] dark:text-white">BellBird</span>
          </Link>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
            className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[#1769FF] transition-colors cursor-pointer"
          >
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </div>

        <nav aria-label="Primary Navigation" className="flex-1 px-3 space-y-1 overflow-y-auto">
          {desktopNavItems.map((item) => (
            <NavLink
              key={item.label}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                clsx(
                  'flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-colors font-semibold text-sm',
                  isActive
                    ? 'bg-blue-50 dark:bg-blue-950/60 text-[#1769FF]'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900 hover:text-slate-950 dark:hover:text-white'
                )
              }
            >
              <div className="flex items-center gap-3.5">
                <item.icon size={20} />
                <span>{item.label}</span>
              </div>
              {item.badge > 0 && (
                <span className="text-xs font-mono font-semibold tabular-nums text-[#1769FF]">
                  {item.badge}
                </span>
              )}
            </NavLink>
          ))}

          <div className="pt-3 px-1">
            <button
              type="button"
              onClick={openCompose}
              className="w-full bg-[#1769FF] hover:bg-blue-600 active:scale-[0.98] text-white font-bold py-3 px-5 rounded-full shadow-sm transition-all flex items-center justify-center gap-2 text-sm cursor-pointer"
            >
              <Feather size={17} />
              <span>Post</span>
            </button>
          </div>
        </nav>

        <div className="p-3 border-t border-slate-200/80 dark:border-slate-800 space-y-1">
          <button
            type="button"
            onClick={openTranslationModal}
            className={clsx(
              'flex items-center justify-between px-3 py-2 w-full text-left rounded-xl transition-colors font-semibold text-xs cursor-pointer border',
              isRealtimeActive
                ? 'bg-blue-50 dark:bg-blue-950/50 border-blue-200 dark:border-blue-900 text-[#1769FF]'
                : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900 border-transparent'
            )}
          >
            <div className="flex items-center gap-2.5">
              <span className="text-base leading-none">{currentLang.flag}</span>
              <div>
                <p className="leading-tight">Translate</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 font-normal">
                  {isRealtimeActive ? `${currentLang.name} · Auto` : currentLang.name}
                </p>
              </div>
            </div>
            <Globe size={15} className={isRealtimeActive ? 'text-[#1769FF]' : 'text-slate-400'} />
          </button>

          <PWAInstallButton />

          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center gap-3 px-3.5 py-2.5 w-full text-left rounded-xl text-slate-600 dark:text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-600 dark:hover:text-red-400 transition-colors font-medium text-sm cursor-pointer"
          >
            <LogOut size={18} />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 overflow-y-auto w-full relative bg-white dark:bg-slate-950 sm:border-x sm:border-slate-200 dark:sm:border-slate-800 max-w-2xl">
        <Outlet />
      </main>

      {/* Right Sidebar */}
      <aside className="hidden lg:block w-80 p-5 h-screen sticky top-0 overflow-y-auto space-y-5">
        <form onSubmit={handleDesktopSearch} className="sticky top-0 bg-slate-50 dark:bg-slate-950 pt-1 pb-2 z-10">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
            <input
              type="text"
              placeholder="Search posts, #tags, @users"
              aria-label="Search BellBird"
              value={desktopSearch}
              onChange={(e) => setDesktopSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-slate-200/70 dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 focus:bg-white dark:focus:bg-slate-900 border border-transparent focus:border-[#1769FF] rounded-full text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-500 focus:outline-none transition-all"
            />
          </div>
        </form>

        {/* Trending Hashtags */}
        <section className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-bold text-[#0A192F] dark:text-white text-sm flex items-center gap-1.5">
              <TrendingUp size={15} className="text-[#1769FF]" />
              <span>Trending topics</span>
            </h3>
            <Link to="/search" className="text-xs text-[#1769FF] font-semibold hover:underline">
              Explore
            </Link>
          </div>
          {trends.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">No trending hashtags yet.</p>
          ) : (
            <div className="space-y-2.5">
              {trends.map((trend) => (
                <Link
                  key={trend.id}
                  to={`/search?q=${encodeURIComponent(trend.tag)}`}
                  className="block hover:bg-slate-50 dark:hover:bg-slate-800/70 p-2 -mx-2 rounded-xl transition-colors group"
                >
                  <p className="text-sm font-bold text-[#0A192F] dark:text-slate-100 group-hover:text-[#1769FF] transition-colors">
                    {trend.name}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {trend.chirpsCount} {trend.chirpsCount === 1 ? 'post' : 'posts'}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Suggested Accounts */}
        {suggestedUsers.length > 0 && (
          <section className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800">
            <h3 className="font-bold text-[#0A192F] dark:text-white mb-3 text-sm">People to follow</h3>
            <div className="space-y-3">
              {suggestedUsers.map((person) => (
                <div key={person.id} className="flex items-center gap-3">
                  <Link to={`/profile/${person.id}`} className="flex-shrink-0">
                    <img
                      src={safeAvatarSrc(person.avatar, person.name)}
                      className="w-9 h-9 rounded-full object-cover bg-slate-200 dark:bg-slate-800"
                      alt={person.name}
                    />
                  </Link>
                  <div className="flex-1 min-w-0">
                    <Link
                      to={`/profile/${person.id}`}
                      className="font-bold text-sm text-[#0A192F] dark:text-slate-100 hover:underline flex items-center gap-1 truncate"
                    >
                      <span className="truncate">{person.name}</span>
                      <VerifiedBadge isVerified={person.isVerified} badgeType={person.badgeType} size={13} />
                    </Link>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">@{person.username}</p>
                  </div>
                  <Link
                    to={`/profile/${person.id}`}
                    className="text-xs font-bold text-[#1769FF] hover:underline shrink-0"
                  >
                    View
                  </Link>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Policy & Safety Links */}
        <footer className="px-2 text-xs text-slate-500 dark:text-slate-400 flex flex-wrap gap-x-3 gap-y-1.5">
          <Link to="/policies?section=guidelines" className="hover:text-[#1769FF] hover:underline">
            Guidelines
          </Link>
          <Link to="/policies?section=privacy" className="hover:text-[#1769FF] hover:underline">
            Privacy
          </Link>
          <Link to="/policies?section=terms" className="hover:text-[#1769FF] hover:underline">
            Terms
          </Link>
          {isAdmin && (
            <Link to="/admin" className="hover:text-[#1769FF] hover:underline font-semibold">
              Moderation
            </Link>
          )}
          <span className="w-full text-[11px] text-slate-400 dark:text-slate-500 pt-1">
            © {new Date().getFullYear()} BellBird
          </span>
        </footer>
      </aside>

      {/* Mobile Floating Compose Button */}
      <button
        type="button"
        onClick={openCompose}
        aria-label="Create a post"
        className="md:hidden fixed bottom-20 right-4 z-40 w-14 h-14 rounded-full bg-[#1769FF] hover:bg-blue-600 active:scale-95 text-white shadow-lg flex items-center justify-center transition-all cursor-pointer"
      >
        <Feather size={22} />
      </button>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile Bottom Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 w-full bg-white/95 dark:bg-slate-950/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 grid grid-cols-5 items-center h-16 z-50 px-1"
      >
        {mobileNavItems.map((item) => (
          <NavLink
            key={item.label}
            to={item.to}
            end={item.to === '/'}
            aria-label={item.label}
            className={({ isActive }) =>
              clsx(
                'flex flex-col items-center justify-center h-full min-h-[44px] min-w-[44px] transition-colors relative',
                isActive ? 'text-[#1769FF]' : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              )
            }
          >
            {({ isActive }) => (
              <>
                <div className="relative">
                  <item.icon size={21} strokeWidth={isActive ? 2.5 : 2} />
                  {item.badge > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 text-[10px] font-mono font-bold bg-[#1769FF] text-white px-1 rounded-full leading-tight">
                      {item.badge > 9 ? '9+' : item.badge}
                    </span>
                  )}
                </div>
                <span className={clsx('text-[10px] mt-0.5', isActive ? 'font-bold' : 'font-medium')}>
                  {item.label}
                </span>
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <ComposeModal />
      <TranslationModal />
    </div>
  );
}
