import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation, useParams, Link } from 'react-router-dom';
import { Bird } from 'lucide-react';
import { useAuthStore } from './store/useStore';
import { apiFetch } from './lib/api';
import { applyAccessibilityPrefs, loadCachedAccessibilityPrefs } from './utils/accessibility';
import Layout from './components/Layout';
import Landing from './pages/Landing';
import Feed from './pages/Feed';
import Search from './pages/Search';
import Bookmarks from './pages/Bookmarks';
import Profile from './pages/Profile';
import Notifications from './pages/Notifications';
import Messages from './pages/Messages';
import Auth from './pages/Auth';
import AdminPanel from './pages/AdminPanel';
import Policies from './pages/Policies';
import PostDetail from './pages/PostDetail';
import Lists from './pages/Lists';
import Analytics from './pages/Analytics';
import Settings from './pages/Settings';
import SeoMarketingPages from './pages/SeoMarketingPages';
import HelpCenter from './pages/HelpCenter';
import TopicHub from './pages/TopicHub';
import NotFound from './pages/NotFound';
import { useRealtimeSync } from './hooks/useRealtimeSync';
import { useSeo } from './hooks/useSeo';
import { DEFAULT_PAGE_SEO_RECORDS, HOME_SEO } from './seo/seoCatalog';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

const ROUTE_SEO_MAP: Record<string, { title: string; description: string; noIndex: boolean }> =
  DEFAULT_PAGE_SEO_RECORDS.filter((r) => !r.indexable).reduce(
    (acc, record) => {
      acc[record.path] = {
        title: record.titleTag,
        description: record.metaDescription,
        noIndex: !record.indexable,
      };
      return acc;
    },
    {} as Record<string, { title: string; description: string; noIndex: boolean }>
  );

function RouteSeoDefaults() {
  const { pathname } = useLocation();
  const user = useAuthStore((state) => state.user);

  const matched =
    ROUTE_SEO_MAP[pathname] ||
    (pathname === '/' && user
      ? {
          title: 'Home Feed – BellBird',
          description: HOME_SEO.description,
          noIndex: false,
        }
      : null);

  useSeo({
    enabled: Boolean(matched),
    title: matched?.title || HOME_SEO.title,
    description: matched?.description || HOME_SEO.description,
    canonicalPath: pathname,
    noIndex: Boolean(matched?.noIndex),
  });

  return null;
}

function BootSpinner() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
      <div className="w-8 h-8 border-2 border-[#1769FF] border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const user = useAuthStore((state) => state.user);
  const authReady = useAuthStore((state) => state.authReady);

  if (!authReady && !user) return <BootSpinner />;
  if (!user) return <Navigate to="/auth" replace />;
  return <>{children}</>;
};

const HomeEntry = () => {
  const user = useAuthStore((state) => state.user);
  const authReady = useAuthStore((state) => state.authReady);

  if (!authReady && !user) return <BootSpinner />;
  if (!user) return <Landing />;

  return <Layout />;
};

const GuestShell = ({ children }: { children: React.ReactNode }) => (
  <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
    <header className="sticky top-0 z-40 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md">
      <div className="max-w-3xl mx-auto px-4 h-14 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2 text-[#1769FF]">
          <Bird size={20} />
          <span className="font-bold text-[#0A192F] dark:text-white tracking-tight">BellBird</span>
        </Link>
        <div className="flex items-center gap-4">
          <Link to="/features" className="hidden sm:inline text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-[#1769FF]">
            Features
          </Link>
          <Link to="/help" className="hidden sm:inline text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-[#1769FF]">
            Help
          </Link>
          <Link
            to="/auth"
            className="px-3.5 py-1.5 rounded-lg bg-[#1769FF] hover:bg-blue-600 text-white text-xs font-bold transition-colors"
          >
            Sign in
          </Link>
        </div>
      </div>
    </header>
    <div className="max-w-2xl mx-auto border-x border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-950 min-h-[calc(100vh-3.5rem)]">
      {children}
    </div>
  </div>
);

const PublicOrMemberView = ({ children }: { children: React.ReactNode }) => {
  const user = useAuthStore((state) => state.user);
  const authReady = useAuthStore((state) => state.authReady);

  if (!authReady && !user) return <BootSpinner />;
  if (!user) return <GuestShell>{children}</GuestShell>;
  return <>{children}</>;
};

