import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { PublicPageLayout } from '../components/PublicChrome';
import { useSeo } from '../hooks/useSeo';

const HELPFUL_DESTINATIONS = [
  { label: 'BellBird Home', path: '/', note: 'Return to the main BellBird homepage' },
  { label: 'Product Features', path: '/features', note: 'Posts, discovery, profiles, and privacy controls' },
  { label: 'Help Center', path: '/help', note: 'Step-by-step guides and troubleshooting' },
  { label: 'Download App', path: '/download', note: 'Get BellBird on Android, iPhone, or desktop' },
];

export default function NotFound() {
  useSeo({
    title: 'Page Not Found (404) – BellBird',
    description: 'The BellBird page you requested could not be found.',
    noIndex: true,
  });

  return (
    <PublicPageLayout>
      <div className="py-12 sm:py-16">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#1769FF] tabular-nums mb-3">
          Error 404
        </p>
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#0A192F] dark:text-white leading-[1.1] text-balance mb-4">
          We couldn&apos;t find that page
        </h1>
        <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl mb-10">
          This link may be misspelled, removed, or switched to private visibility. Choose a destination below to continue exploring BellBird.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl">
          {HELPFUL_DESTINATIONS.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className="group p-5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-[#1769FF]/60 transition-colors"
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-sm font-bold text-[#0A192F] dark:text-white group-hover:text-[#1769FF] transition-colors">
                  {item.label}
                </span>
                <ArrowRight
                  size={15}
                  className="text-slate-400 group-hover:text-[#1769FF] transition-colors"
                  aria-hidden="true"
                />
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">{item.note}</p>
            </Link>
          ))}
        </div>
      </div>
    </PublicPageLayout>
  );
}
