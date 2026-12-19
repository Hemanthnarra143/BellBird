import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Search } from 'lucide-react';
import { Breadcrumbs, PublicPageLayout } from '../components/PublicChrome';
import { useSeo } from '../hooks/useSeo';
import { trackSeoEvent } from '../lib/seoAnalytics';
import {
  HELP_ARTICLES,
  SITE_NAME,
  STATIC_SEO_PAGES,
  findHelpArticle,
  findPageSeoRecord,
  type HelpArticle,
} from '../seo/seoCatalog';
import NotFound from './NotFound';

const CATEGORIES: Array<'All' | HelpArticle['category']> = [
  'All',
  'Onboarding',
  'Features',
  'Safety & Privacy',
  'Support',
];

function resolveLinkLabel(path: string): string {
  const article = HELP_ARTICLES.find((a) => a.path === path);
  if (article) return article.h1;
  const page = STATIC_SEO_PAGES.find((p) => p.path === path);
  if (page) return page.h1;
  if (path.startsWith('/topics/')) return `Explore #${path.replace('/topics/', '')}`;
  if (path.startsWith('/policies')) return 'Full Community Guidelines & Legal Policies';
  return path;
}

function HelpHub() {
  const [selectedCategory, setSelectedCategory] = useState<'All' | HelpArticle['category']>('All');
  const [query, setQuery] = useState('');

  useEffect(() => {
    trackSeoEvent('organic_landing_view', { source: 'help_hub' });
  }, []);

  const jsonLd = useMemo(() => {
    if (typeof window === 'undefined') return null;
    const origin = window.location.origin;
    return {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'CollectionPage',
          name: 'BellBird Help Center',
          description: 'Step-by-step BellBird guides on accounts, privacy, publishing, and safety.',
          url: `${origin}/help`,
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
            { '@type': 'ListItem', position: 2, name: 'Help Center' },
          ],
        },
      ],
    };
  }, []);

  const helpHubSeo = findPageSeoRecord('/help');

  useSeo({
    title: helpHubSeo?.titleTag || 'BellBird Help Center | Guides, Privacy & Troubleshooting',
    description:
      helpHubSeo?.metaDescription ||
      'Browse the BellBird help center for step-by-step guides on creating an account, publishing posts, managing privacy, safety controls, and troubleshooting.',
    canonicalPath: '/help',
    ogType: 'website',
    imageAlt: 'BellBird Help Center',
    jsonLd,
  });

  const filtered = HELP_ARTICLES.filter((article) => {
    if (selectedCategory !== 'All' && article.category !== selectedCategory) return false;
    if (!query.trim()) return true;
    const q = query.trim().toLowerCase();
    return (
      article.h1.toLowerCase().includes(q) ||
      article.shortAnswer.toLowerCase().includes(q) ||
      article.category.toLowerCase().includes(q)
    );
  });

  return (
    <PublicPageLayout>
      <Breadcrumbs items={[{ name: 'Home', path: '/' }, { name: 'Help Center', path: '/help' }]} />

      <header className="pb-8 border-b border-slate-200 dark:border-slate-800">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#1769FF] mb-3">
          BellBird Help Center
        </p>
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#0A192F] dark:text-white leading-[1.1] text-balance mb-4">
          Practical guides for using BellBird
        </h1>
        <p className="text-base text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
          Clear, product-specific walkthroughs covering onboarding, publishing posts with alt text, account privacy, blocking and muting, and troubleshooting.
        </p>

        <div className="mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter help guides..."
              aria-label="Filter help guides"
              className="w-full pl-10 pr-4 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1769FF]"
            />
          </div>

          <div role="tablist" aria-label="Help categories" className="flex flex-wrap items-center gap-2">
            {CATEGORIES.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#0A192F] dark:bg-white text-white dark:text-[#0A192F]'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      <section aria-label="Help guides" className="divide-y divide-slate-200/80 dark:divide-slate-800/80">
        {filtered.length === 0 ? (
          <div className="py-12 text-center">
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-3">
              No guides matched "{query}".
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setSelectedCategory('All');
              }}
              className="text-sm font-semibold text-[#1769FF] hover:underline cursor-pointer"
            >
              Show all guides
            </button>
          </div>
        ) : (
          filtered.map((article) => (
            <article key={article.slug} className="py-7">
              <Link to={article.path} className="group block">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums mb-1.5">
                  {article.category} · {article.readMinutes} min read · Updated {article.updatedAt}
                </p>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 className="text-lg sm:text-xl font-bold text-[#0A192F] dark:text-white group-hover:text-[#1769FF] transition-colors mb-2">
                      {article.h1}
                    </h2>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                      {article.shortAnswer}
                    </p>
                  </div>
                  <ArrowRight
                    size={18}
                    className="text-slate-400 group-hover:text-[#1769FF] transition-colors shrink-0 mt-1"
                    aria-hidden="true"
                  />
                </div>
              </Link>
            </article>
          ))
        )}
      </section>
    </PublicPageLayout>
  );
}

