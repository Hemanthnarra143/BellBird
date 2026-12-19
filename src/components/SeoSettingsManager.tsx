import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Download,
  ExternalLink,
  Loader2,
  Pencil,
  RotateCcw,
  Save,
  Search,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { SeoIndexStatus, SeoPageRecord, SeoSectionGroup } from '../seo/seoCatalog';
import clsx from 'clsx';

interface SeoPagesApiResponse {
  origin: string;
  total: number;
  indexableCount: number;
  noIndexCount: number;
  customizedCount: number;
  pages: SeoPageRecord[];
}

type IndexFilter = 'all' | 'indexable' | 'noindex';

const SECTION_GROUPS: Array<'All' | SeoSectionGroup> = [
  'All',
  'Core Brand',
  'Features',
  'Legal & Policies',
  'Help Center',
  'Topic Hubs',
  'Dynamic Public Templates',
  'App & Member Utility',
];

const INDEX_STATUS_OPTIONS: SeoIndexStatus[] = [
  'Index, Follow',
  'Noindex, Nofollow',
  'Conditional (Quality & Privacy Gated)',
];

function escapeCsvCell(value: string | boolean): string {
  const str = String(value);
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export default function SeoSettingsManager() {
  const [pages, setPages] = useState<SeoPageRecord[]>([]);
  const [origin, setOrigin] = useState('https://bellbird.ai.studio');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [indexFilter, setIndexFilter] = useState<IndexFilter>('all');
  const [groupFilter, setGroupFilter] = useState<'All' | SeoSectionGroup>('All');

  const [editingPath, setEditingPath] = useState<string | null>(null);
  const [draft, setDraft] = useState<{
    urlSlug: string;
    parentPage: string;
    focusKeyword: string;
    titleTag: string;
    metaDescription: string;
    indexable: boolean;
    indexStatus: SeoIndexStatus;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [resettingAll, setResettingAll] = useState(false);

  const flashStatus = (msg: string) => {
    setStatusMsg(msg);
    window.setTimeout(() => {
      setStatusMsg((prev) => (prev === msg ? '' : prev));
    }, 3000);
  };

  const loadPages = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await apiFetch('/api/seo/pages');
      if (!res.ok) {
        throw new Error('Could not load page SEO settings.');
      }
      const data: SeoPagesApiResponse = await res.json();
      setOrigin(data.origin || 'https://bellbird.ai.studio');
      setPages(Array.isArray(data.pages) ? data.pages : []);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to load SEO settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPages();
  }, [loadPages]);

  const counts = useMemo(() => {
    const indexable = pages.filter((p) => p.indexable).length;
    const noIndex = pages.length - indexable;
    const customized = pages.filter((p) => p.isCustomized).length;
    return { total: pages.length, indexable, noIndex, customized };
  }, [pages]);

  const filteredPages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return pages.filter((p) => {
      if (indexFilter === 'indexable' && !p.indexable) return false;
      if (indexFilter === 'noindex' && p.indexable) return false;
      if (groupFilter !== 'All' && p.sectionGroup !== groupFilter) return false;
      if (!q) return true;
      return (
        p.pageUrl.toLowerCase().includes(q) ||
        p.urlSlug.toLowerCase().includes(q) ||
        p.parentPage.toLowerCase().includes(q) ||
        p.focusKeyword.toLowerCase().includes(q) ||
        p.titleTag.toLowerCase().includes(q) ||
        p.metaDescription.toLowerCase().includes(q) ||
        p.indexStatus.toLowerCase().includes(q)
      );
    });
  }, [pages, searchQuery, indexFilter, groupFilter]);

  const openEditor = (record: SeoPageRecord) => {
    setErrorMsg('');
    setEditingPath(record.path);
    setDraft({
      urlSlug: record.urlSlug,
      parentPage: record.parentPage,
      focusKeyword: record.focusKeyword,
      titleTag: record.titleTag,
      metaDescription: record.metaDescription,
      indexable: record.indexable,
      indexStatus: record.indexStatus,
    });
  };

  const closeEditor = () => {
    setEditingPath(null);
    setDraft(null);
  };

  const handleIndexableToggle = (nextIndexable: boolean) => {
    if (!draft) return;
    setDraft({
      ...draft,
      indexable: nextIndexable,
      indexStatus: nextIndexable
        ? draft.indexStatus === 'Noindex, Nofollow'
          ? 'Index, Follow'
          : draft.indexStatus
        : 'Noindex, Nofollow',
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPath || !draft) return;
    setSaving(true);
    setErrorMsg('');
    try {
      const res = await apiFetch('/api/seo/pages', {
        method: 'PUT',
        body: JSON.stringify({
          path: editingPath,
          ...draft,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Failed to save page SEO settings.');
      }
      setPages((prev) => prev.map((p) => (p.path === editingPath ? data.page : p)));
      closeEditor();
      flashStatus(`Saved SEO settings for ${editingPath}`);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to save SEO settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleResetSingle = async (targetPath: string) => {
    setSaving(true);
    setErrorMsg('');
    try {
      const res = await apiFetch('/api/seo/pages/reset', {
        method: 'POST',
        body: JSON.stringify({ path: targetPath }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Failed to reset page SEO settings.');
      }
      if (Array.isArray(data.pages)) {
        setPages(data.pages);
      }
      if (editingPath === targetPath) {
        closeEditor();
      }
      flashStatus(`Restored standard pattern for ${targetPath}`);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to reset page SEO settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleResetAll = async () => {
    setResettingAll(true);
    setErrorMsg('');
    try {
      const res = await apiFetch('/api/seo/pages/reset', {
        method: 'POST',
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Failed to reset all SEO settings.');
      }
      if (Array.isArray(data.pages)) {
        setPages(data.pages);
      }
      closeEditor();
      flashStatus('All pages restored to the standard SEO pattern');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to reset all SEO settings.');
    } finally {
      setResettingAll(false);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'Page URL',
      'URL slug',
      'Parent page (site hierarchy)',
      'Focus keyword',
      'Title tag',
      'Meta description',
      'Indexable',
      'Index status',
    ];
    const rows = filteredPages.map((p) => [
      p.pageUrl,
      p.urlSlug,
      p.parentPage,
      p.focusKeyword,
      p.titleTag,
      p.metaDescription,
      p.indexable ? 'Yes' : 'No',
      p.indexStatus,
    ]);
    const csv = [
      headers.map(escapeCsvCell).join(','),
      ...rows.map((r) => r.map(escapeCsvCell).join(',')),
    ].join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bellbird-page-seo-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    flashStatus('Exported page SEO registry CSV');
  };

  const editingRecord = editingPath ? pages.find((p) => p.path === editingPath) || null : null;

  return (
    <div className="space-y-6">
      {/* Header & Actions */}
      <section className="border-b border-slate-200 dark:border-slate-800 pb-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <h2 className="text-base font-bold text-[#0A192F] dark:text-white">
              Site-wide Page SEO Registry
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Every BellBird route follows the standardized 8-field SEO architecture: Page URL, URL slug, Parent page (site hierarchy), Focus keyword, Title tag, Meta description, Indexable, and Index status. Changes sync directly to server-rendered HTML and XML sitemaps for{' '}
              <span className="font-mono text-[#0A192F] dark:text-slate-200">{origin}</span>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={loading || filteredPages.length === 0}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-900 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download size={14} aria-hidden="true" />
              <span>Export CSV</span>
            </button>
            {counts.customized > 0 && (
              <button
                type="button"
                onClick={handleResetAll}
                disabled={resettingAll}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-900 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <RotateCcw size={14} aria-hidden="true" />
                <span>{resettingAll ? 'Resetting...' : 'Reset all to standard'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Summary Metrics — clean hairline strip with tabular figures */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800/80">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Total pages</p>
            <p className="text-lg font-bold font-mono tabular-nums text-[#0A192F] dark:text-white mt-0.5">
              {counts.total}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Indexable</p>
            <p className="text-lg font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-0.5">
              {counts.indexable}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Noindex (private/app)</p>
            <p className="text-lg font-bold font-mono tabular-nums text-slate-700 dark:text-slate-300 mt-0.5">
              {counts.noIndex}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Custom overrides</p>
            <p className="text-lg font-bold font-mono tabular-nums text-[#1769FF] mt-0.5">
              {counts.customized}
            </p>
          </div>
        </div>
      </section>

      {statusMsg && (
        <div
          role="status"
          className="px-4 py-2.5 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/40 text-xs font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-2"
        >
          <Check size={14} aria-hidden="true" />
          <span>{statusMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="px-4 py-2.5 rounded-lg border border-red-200 dark:border-red-900 bg-red-50/70 dark:bg-red-950/40 text-xs font-semibold text-red-700 dark:text-red-300"
        >
          {errorMsg}
        </div>
      )}

      {/* Search & Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="relative flex-1 min-w-0">
          <Search
            size={15}
            aria-hidden="true"
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter by Page URL, slug, parent page, focus keyword, title, or status..."
            aria-label="Search page SEO registry"
            className="w-full min-h-[40px] pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1769FF]/30 focus:border-[#1769FF]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'indexable', label: 'Indexable' },
                { id: 'noindex', label: 'Noindex' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setIndexFilter(opt.id)}
                className={clsx(
                  'min-h-[34px] px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0',
                  indexFilter === opt.id
                    ? 'bg-white dark:bg-slate-800 text-[#0A192F] dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter by site section"
            value={groupFilter}
            onChange={(e) => setGroupFilter(e.target.value as 'All' | SeoSectionGroup)}
            className="min-h-[40px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer"
          >
            {SECTION_GROUPS.map((g) => (
              <option key={g} value={g}>
                {g === 'All' ? 'All sections' : g}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Inline Editor Panel (when a page is selected) */}
      {editingRecord && draft && (
        <form
          onSubmit={handleSave}
          className="rounded-xl border border-[#1769FF]/40 bg-slate-50/70 dark:bg-slate-900/70 p-4 sm:p-5 space-y-5"
        >
          <div className="flex items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
            <div>
              <h3 className="text-sm font-bold text-[#0A192F] dark:text-white">
                Edit Page SEO — <span className="font-mono">{editingRecord.path}</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {editingRecord.sectionGroup} · Updates apply immediately to SSR HTML and XML sitemaps.
              </p>
            </div>
            <button
              type="button"
              onClick={closeEditor}
              aria-label="Close SEO editor"
              className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>

          {/* Live Search Result Preview */}
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-3.5 space-y-1">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Search snippet preview · {draft.indexStatus}
            </p>
            <p className="text-xs font-mono text-slate-600 dark:text-slate-400 truncate">
              {editingRecord.pageUrl}
            </p>
            <p className="text-base font-semibold text-[#1769FF] dark:text-blue-400 leading-snug">
              {draft.titleTag || 'Untitled Page'}
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {draft.metaDescription}
            </p>
          </div>

          {/* 8-Field Form Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                1. Page URL
              </label>
              <input
                type="text"
                readOnly
                value={editingRecord.pageUrl}
                className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900/80 text-xs font-mono text-slate-600 dark:text-slate-400"
              />
            </div>

            <div>
              <label
                htmlFor="seo-url-slug"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                2. URL slug
              </label>
              <input
                id="seo-url-slug"
                type="text"
                required
                value={draft.urlSlug}
                onChange={(e) => setDraft({ ...draft, urlSlug: e.target.value })}
                className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="seo-parent-page"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                3. Parent page (site hierarchy)
              </label>
              <input
                id="seo-parent-page"
                type="text"
                required
                value={draft.parentPage}
                onChange={(e) => setDraft({ ...draft, parentPage: e.target.value })}
                className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="seo-focus-keyword"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                4. Focus keyword
              </label>
              <input
                id="seo-focus-keyword"
                type="text"
                required
                value={draft.focusKeyword}
                onChange={(e) => setDraft({ ...draft, focusKeyword: e.target.value })}
                className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="md:col-span-2">
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor="seo-title-tag"
                  className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  5. Title tag
                </label>
                <span
                  className={clsx(
                    'text-[11px] font-mono tabular-nums',
                    draft.titleTag.length > 60
                      ? 'text-amber-700 dark:text-amber-400 font-semibold'
                      : 'text-slate-500 dark:text-slate-400'
                  )}
                >
                  {draft.titleTag.length} / 60 chars
                </span>
              </div>
              <input
                id="seo-title-tag"
                type="text"
                required
                minLength={10}
                maxLength={90}
                value={draft.titleTag}
                onChange={(e) => setDraft({ ...draft, titleTag: e.target.value })}
                className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="md:col-span-2">
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor="seo-meta-desc"
                  className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  6. Meta description
                </label>
                <span
                  className={clsx(
                    'text-[11px] font-mono tabular-nums',
                    draft.metaDescription.length > 160
                      ? 'text-amber-700 dark:text-amber-400 font-semibold'
                      : 'text-slate-500 dark:text-slate-400'
                  )}
                >
                  {draft.metaDescription.length} / 160 chars
                </span>
              </div>
              <textarea
                id="seo-meta-desc"
                rows={3}
                required
                minLength={30}
                maxLength={200}
                value={draft.metaDescription}
                onChange={(e) => setDraft({ ...draft, metaDescription: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 leading-relaxed"
              />
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                7. Indexable
              </span>
              <div className="flex items-center gap-3 min-h-[40px]">
                <button
                  type="button"
                  role="switch"
                  aria-checked={draft.indexable}
                  onClick={() => handleIndexableToggle(!draft.indexable)}
                  className={clsx(
                    'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer',
                    draft.indexable ? 'bg-[#1769FF]' : 'bg-slate-300 dark:bg-slate-700'
                  )}
                >
                  <span
                    className={clsx(
                      'inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform',
                      draft.indexable ? 'translate-x-6' : 'translate-x-1'
                    )}
                  />
                </button>
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  {draft.indexable ? 'Yes — Allow search indexing' : 'No — Exclude from search'}
                </span>
              </div>
            </div>

            <div>
              <label
                htmlFor="seo-index-status"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                8. Index status
              </label>
              <select
                id="seo-index-status"
                value={draft.indexStatus}
                onChange={(e) => {
                  const nextStatus = e.target.value as SeoIndexStatus;
                  setDraft({
                    ...draft,
                    indexStatus: nextStatus,
                    indexable: nextStatus !== 'Noindex, Nofollow',
                  });
                }}
                className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 cursor-pointer"
              >
                {INDEX_STATUS_OPTIONS.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div>
              {editingRecord.isCustomized && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleResetSingle(editingRecord.path)}
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  <RotateCcw size={13} aria-hidden="true" />
                  <span>Restore standard pattern</span>
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={closeEditor}
                className="min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1769FF] hover:bg-blue-600 text-white text-xs font-bold disabled:opacity-60 transition-colors cursor-pointer"
              >
                {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                <span>Save page SEO</span>
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Registry List — Follows Exact 8-Field Pattern */}
      {loading ? (
        <div className="py-14 flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <Loader2 size={16} className="animate-spin text-[#1769FF]" />
          <span>Loading BellBird page SEO registry...</span>
        </div>
      ) : filteredPages.length === 0 ? (
        <div className="py-12 text-center border border-slate-200 dark:border-slate-800 rounded-xl space-y-2">
          <p className="text-sm font-semibold text-[#0A192F] dark:text-white">
            No pages match your current filter
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Clear your search or reset the section filter to view all {pages.length} BellBird routes.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setIndexFilter('all');
              setGroupFilter('All');
            }}
            className="mt-2 min-h-[40px] px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-900 cursor-pointer"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-200 dark:divide-slate-800 overflow-hidden bg-white dark:bg-slate-950">
          {filteredPages.map((record) => {
            const titleOver = record.titleTag.length > 60;
            const descOver = record.metaDescription.length > 160;
            const isEditing = editingPath === record.path;

            return (
              <article
                key={record.path}
                className={clsx(
                  'p-4 sm:p-5 transition-colors',
                  isEditing
                    ? 'bg-blue-50/40 dark:bg-blue-950/20'
                    : 'hover:bg-slate-50/70 dark:hover:bg-slate-900/40'
                )}
              >
                {/* Top row: Path + Hierarchy + Actions */}
                <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800/80">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-semibold text-[#0A192F] dark:text-slate-200">
                        {record.sectionGroup}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        Parent page: <strong className="font-semibold text-slate-700 dark:text-slate-300">{record.parentPage}</strong>
                      </span>
                      {record.isCustomized && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[#1769FF]">Customized</span>
                        </>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-mono font-bold text-[#0A192F] dark:text-white break-all">
                        {record.pageUrl}
                      </span>
                      {!record.isDynamicTemplate && record.indexable && (
                        <a
                          href={record.path}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`Open ${record.path} in new tab`}
                          className="text-slate-400 hover:text-[#1769FF] transition-colors"
                        >
                          <ExternalLink size={13} />
                        </a>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => openEditor(record)}
                    className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#1769FF] hover:text-[#1769FF] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Pencil size={13} aria-hidden="true" />
                    <span>Edit SEO</span>
                  </button>
                </div>

                {/* Structured 8-field grid */}
                <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-3 pt-3 text-xs">
                  <div>
                    <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      URL slug
                    </dt>
                    <dd className="font-mono text-slate-900 dark:text-slate-100 mt-0.5 break-all">
                      {record.urlSlug}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Parent page (site hierarchy)
                    </dt>
                    <dd className="text-slate-900 dark:text-slate-100 mt-0.5">
                      {record.parentPage}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Focus keyword
                    </dt>
                    <dd className="font-semibold text-[#0A192F] dark:text-white mt-0.5">
                      {record.focusKeyword}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Indexable · Index status
                    </dt>
                    <dd className="mt-0.5 flex flex-wrap items-center gap-x-1.5">
                      <span
                        className={clsx(
                          'font-bold',
                          record.indexable
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-slate-600 dark:text-slate-400'
                        )}
                      >
                        {record.indexable ? 'Yes' : 'No'}
                      </span>
                      <span aria-hidden="true" className="text-slate-400">
                        ·
                      </span>
                      <span className="text-slate-800 dark:text-slate-200">{record.indexStatus}</span>
                    </dd>
                  </div>

                  <div className="sm:col-span-2">
                    <dt className="flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      <span>Title tag</span>
                      <span
                        className={clsx(
                          'font-mono tabular-nums',
                          titleOver ? 'text-amber-700 dark:text-amber-400 font-semibold' : ''
                        )}
                      >
                        {record.titleTag.length} chars
                      </span>
                    </dt>
                    <dd className="font-semibold text-[#0A192F] dark:text-white mt-0.5 leading-snug">
                      {record.titleTag}
                    </dd>
                  </div>

                  <div className="sm:col-span-2">
                    <dt className="flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      <span>Meta description</span>
                      <span
                        className={clsx(
                          'font-mono tabular-nums',
                          descOver ? 'text-amber-700 dark:text-amber-400 font-semibold' : ''
                        )}
                      >
                        {record.metaDescription.length} chars
                      </span>
                    </dt>
                    <dd className="text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                      {record.metaDescription}
                    </dd>
                  </div>
                </dl>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