const HandleProfileRoute = () => {
  const { maybeHandle = '' } = useParams<{ maybeHandle: string }>();
  const user = useAuthStore((state) => state.user);

  if (!maybeHandle.startsWith('@') || maybeHandle.length < 2) {
    return <NotFound />;
  }

  if (user) {
    return <Layout />;
  }
  return (
    <PublicOrMemberView>
      <Profile handleOverride={maybeHandle.slice(1)} />
    </PublicOrMemberView>
  );
};

const HandleProfileIndex = () => {
  const { maybeHandle = '' } = useParams<{ maybeHandle: string }>();
  if (!maybeHandle.startsWith('@') || maybeHandle.length < 2) {
    return <NotFound />;
  }
  return <Profile handleOverride={maybeHandle.slice(1)} />;
};

export default function App() {
  useRealtimeSync();
  const user = useAuthStore((state) => state.user);

  // Apply cached accessibility preferences immediately on mount
  useEffect(() => {
    applyAccessibilityPrefs(loadCachedAccessibilityPrefs());
  }, []);

  // Sync persisted server-side accessibility settings when signed in
  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;
    apiFetch('/api/me/settings')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.accessibility) {
          applyAccessibilityPrefs(data.accessibility);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  return (
    <BrowserRouter>
      <ScrollToTop />
      <RouteSeoDefaults />
      <Routes>
        <Route path="/auth" element={<Auth />} />
        <Route path="/policies" element={<Policies />} />
        <Route path="/terms" element={<Policies forcedSection="terms" />} />
        <Route path="/privacy-policy" element={<Policies forcedSection="privacy" />} />

        {/* Public SEO Information Architecture */}
        <Route path="/features" element={<SeoMarketingPages />} />
        <Route path="/features/posts-and-conversations" element={<SeoMarketingPages />} />
        <Route path="/features/discovery" element={<SeoMarketingPages />} />
        <Route path="/features/profiles-and-following" element={<SeoMarketingPages />} />
        <Route path="/safety" element={<SeoMarketingPages />} />
        <Route path="/privacy" element={<SeoMarketingPages />} />
        <Route path="/about" element={<SeoMarketingPages />} />
        <Route path="/download" element={<SeoMarketingPages />} />
        <Route path="/help" element={<HelpCenter />} />
        <Route path="/help/:slug" element={<HelpCenter />} />
        <Route path="/topics/:slug" element={<TopicHub />} />

        {/* Public read-only post & profile routes (use full Layout when authenticated, GuestShell when guest) */}
        <Route
          path="/post/:id"
          element={
            user ? (
              <Layout />
            ) : (
              <PublicOrMemberView>
                <PostDetail />
              </PublicOrMemberView>
            )
          }
        >
          {user && <Route index element={<PostDetail />} />}
        </Route>

        <Route
          path="/profile/:id"
          element={
            user ? (
              <Layout />
            ) : (
              <PublicOrMemberView>
                <Profile />
              </PublicOrMemberView>
            )
          }
        >
          {user && <Route index element={<Profile />} />}
        </Route>

        {/* Home Entry: Landing for guests, Feed inside Layout for members */}
        <Route path="/" element={<HomeEntry />}>
          <Route index element={<Feed />} />
        </Route>

        {/* Member-only Application Shell */}
        <Route
          element={
            <ProtectedRoute>
              <Layout />
            </ProtectedRoute>
          }
        >
          <Route path="/search" element={<Search />} />
          <Route path="/bookmarks" element={<Bookmarks />} />
          <Route path="/lists" element={<Lists />} />
          <Route path="/analytics" element={<Analytics />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/messages" element={<Messages />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/settings/seo" element={<Settings initialSection="seo" />} />
          <Route path="/settings/terms" element={<Settings initialSection="terms" />} />
          <Route path="/settings/privacy-policy" element={<Settings initialSection="privacy-policy" />} />
          <Route path="/admin" element={<AdminPanel />} />
        </Route>

        {/* Canonical /@handle profiles & true custom 404 (never redirect missing URLs to homepage) */}
        <Route path="/:maybeHandle" element={<HandleProfileRoute />}>
          {user && <Route index element={<HandleProfileIndex />} />}
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  );
}
