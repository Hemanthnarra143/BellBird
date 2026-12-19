import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, Check, Download, Globe, ShieldCheck, Smartphone } from 'lucide-react';
import { Breadcrumbs, PublicPageLayout } from '../components/PublicChrome';
import { useSeo } from '../hooks/useSeo';
import { trackSeoEvent } from '../lib/seoAnalytics';
import {
  PLAY_STORE_ASO,
  SITE_NAME,
  findStaticSeoPage,
  type SeoStaticPage,
} from '../seo/seoCatalog';
import NotFound from './NotFound';

interface BundleInfo {
  available: boolean;
  filename: string;
  packageName: string;
  versionName: string;
  versionCode: number;
  targetSdk: number;
  minSdk: number;
  sizeBytes: number;
  downloadUrl: string;
}

export default function SeoMarketingPages({ forcedPath }: { forcedPath?: string }) {
  const { pathname } = useLocation();
  const targetPath = forcedPath || pathname;
  const page: SeoStaticPage | undefined = findStaticSeoPage(targetPath);

  const [bundleInfo, setBundleInfo] = useState<BundleInfo | null>(null);

  useEffect(() => {
    if (!page) return;
    trackSeoEvent('organic_landing_view', { source: page.slug });
  }, [page?.path]);

  useEffect(() => {
    if (page?.path !== '/download') return;
    let cancelled = false;
    fetch('/api/play-bundle/info')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data) setBundleInfo(data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [page?.path]);

  const jsonLd = useMemo(() => {
    if (!page || typeof window === 'undefined') return null;
    const origin = window.location.origin;
    const canonical = `${origin}${page.path}`;
    const graph: Array<Record<string, unknown>> = [
      {
        '@type': 'WebPage',
        name: page.h1,
        description: page.description,
        url: canonical,
        dateModified: page.updatedAt,
        isPartOf: { '@type': 'WebSite', name: SITE_NAME, url: `${origin}/` },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: page.breadcrumbs.map((b, idx) => {
          const entry: Record<string, unknown> = {
            '@type': 'ListItem',
            position: idx + 1,
            name: b.name,
          };
          if (idx < page.breadcrumbs.length - 1) {
            entry.item = `${origin}${b.path}`;
          }
          return entry;
        }),
      },
    ];

    if (page.path === '/download') {
      graph.push({
        '@type': 'SoftwareApplication',
        name: PLAY_STORE_ASO.appName,
        applicationCategory: 'SocialNetworkingApplication',
        operatingSystem: 'Android 7.0+, iOS, Web',
        softwareVersion: bundleInfo?.versionName || PLAY_STORE_ASO.versionName,
        description: PLAY_STORE_ASO.shortDescription,
        url: canonical,
        downloadUrl: `${origin}${bundleInfo?.downloadUrl || PLAY_STORE_ASO.downloadPath}`,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      });
    }

    return { '@context': 'https://schema.org', '@graph': graph };
  }, [page, bundleInfo]);

  useSeo({
    enabled: Boolean(page),
    title: page?.title || 'BellBird',
    description: page?.description || '',
    canonicalPath: page?.path || '/',
    ogType: 'website',
    imageAlt: page ? `${page.h1} — ${SITE_NAME}` : SITE_NAME,
    jsonLd,
  });

  if (!page) {
    return <NotFound />;
  }

  const isDownload = page.path === '/download';
  const versionName = bundleInfo?.versionName || PLAY_STORE_ASO.versionName;
  const versionCode = bundleInfo?.versionCode || PLAY_STORE_ASO.versionCode;
  const minSdk = bundleInfo?.minSdk || PLAY_STORE_ASO.minSdk;
  const targetSdk = bundleInfo?.targetSdk || PLAY_STORE_ASO.targetSdk;
  const sizeMb =
    bundleInfo && bundleInfo.sizeBytes > 0
      ? `${(bundleInfo.sizeBytes / (1024 * 1024)).toFixed(1)} MB`
      : '4.0 MB';

  return (
    <PublicPageLayout>
      <Breadcrumbs items={page.breadcrumbs} />

      <header className="pb-10 border-b border-slate-200 dark:border-slate-800">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#1769FF] mb-3">
          {page.kicker}
        </p>
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#0A192F] dark:text-white leading-[1.1] text-balance mb-5">
          {page.h1}
        </h1>
        <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
          {page.summary}
        </p>
        <div className="mt-7 flex flex-wrap items-center gap-4">
          <Link
            to={page.ctaPath}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#1769FF] hover:bg-blue-600 text-white text-sm font-semibold transition-colors"
          >
            {page.ctaLabel}
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Updated {page.updatedAt}
          </span>
        </div>
      </header>

      {isDownload && (
        <section
          aria-label="Platform install options"
          className="py-10 border-b border-slate-200 dark:border-slate-800"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 flex flex-col justify-between">
              <div>
                <Smartphone size={20} className="text-[#1769FF] mb-3" aria-hidden="true" />
                <h2 className="text-base font-bold text-[#0A192F] dark:text-white mb-1.5">
                  Android Release Bundle
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums mb-3">
                  {PLAY_STORE_ASO.packageName} · v{versionName} ({versionCode}) · API {minSdk}–{targetSdk} · {sizeMb}
                </p>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-5">
                  Signed Trusted Web Activity App Bundle ready for Google Play Console with verified Digital Asset Links.
                </p>
              </div>
              <a
                href={bundleInfo?.downloadUrl || PLAY_STORE_ASO.downloadPath}
                download="BellBird-release.aab"
                onClick={() => trackSeoEvent('app_store_click', { target: 'android_aab' })}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#1769FF] hover:bg-blue-600 text-white text-xs font-semibold transition-colors"
              >
                <Download size={14} aria-hidden="true" />
                Download Android .aab
              </a>
            </div>

            <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 flex flex-col justify-between">
              <div>
                <ShieldCheck size={20} className="text-[#1769FF] mb-3" aria-hidden="true" />
                <h2 className="text-base font-bold text-[#0A192F] dark:text-white mb-1.5">
                  iPhone &amp; iPad (iOS)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
                  Safari Home Screen Web App
                </p>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-5">
                  Open BellBird in Safari, tap the Share menu, and select Add to Home Screen for full-screen mobile navigation.
                </p>
              </div>
              <Link
                to="/auth"
                onClick={() => trackSeoEvent('app_store_click', { target: 'ios_pwa' })}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:border-[#1769FF] text-slate-800 dark:text-slate-200 text-xs font-semibold transition-colors"
              >
                Launch on iOS Safari
              </Link>
            </div>

            <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 flex flex-col justify-between">
              <div>
                <Globe size={20} className="text-[#1769FF] mb-3" aria-hidden="true" />
                <h2 className="text-base font-bold text-[#0A192F] dark:text-white mb-1.5">
                  Desktop Web App
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
                  Chrome · Edge · Safari · Firefox
                </p>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-5">
                  Use BellBird instantly in any modern browser or install via your browser address bar for a dedicated window.
                </p>
              </div>
              <Link
                to="/auth"
                onClick={() => trackSeoEvent('app_store_click', { target: 'desktop_web' })}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:border-[#1769FF] text-slate-800 dark:text-slate-200 text-xs font-semibold transition-colors"
              >
                Open Web App
              </Link>
            </div>
          </div>
        </section>
      )}

      <div className="divide-y divide-slate-200/80 dark:divide-slate-800/80">
        {page.sections.map((section) => (
          <section key={section.heading} className="py-9">
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0A192F] dark:text-white mb-3">
              {section.heading}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-3xl">
              {section.body}
            </p>
            {section.bullets && section.bullets.length > 0 && (
              <ul className="mt-4 space-y-2.5 max-w-3xl">
                {section.bullets.map((bullet) => (
                  <li
                    key={bullet}
                    className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300"
                  >
                    <Check size={16} className="text-[#1769FF] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>

      {page.relatedLinks.length > 0 && (
        <section
          aria-label="Related pages"
          className="pt-10 border-t border-slate-200 dark:border-slate-800"
        >
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-5">
            Continue exploring
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {page.relatedLinks.map((item) => (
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
                    className="text-slate-400 group-hover:text-[#1769FF] transition-colors shrink-0"
                    aria-hidden="true"
                  />
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {item.note}
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </PublicPageLayout>
  );
}
