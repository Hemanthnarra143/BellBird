import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation, Link } from 'react-router-dom';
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
import { useRealtimeSync } from './hooks/useRealtimeSync';
import { useSeo } from './hooks/useSeo';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

const ROUTE_SEO_MAP: Record<string, { title: string; description: string; noIndex: boolean }> = {
  '/auth': {
    title: 'Sign In or Create Account – BellBird',
    description: 'Sign in to BellBird or create a new account to join real-time conversations.',
    noIndex: true,
  },
  '/search': {
    title: 'Explore & Search – BellBird',
    description: 'Search trending hashtags, creators, and public conversations on BellBird.',
    noIndex: true,
  },
  '/bookmarks': {
    title: 'Saved Bookmarks – BellBird',
    description: 'Access your privately saved posts and conversation threads on BellBird.',
    noIndex: true,
  },
  '/lists': {
    title: 'Curated Lists – BellBird',
    description: 'Organize creators and topics into custom BellBird timelines.',
    noIndex: true,
  },
  '/analytics': {
    title: 'Creator Analytics – BellBird',
    description: 'Track impressions, engagement rate, and audience growth on BellBird.',
    noIndex: true,
  },
  '/notifications': {
    title: 'Notifications – BellBird',
    description: 'View real-time likes, replies, mentions, reposts, and follow requests.',
    noIndex: true,
  },
  '/messages': {
    title: 'Direct Messages – BellBird',
    description: 'Private one-to-one and community messaging on BellBird.',
    noIndex: true,
  },
  '/settings': {
    title: 'Settings, Privacy & Accessibility – BellBird',
    description: 'Manage BellBird privacy, muted words, notifications, accessibility, sessions, and data exports.',
    noIndex: true,
  },
  '/admin': {
    title: 'Moderation Console – BellBird',
    description: 'BellBird moderation queue, verification approvals, and audit logs.',
    noIndex: true,
  },
};

function RouteSeoDefaults() {
  const { pathname } = useLocation();
  const user = useAuthStore((state) => state.user);

  const matched =
    ROUTE_SEO_MAP[pathname] ||
    (pathname === '/' && user
      ? {
          title: 'Home Feed – BellBird',
          description:
            'Join BellBird to share posts, photos, and stories, follow creators, and connect in real-time conversations with built-in privacy controls.',
          noIndex: false,
        }
      : null);

  useSeo({
    enabled: Boolean(matched),
    title: matched?.title || 'BellBird – Real-Time Social Community & Conversations',
    description:
      matched?.description ||
      'Join BellBird to share posts, photos, and stories, follow creators, and connect in real-time conversations with built-in privacy controls.',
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
        <div className="flex items-center gap-3">
          <Link to="/auth" className="text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-[#1769FF]">
            Sign in
          </Link>
          <Link
            to="/auth"
            className="px-3.5 py-1.5 rounded-full bg-[#1769FF] hover:bg-blue-600 text-white text-xs font-bold transition-colors"
          >
            Join BellBird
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
          <Route path="/admin" element={<AdminPanel />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