function HelpArticleView({ article }: { article: HelpArticle }) {
  useEffect(() => {
    trackSeoEvent('organic_landing_view', { source: `help_${article.slug}` });
  }, [article.slug]);

  const jsonLd = useMemo(() => {
    if (typeof window === 'undefined') return null;
    const origin = window.location.origin;
    return {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Article',
          headline: article.h1,
          description: article.description,
          datePublished: article.updatedAt,
          dateModified: article.updatedAt,
          url: `${origin}${article.path}`,
          author: { '@type': 'Organization', name: article.reviewer },
          publisher: {
            '@type': 'Organization',
            name: SITE_NAME,
            url: `${origin}/`,
            logo: { '@type': 'ImageObject', url: `${origin}/icons/icon-512.png` },
          },
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
            { '@type': 'ListItem', position: 2, name: 'Help Center', item: `${origin}/help` },
            { '@type': 'ListItem', position: 3, name: article.h1 },
          ],
        },
      ],
    };
  }, [article]);

  useSeo({
    title: article.title,
    description: article.description,
    canonicalPath: article.path,
    ogType: 'article',
    imageAlt: `${article.h1} — ${SITE_NAME} Help Center`,
    jsonLd,
  });

  return (
    <PublicPageLayout>
      <Breadcrumbs
        items={[
          { name: 'Home', path: '/' },
          { name: 'Help Center', path: '/help' },
          { name: article.h1, path: article.path },
        ]}
      />

      <article>
        <header className="pb-8 border-b border-slate-200 dark:border-slate-800">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums mb-3">
            {article.category} · {article.readMinutes} min read · Reviewed by {article.reviewer} · Updated {article.updatedAt}
          </p>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0A192F] dark:text-white leading-[1.15] text-balance mb-5">
            {article.h1}
          </h1>
          <div className="p-5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800">
            <p className="text-xs font-bold uppercase tracking-wider text-[#1769FF] mb-1.5">
              Quick answer
            </p>
            <p className="text-sm sm:text-base text-slate-700 dark:text-slate-200 leading-relaxed">
              {article.shortAnswer}
            </p>
          </div>
        </header>

        <div className="divide-y divide-slate-200/80 dark:divide-slate-800/80">
          {article.steps.map((step) => (
            <section key={step.title} className="py-7">
              <h2 className="text-lg sm:text-xl font-bold text-[#0A192F] dark:text-white mb-2.5">
                {step.title}
              </h2>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-3xl">
                {step.body}
              </p>
            </section>
          ))}
        </div>

        <section
          aria-label="Related guides and pages"
          className="pt-8 border-t border-slate-200 dark:border-slate-800"
        >
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-4">
            Related guides
          </h2>
          <ul className="space-y-2.5">
            {article.relatedPaths.map((relPath) => (
              <li key={relPath}>
                <Link
                  to={relPath}
                  className="inline-flex items-center gap-2 text-sm font-semibold text-[#1769FF] hover:underline"
                >
                  <span>{resolveLinkLabel(relPath)}</span>
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>

          <div className="mt-8 pt-6 border-t border-slate-200/80 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-4">
            <Link
              to="/help"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-[#1769FF]"
            >
              <ArrowLeft size={15} aria-hidden="true" />
              All Help Center guides
            </Link>
            <Link
              to="/auth"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1769FF] hover:bg-blue-600 text-white text-xs font-semibold transition-colors"
            >
              Sign in to BellBird
            </Link>
          </div>
        </section>
      </article>
    </PublicPageLayout>
  );
}

export default function HelpCenter() {
  const { slug } = useParams<{ slug?: string }>();
  if (!slug) {
    return <HelpHub />;
  }
  const article = findHelpArticle(slug);
  if (!article) {
    return <NotFound />;
  }
  return <HelpArticleView article={article} />;
}
