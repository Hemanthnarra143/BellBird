import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Bird, ChevronRight } from 'lucide-react';
import { useAuthStore } from '../store/useStore';
import type { BreadcrumbItem } from '../seo/seoCatalog';

const PRIMARY_NAV = [
  { label: 'Features', to: '/features' },
  { label: 'Safety', to: '/safety' },
  { label: 'Download', to: '/download' },
  { label: 'Help', to: '/help' },
  { label: 'About', to: '/about' },
];

export function PublicTopBar() {
  const { pathname } = useLocation();
  const user = useAuthStore((state) => state.user);

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-slate-800/90 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <Link
          to="/"
          className="flex items-center gap-2 text-[#0A192F] dark:text-white hover:opacity-90 transition-opacity shrink-0"
          aria-label="BellBird Home"
        >
          <Bird size={22} className="text-[#1769FF]" aria-hidden="true" />
          <span className="font-extrabold text-lg tracking-tight">BellBird</span>
        </Link>

        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-6">
          {PRIMARY_NAV.map((item) => {
            const active = pathname === item.to || pathname.startsWith(`${item.to}/`);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`text-sm font-medium transition-colors ${
                  active
                    ? 'text-[#1769FF]'
                    : 'text-slate-600 dark:text-slate-300 hover:text-[#0A192F] dark:hover:text-white'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          {user ? (
            <Link
              to="/"
              className="px-4 py-2 rounded-lg bg-[#1769FF] hover:bg-blue-600 text-white text-sm font-semibold transition-colors"
            >
              Open feed
            </Link>
          ) : (
            <Link
              to="/auth"
              className="px-4 py-2 rounded-lg bg-[#1769FF] hover:bg-blue-600 text-white text-sm font-semibold transition-colors"
            >
              Sign in
            </Link>
          )}
        </div>
      </div>

      {/* Mobile secondary nav row */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden border-t border-slate-100 dark:border-slate-900 px-4 py-2 flex items-center gap-4 overflow-x-auto"
      >
        {PRIMARY_NAV.map((item) => {
          const active = pathname === item.to || pathname.startsWith(`${item.to}/`);
          return (
            <Link
              key={item.to}
              to={item.to}
              className={`text-xs font-semibold whitespace-nowrap ${
                active
                  ? 'text-[#1769FF]'
                  : 'text-slate-600 dark:text-slate-400 hover:text-[#0A192F] dark:hover:text-white'
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}

export function Breadcrumbs({ items }: { items: BreadcrumbItem[] }) {
  if (!items.length) return null;
  return (
    <nav aria-label="Breadcrumb" className="mb-6">
      <ol className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
        {items.map((item, idx) => {
          const isLast = idx === items.length - 1;
          return (
            <li key={`${item.path}-${idx}`} className="flex items-center gap-1.5">
              {idx > 0 && <ChevronRight size={13} className="text-slate-400 dark:text-slate-600" aria-hidden="true" />}
              {isLast ? (
                <span className="text-slate-900 dark:text-slate-200" aria-current="page">
                  {item.name}
                </span>
              ) : (
                <Link
                  to={item.path}
                  className="hover:text-[#1769FF] transition-colors"
                >
                  {item.name}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export function PublicFooter() {
  return (
    <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 mt-20">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-8 pb-10 border-b border-slate-200/80 dark:border-slate-800/80">
          <div className="col-span-2 sm:col-span-1">
            <Link to="/" className="inline-flex items-center gap-2 text-[#0A192F] dark:text-white mb-3">
              <Bird size={18} className="text-[#1769FF]" aria-hidden="true" />
              <span className="font-bold tracking-tight">BellBird</span>
            </Link>
            <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              Real-time social networking built for clear public conversations, creator discovery, and user-controlled privacy.
            </p>
          </div>

          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-slate-200 mb-3">
              Product
            </h2>
            <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
              <li><Link to="/features" className="hover:text-[#1769FF] transition-colors">Overview</Link></li>
              <li><Link to="/features/posts-and-conversations" className="hover:text-[#1769FF] transition-colors">Posts &amp; Conversations</Link></li>
              <li><Link to="/features/discovery" className="hover:text-[#1769FF] transition-colors">Discovery &amp; Topics</Link></li>
              <li><Link to="/features/profiles-and-following" className="hover:text-[#1769FF] transition-colors">Profiles &amp; Following</Link></li>
              <li><Link to="/download" className="hover:text-[#1769FF] transition-colors">Download App</Link></li>
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-slate-200 mb-3">
              Trust &amp; Help
            </h2>
            <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
              <li><Link to="/safety" className="hover:text-[#1769FF] transition-colors">Community Safety</Link></li>
              <li><Link to="/privacy" className="hover:text-[#1769FF] transition-colors">Privacy Controls</Link></li>
              <li><Link to="/help" className="hover:text-[#1769FF] transition-colors">Help Center</Link></li>
              <li><Link to="/about" className="hover:text-[#1769FF] transition-colors">About BellBird</Link></li>
              <li><Link to="/policies" className="hover:text-[#1769FF] transition-colors">Policies &amp; Terms</Link></li>
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-slate-200 mb-3">
              Topics
            </h2>
            <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
              <li><Link to="/topics/technology" className="hover:text-[#1769FF] transition-colors">#technology</Link></li>
              <li><Link to="/topics/webdev" className="hover:text-[#1769FF] transition-colors">#webdev</Link></li>
              <li><Link to="/topics/designsystems" className="hover:text-[#1769FF] transition-colors">#designsystems</Link></li>
              <li><Link to="/topics/photography" className="hover:text-[#1769FF] transition-colors">#photography</Link></li>
              <li><Link to="/topics/privacy" className="hover:text-[#1769FF] transition-colors">#privacy</Link></li>
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
          <p>© {new Date().getFullYear()} BellBird Social Media. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-4">
            <a href="/sitemap.xml" className="hover:text-[#1769FF] transition-colors">Sitemap</a>
            <Link to="/policies?section=privacy" className="hover:text-[#1769FF] transition-colors">Privacy Notice</Link>
            <Link to="/policies?section=guidelines" className="hover:text-[#1769FF] transition-colors">Guidelines</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

export function PublicPageLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <PublicTopBar />
      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 pt-10 sm:pt-14">
        {children}
      </main>
      <PublicFooter />
    </div>
  );
}
