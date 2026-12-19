import React, { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { signOut } from 'firebase/auth';
import { formatDistanceToNow } from 'date-fns';
import {
  Shield,
  Bell,
  Eye,
  Monitor,
  Database,
  Lock,
  Plus,
  Trash2,
  Download,
  Loader2,
  Check,
  AlertTriangle,
  Sun,
  Moon,
  LogOut,
  VolumeX,
  Ban,
  Scale,
  FileText,
  ChevronRight,
  Globe,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { auth } from '../lib/firebase';
import { useAuthStore } from '../store/useStore';
import { applyAccessibilityPrefs } from '../utils/accessibility';
import { safeAvatarSrc } from '../utils/avatarFallback';
import LegalDocumentViewer from '../components/LegalDocumentViewer';
import SeoSettingsManager from '../components/SeoSettingsManager';
import clsx from 'clsx';

type SectionId =
  | 'privacy'
  | 'notifications'
  | 'accessibility'
  | 'sessions'
  | 'data'
  | 'seo'
  | 'terms'
  | 'privacy-policy';

const VALID_SECTIONS: SectionId[] = [
  'privacy',
  'notifications',
  'accessibility',
  'sessions',
  'data',
  'seo',
  'terms',
  'privacy-policy',
];

interface SettingsPayload {
  theme: string;
  language: string;
  locale: string;
  timezone: string;
  isPrivate: boolean;
  privacy: {
    discoverable: boolean;
    messageRequests: 'everyone' | 'followers' | 'none';
    whoCanReply: 'everyone' | 'followers' | 'mentioned';
    allowMentions: boolean;
    showPresence: boolean;
  };
  notifications: {
    likes: boolean;
    replies: boolean;
    reposts: boolean;
    quotes: boolean;
    follows: boolean;
    mentions: boolean;
    messages: boolean;
    quietHoursEnabled: boolean;
    quietHoursStart: string;
    quietHoursEnd: string;
  };
  accessibility: {
    reducedMotion: boolean;
    highContrast: boolean;
    fontScale: 'default' | 'large';
  };
}

interface MutedKeywordItem {
  id: string;
  keyword: string;
  expiresAt: string | null;
  createdAt: string;
}

interface SessionItem {
  id: string;
  device: string;
  isCurrent: boolean;
  lastSeenAt: string;
  expiresAt: string;
  createdAt: string;
}

interface DataRequestItem {
  id: string;
  requestType: string;
  status: string;
  createdAt: string;
  completedAt?: string | null;
}

interface BlockItem {
  muteOnly: boolean;
  createdAt: string;
  user: {
    id: string;
    name: string;
    username: string;
    avatar: string;
  } | null;
}

const LOCALE_OPTIONS = [
  { value: 'en-US', label: 'English (United States)' },
  { value: 'en-GB', label: 'English (United Kingdom)' },
  { value: 'es-ES', label: 'Español (España)' },
  { value: 'fr-FR', label: 'Français (France)' },
  { value: 'de-DE', label: 'Deutsch (Deutschland)' },
  { value: 'pt-BR', label: 'Português (Brasil)' },
  { value: 'ja-JP', label: '日本語 (日本)' },
  { value: 'ko-KR', label: '한국어 (대한민국)' },
];

const TIMEZONE_OPTIONS = [
  'UTC',
  'America/Los_Angeles',
  'America/Denver',
  'America/Chicago',
  'America/New_York',
  'Europe/London',
  'Europe/Berlin',
  'Asia/Tokyo',
  'Asia/Singapore',
  'Australia/Sydney',
];

function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-3.5 border-b border-slate-100 dark:border-slate-800/80 last:border-b-0">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-[#0A192F] dark:text-white">{label}</p>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={clsx(
          'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1769FF]',
          checked ? 'bg-[#1769FF]' : 'bg-slate-300 dark:bg-slate-700'
        )}
      >
        <span
          className={clsx(
            'inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform',
            checked ? 'translate-x-6' : 'translate-x-1'
          )}
        />
      </button>
    </div>
  );
}

export default function Settings({ initialSection }: { initialSection?: SectionId } = {}) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const theme = useAuthStore((s) => s.theme);
  const setTheme = useAuthStore((s) => s.setTheme);
  const updateUser = useAuthStore((s) => s.updateUser);
  const logout = useAuthStore((s) => s.logout);

  const queryTab = searchParams.get('tab') as SectionId | null;
  const resolvedInitial: SectionId =
    initialSection && VALID_SECTIONS.includes(initialSection)
      ? initialSection
      : queryTab && VALID_SECTIONS.includes(queryTab)
      ? queryTab
      : 'privacy';

  const [section, setSection] = useState<SectionId>(resolvedInitial);

  useEffect(() => {
    if (initialSection && VALID_SECTIONS.includes(initialSection)) {
      setSection(initialSection);
    } else if (queryTab && VALID_SECTIONS.includes(queryTab)) {
      setSection(queryTab);
    }
  }, [initialSection, queryTab]);

  const handleSelectSection = (next: SectionId) => {
    setSection(next);
    if (next === 'seo') {
      navigate('/settings/seo');
    } else if (next === 'terms') {
      navigate('/settings/terms');
    } else if (next === 'privacy-policy') {
      navigate('/settings/privacy-policy');
    } else {
      navigate(`/settings?tab=${next}`);
    }
  };
  const [settings, setSettings] = useState<SettingsPayload | null>(null);
  const [keywords, setKeywords] = useState<MutedKeywordItem[]>([]);
  const [blocks, setBlocks] = useState<BlockItem[]>([]);
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [dataRequests, setDataRequests] = useState<DataRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingMsg, setSavingMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Add muted keyword form
  const [newKeyword, setNewKeyword] = useState('');
  const [keywordDuration, setKeywordDuration] = useState<number>(0);
  const [addingKeyword, setAddingKeyword] = useState(false);

  // Data export / account actions
  const [exporting, setExporting] = useState(false);
  const [confirmDeactivate, setConfirmDeactivate] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [submittingLifecycle, setSubmittingLifecycle] = useState(false);

  const flashSaved = (msg = 'Preferences saved') => {
    setSavingMsg(msg);
    setErrorMsg(null);
    setTimeout(() => setSavingMsg(null), 2400);
  };

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [sRes, kRes, bRes, sessRes, drRes] = await Promise.all([
        apiFetch('/api/me/settings'),
        apiFetch('/api/mutes/keywords'),
        apiFetch('/api/blocks'),
        apiFetch('/api/auth/sessions'),
        apiFetch('/api/me/data-requests'),
      ]);

      if (sRes.ok) {
        const sData: SettingsPayload = await sRes.json();
        setSettings(sData);
        applyAccessibilityPrefs(sData.accessibility);
      }
      if (kRes.ok) {
        const kData = await kRes.json();
        setKeywords(Array.isArray(kData) ? kData : []);
      }
      if (bRes.ok) {
        const bData = await bRes.json();
        setBlocks(Array.isArray(bData) ? bData : []);
      }
      if (sessRes.ok) {
        const sessData = await sessRes.json();
        setSessions(Array.isArray(sessData) ? sessData : []);
      }
      if (drRes.ok) {
        const drData = await drRes.json();
        setDataRequests(Array.isArray(drData) ? drData : []);
      }
    } catch {
      setErrorMsg('Could not load settings. Please refresh.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const patchSettings = async (patch: Record<string, unknown>, toast = 'Settings saved') => {
    setErrorMsg(null);
    try {
      const res = await apiFetch('/api/me/settings', {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || 'Could not update settings.');
      }
      const updated: SettingsPayload = await res.json();
      setSettings(updated);
      applyAccessibilityPrefs(updated.accessibility);
      if (typeof patch.isPrivate === 'boolean') {
        updateUser({ isPrivate: updated.isPrivate });
      }
      flashSaved(toast);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to save changes.');
    }
  };

  const handleAddKeyword = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newKeyword.trim();
    if (!cleaned || addingKeyword) return;
    setAddingKeyword(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch('/api/mutes/keywords', {
        method: 'POST',
        body: JSON.stringify({
          keyword: cleaned,
          ...(keywordDuration > 0 ? { durationHours: keywordDuration } : {}),
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || 'Failed to add muted word.');
      }
      const created: MutedKeywordItem = await res.json();
      setKeywords((prev) => [created, ...prev]);
      setNewKeyword('');
      flashSaved(`Muted "${created.keyword}"`);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not mute keyword.');
    } finally {
      setAddingKeyword(false);
    }
  };

  const handleDeleteKeyword = async (id: string) => {
    const res = await apiFetch(`/api/mutes/keywords/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setKeywords((prev) => prev.filter((k) => k.id !== id));
      flashSaved('Muted keyword removed');
    }
  };

  const handleUnblockOrUnmute = async (item: BlockItem) => {
    if (!item.user) return;
    const endpoint = item.muteOnly
      ? `/api/users/${item.user.id}/mute`
      : `/api/users/${item.user.id}/block`;
    const res = await apiFetch(endpoint, { method: 'POST', body: JSON.stringify({ muteOnly: item.muteOnly }) });
    if (res.ok) {
      setBlocks((prev) => prev.filter((b) => b.user?.id !== item.user?.id));
      flashSaved(item.muteOnly ? `Unmuted @${item.user.username}` : `Unblocked @${item.user.username}`);
    }
  };

  const handleRevokeSession = async (sessionId: string) => {
    const res = await apiFetch(`/api/auth/sessions/${sessionId}`, { method: 'DELETE' });
    if (res.ok) {
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      flashSaved('Session revoked');
    }
  };

  const handleRevokeOtherSessions = async () => {
    const res = await apiFetch('/api/auth/sessions', { method: 'DELETE' });
    if (res.ok) {
      setSessions((prev) => prev.filter((s) => s.isCurrent));
      flashSaved('Signed out all other devices');
    }
  };

  const handleDownloadExport = async () => {
    setExporting(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch('/api/me/export');
      if (!res.ok) throw new Error('Unable to generate data archive.');
      const json = await res.json();
      const blob = new Blob([JSON.stringify(json, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `bellbird-data-export-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      flashSaved('Account archive downloaded');
      const drRes = await apiFetch('/api/me/data-requests');
      if (drRes.ok) {
        const list = await drRes.json();
        if (Array.isArray(list)) setDataRequests(list);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to download archive.');
    } finally {
      setExporting(false);
    }
  };

  const handleAccountLifecycle = async (requestType: 'deactivate' | 'delete') => {
    setSubmittingLifecycle(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch('/api/me/data-requests', {
        method: 'POST',
        body: JSON.stringify({ requestType }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || 'Could not process account request.');
      }
      const created: DataRequestItem = await res.json();
      setDataRequests((prev) => [created, ...prev]);

      if (requestType === 'deactivate') {
        try {
          await signOut(auth);
        } catch {
          // ignore
        }
        logout();
        navigate('/');
        return;
      }

      setConfirmDelete(false);
      flashSaved('Deletion request recorded');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to submit request.');
    } finally {
      setSubmittingLifecycle(false);
    }
  };

  const tabs: Array<{ id: SectionId; label: string; icon: React.ComponentType<{ size?: number }> }> = [
    { id: 'privacy', label: 'Privacy & safety', icon: Shield },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'accessibility', label: 'Display & accessibility', icon: Eye },
    { id: 'sessions', label: 'Sessions', icon: Monitor },
    { id: 'data', label: 'Your data', icon: Database },
    { id: 'seo', label: 'SEO settings', icon: Globe },
    { id: 'terms', label: 'Terms & Conditions', icon: Scale },
    { id: 'privacy-policy', label: 'Privacy Policy', icon: FileText },
  ];

  return (
    <div className="w-full min-h-screen bg-white dark:bg-slate-950 pb-24 transition-colors">
      <header className="sticky top-0 z-20 bg-white/90 dark:bg-slate-950/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 sm:px-5 py-3.5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-[#0A192F] dark:text-white leading-tight">
              Privacy &amp; Settings
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Privacy controls, notifications, accessibility, data rights, SEO settings, Terms &amp; Conditions, and global Privacy Policy
            </p>
          </div>
          {savingMsg && (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              <Check size={14} />
              <span>{savingMsg}</span>
            </span>
          )}
        </div>

        {/* Section Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto pt-3 -mb-3.5">
          {tabs.map((tab) => {
            const active = section === tab.id;
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSelectSection(tab.id)}
                className={clsx(
                  'relative shrink-0 min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap',
                  active
                    ? 'text-[#1769FF]'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                )}
              >
                <Icon size={14} />
                <span>{tab.label}</span>
                {active && <span className="absolute bottom-0 left-3 right-3 h-[2px] bg-[#1769FF] rounded-full" />}
              </button>
            );
          })}
        </div>
      </header>

      {errorMsg && (
        <div className="mx-4 sm:mx-5 mt-4 p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
          <AlertTriangle size={15} className="shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {loading || !settings ? (
        <div className="py-16 flex items-center justify-center gap-2 text-sm text-slate-500 dark:text-slate-400">
          <Loader2 size={18} className="animate-spin text-[#1769FF]" />
          <span>Loading your settings...</span>
        </div>
      ) : (
        <div className="p-4 sm:p-5 space-y-6">
          {/* PRIVACY & SAFETY */}
          {section === 'privacy' && (
            <>
              <section className="rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
                <h2 className="text-sm font-bold text-[#0A192F] dark:text-white flex items-center gap-2 mb-1">
                  <Lock size={15} className="text-[#1769FF]" />
                  <span>Audience &amp; account privacy</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
                  Control who can follow you, discover your account, and interact with your posts.
                </p>

                <ToggleRow
                  label="Private account"
                  description="Require manual approval before new followers can see your follower-only posts."
                  checked={settings.isPrivate}
                  onChange={(val) => patchSettings({ isPrivate: val }, val ? 'Account set to private' : 'Account set to public')}
                />
                <ToggleRow
                  label="Discoverable in search"
                  description="Allow people to find your profile through BellBird search and recommendations."
                  checked={settings.privacy.discoverable}
                  onChange={(val) => patchSettings({ privacy: { discoverable: val } })}
                />
                <ToggleRow
                  label="Allow @mentions"
                  description="Let other members tag your handle in posts and replies."
                  checked={settings.privacy.allowMentions}
                  onChange={(val) => patchSettings({ privacy: { allowMentions: val } })}
                />
                <ToggleRow
                  label="Show active presence"
                  description="Display when you are online in Direct Messages."
                  checked={settings.privacy.showPresence}
                  onChange={(val) => patchSettings({ privacy: { showPresence: val } })}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Who can reply to your posts
                    </label>
                    <select
                      value={settings.privacy.whoCanReply}
                      onChange={(e) =>
                        patchSettings({
                          privacy: { whoCanReply: e.target.value as SettingsPayload['privacy']['whoCanReply'] },
                        })
                      }
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                    >
                      <option value="everyone">Everyone</option>
                      <option value="followers">People who follow you</option>
                      <option value="mentioned">Only people you mention</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Direct message requests
                    </label>
                    <select
                      value={settings.privacy.messageRequests}
                      onChange={(e) =>
                        patchSettings({
                          privacy: { messageRequests: e.target.value as SettingsPayload['privacy']['messageRequests'] },
                        })
                      }
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                    >
                      <option value="everyone">Allow from everyone</option>
                      <option value="followers">Followers only</option>
                      <option value="none">No new message requests</option>
                    </select>
                  </div>
                </div>
              </section>

              {/* Muted Keywords */}
              <section className="rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
                <h2 className="text-sm font-bold text-[#0A192F] dark:text-white mb-1">Muted words &amp; hashtags</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                  Hide posts containing specific words or topics from your Home feed and Search results.
                </p>

                <form onSubmit={handleAddKeyword} className="flex flex-col sm:flex-row gap-2 mb-4">
                  <input
                    type="text"
                    value={newKeyword}
                    onChange={(e) => setNewKeyword(e.target.value)}
                    placeholder="Word, phrase, or #hashtag"
                    maxLength={80}
                    className="flex-1 px-3.5 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:border-[#1769FF] focus:outline-none"
                  />
                  <select
                    value={keywordDuration}
                    onChange={(e) => setKeywordDuration(Number(e.target.value))}
                    aria-label="Mute duration"
                    className="px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  >
                    <option value={0}>Forever</option>
                    <option value={24}>24 hours</option>
                    <option value={168}>7 days</option>
                    <option value={720}>30 days</option>
                  </select>
                  <button
                    type="submit"
                    disabled={!newKeyword.trim() || addingKeyword}
                    className="px-4 py-2 rounded-xl bg-[#1769FF] hover:bg-blue-600 disabled:opacity-40 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Plus size={14} />
                    <span>Add</span>
                  </button>
                </form>

                {keywords.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">No muted keywords yet.</p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {keywords.map((kw) => (
                      <div key={kw.id} className="py-2.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{kw.keyword}</p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {kw.expiresAt
                              ? `Expires ${formatDistanceToNow(new Date(kw.expiresAt), { addSuffix: true })}`
                              : 'Muted indefinitely'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteKeyword(kw.id)}
                          aria-label={`Unmute ${kw.keyword}`}
                          className="p-2 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Blocked & Muted Accounts */}
              <section className="rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
                <h2 className="text-sm font-bold text-[#0A192F] dark:text-white mb-1">Blocked &amp; muted accounts</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
                  Manage accounts you have blocked or muted across BellBird.
                </p>

                {blocks.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    You have not blocked or muted any accounts.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {blocks.map((item) =>
                      item.user ? (
                        <div key={`${item.user.id}-${item.muteOnly}`} className="py-2.5 flex items-center justify-between gap-3">
                          <Link to={`/profile/${item.user.id}`} className="flex items-center gap-2.5 min-w-0">
                            <img
                              src={safeAvatarSrc(item.user.avatar, item.user.name)}
                              alt={item.user.name}
                              className="w-8 h-8 rounded-full object-cover shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                {item.user.name}
                              </p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                                <span>@{item.user.username}</span>
                                <span>·</span>
                                <span className="inline-flex items-center gap-1">
                                  {item.muteOnly ? <VolumeX size={11} /> : <Ban size={11} />}
                                  {item.muteOnly ? 'Muted' : 'Blocked'}
                                </span>
                              </p>
                            </div>
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleUnblockOrUnmute(item)}
                            className="px-3 py-1.5 rounded-full border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#1769FF] hover:text-[#1769FF] cursor-pointer"
                          >
                            {item.muteOnly ? 'Unmute' : 'Unblock'}
                          </button>
                        </div>
                      ) : null
                    )}
                  </div>
                )}
              </section>

              {/* Legal & Global Government Regulations */}
              <section className="rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
                <h2 className="text-sm font-bold text-[#0A192F] dark:text-white mb-1">
                  Legal &amp; global government regulations
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
                  Review BellBird&apos;s Terms &amp; Conditions and Privacy Policy tailored to each country&apos;s government regulations.
                </p>

                <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  <button
                    type="button"
                    onClick={() => handleSelectSection('terms')}
                    className="w-full min-h-[56px] py-3 flex items-center justify-between gap-3 text-left hover:text-[#1769FF] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Scale size={17} className="text-[#1769FF] shrink-0" aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#0A192F] dark:text-white">
                          Terms &amp; Conditions Page
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          Country-specific user agreement, IT Rules, DSA, Online Safety &amp; consumer rights
                        </p>
                      </div>
                    </div>
                    <ChevronRight size={17} className="text-slate-400 shrink-0" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSelectSection('privacy-policy')}
                    className="w-full min-h-[56px] py-3 flex items-center justify-between gap-3 text-left hover:text-[#1769FF] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <FileText size={17} className="text-[#1769FF] shrink-0" aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#0A192F] dark:text-white">
                          Privacy Policy Page
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          GDPR, DPDP Act, CCPA/CPRA, LGPD, APPI, PIPA, PDPA, POPIA &amp; all global jurisdictions
                        </p>
                      </div>
                    </div>
                    <ChevronRight size={17} className="text-slate-400 shrink-0" aria-hidden="true" />
                  </button>
                </div>
              </section>
            </>
          )}

          {/* NOTIFICATIONS */}
          {section === 'notifications' && (
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
              <h2 className="text-sm font-bold text-[#0A192F] dark:text-white mb-1">Notification preferences</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
                Choose which real-time alerts appear in your BellBird Notifications inbox.
              </p>

              <ToggleRow
                label="Likes"
                description="Notify when someone likes your post."
                checked={settings.notifications.likes}
                onChange={(val) => patchSettings({ notifications: { likes: val } })}
              />
              <ToggleRow
                label="Replies & comments"
                description="Notify when someone replies to your conversation."
                checked={settings.notifications.replies}
                onChange={(val) => patchSettings({ notifications: { replies: val } })}
              />
              <ToggleRow
                label="Reposts"
                description="Notify when someone amplifies your post."
                checked={settings.notifications.reposts}
                onChange={(val) => patchSettings({ notifications: { reposts: val } })}
              />
              <ToggleRow
                label="Quote posts"
                description="Notify when someone quotes your post with commentary."
                checked={settings.notifications.quotes}
                onChange={(val) => patchSettings({ notifications: { quotes: val } })}
              />
              <ToggleRow
                label="New followers & follow requests"
                description="Notify when someone follows you or requests access to a private account."
                checked={settings.notifications.follows}
                onChange={(val) => patchSettings({ notifications: { follows: val } })}
              />
              <ToggleRow
                label="Mentions"
                description="Notify when someone tags your @username."
                checked={settings.notifications.mentions}
                onChange={(val) => patchSettings({ notifications: { mentions: val } })}
              />
              <ToggleRow
                label="Quiet hours"
                description="Pause non-urgent notification banners during your selected overnight window."
                checked={settings.notifications.quietHoursEnabled}
                onChange={(val) => patchSettings({ notifications: { quietHoursEnabled: val } })}
              />

              {settings.notifications.quietHoursEnabled && (
                <div className="grid grid-cols-2 gap-4 pt-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Start time
                    </label>
                    <input
                      type="time"
                      value={settings.notifications.quietHoursStart}
                      onChange={(e) => patchSettings({ notifications: { quietHoursStart: e.target.value } })}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      End time
                    </label>
                    <input
                      type="time"
                      value={settings.notifications.quietHoursEnd}
                      onChange={(e) => patchSettings({ notifications: { quietHoursEnd: e.target.value } })}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              )}
            </section>
          )}

          {/* DISPLAY & ACCESSIBILITY */}
          {section === 'accessibility' && (
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4">
              <div>
                <h2 className="text-sm font-bold text-[#0A192F] dark:text-white mb-1">Display &amp; accessibility</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Personalize appearance, contrast, motion, text scale, and regional formatting (WCAG 2.2 AA).
                </p>
              </div>

              <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800/80">
                <div>
                  <p className="text-sm font-semibold text-[#0A192F] dark:text-white">Color theme</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Switch between Light and Dark surfaces.</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setTheme('light');
                      patchSettings({ theme: 'light' });
                    }}
                    className={clsx(
                      'px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border cursor-pointer',
                      theme === 'light'
                        ? 'border-[#1769FF] bg-blue-50 text-[#1769FF]'
                        : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    )}
                  >
                    <Sun size={14} /> Light
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTheme('dark');
                      patchSettings({ theme: 'dark' });
                    }}
                    className={clsx(
                      'px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border cursor-pointer',
                      theme === 'dark'
                        ? 'border-[#1769FF] bg-blue-950/60 text-blue-300'
                        : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    )}
                  >
                    <Moon size={14} /> Dark
                  </button>
                </div>
              </div>

              <ToggleRow
                label="Reduce motion"
                description="Minimize interface transitions and animations across pages."
                checked={settings.accessibility.reducedMotion}
                onChange={(val) => {
                  applyAccessibilityPrefs({ reducedMotion: val });
                  patchSettings({ accessibility: { reducedMotion: val } });
                }}
              />
              <ToggleRow
                label="High contrast"
                description="Increase visual contrast and focus outline clarity for text and controls."
                checked={settings.accessibility.highContrast}
                onChange={(val) => {
                  applyAccessibilityPrefs({ highContrast: val });
                  patchSettings({ accessibility: { highContrast: val } });
                }}
              />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Text size
                  </label>
                  <select
                    value={settings.accessibility.fontScale}
                    onChange={(e) => {
                      const scale = e.target.value === 'large' ? 'large' : 'default';
                      applyAccessibilityPrefs({ fontScale: scale });
                      patchSettings({ accessibility: { fontScale: scale } });
                    }}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  >
                    <option value="default">Standard (100%)</option>
                    <option value="large">Large (112.5%)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Locale
                  </label>
                  <select
                    value={settings.locale}
                    onChange={(e) => patchSettings({ locale: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  >
                    {LOCALE_OPTIONS.map((loc) => (
                      <option key={loc.value} value={loc.value}>
                        {loc.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Timezone
                  </label>
                  <select
                    value={settings.timezone}
                    onChange={(e) => patchSettings({ timezone: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  >
                    {TIMEZONE_OPTIONS.map((tz) => (
                      <option key={tz} value={tz}>
                        {tz}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </section>
          )}

          {/* SESSIONS & DEVICES */}
          {section === 'sessions' && (
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-[#0A192F] dark:text-white">Active sessions</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Review devices signed in to your BellBird account and revoke access anytime.
                  </p>
                </div>
                {sessions.filter((s) => !s.isCurrent).length > 0 && (
                  <button
                    type="button"
                    onClick={handleRevokeOtherSessions}
                    className="px-3.5 py-2 rounded-xl border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <LogOut size={13} />
                    <span>Sign out other devices</span>
                  </button>
                )}
              </div>

              {sessions.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Your current authenticated session is active. Additional sign-ins will appear here.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {sessions.map((s) => (
                    <div key={s.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {s.device || 'Web Browser'}
                          {s.isCurrent && (
                            <span className="ml-2 text-[#1769FF] font-semibold">· Current session</span>
                          )}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                          Last active {formatDistanceToNow(new Date(s.lastSeenAt), { addSuffix: true })} · Started{' '}
                          {new Date(s.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                      {!s.isCurrent && (
                        <button
                          type="button"
                          onClick={() => handleRevokeSession(s.id)}
                          className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:border-red-400 hover:text-red-500 cursor-pointer shrink-0"
                        >
                          Revoke
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* DATA & ACCOUNT LIFECYCLE */}
          {section === 'data' && (
            <div className="space-y-5">
              <section className="rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-3">
                <h2 className="text-sm font-bold text-[#0A192F] dark:text-white">Download your data</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Export a portable JSON archive of your profile, settings, posts, replies, bookmarks, and muted
                  keywords.
                </p>
                <button
                  type="button"
                  disabled={exporting}
                  onClick={handleDownloadExport}
                  className="px-4 py-2.5 rounded-xl bg-[#1769FF] hover:bg-blue-600 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
                >
                  {exporting ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
                  <span>{exporting ? 'Preparing JSON archive...' : 'Download JSON archive'}</span>
                </button>

                {dataRequests.length > 0 && (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                    <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
                      Recent data requests
                    </p>
                    <div className="space-y-1.5">
                      {dataRequests.slice(0, 6).map((req) => (
                        <div
                          key={req.id}
                          className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400"
                        >
                          <span className="capitalize font-medium text-slate-800 dark:text-slate-200">
                            {req.requestType} · {req.status}
                          </span>
                          <span className="tabular-nums text-[11px]">
                            {new Date(req.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </section>

              <section className="rounded-2xl border border-red-200 dark:border-red-900/70 p-4 sm:p-5 space-y-4">
                <div>
                  <h2 className="text-sm font-bold text-red-700 dark:text-red-400">Account lifecycle</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Deactivating signs you out across all devices immediately. Deletion queues permanent removal of
                    your BellBird account data.
                  </p>
                </div>

                <div className="flex flex-wrap gap-3">
                  {!confirmDeactivate ? (
                    <button
                      type="button"
                      onClick={() => setConfirmDeactivate(true)}
                      className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-red-400 hover:text-red-600 cursor-pointer"
                    >
                      Deactivate account
                    </button>
                  ) : (
                    <div className="w-full p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-red-700 dark:text-red-300">
                        Confirm deactivation and sign out all devices?
                      </span>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmDeactivate(false)}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={submittingLifecycle}
                          onClick={() => handleAccountLifecycle('deactivate')}
                          className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
                        >
                          Confirm deactivate
                        </button>
                      </div>
                    </div>
                  )}

                  {!confirmDelete ? (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
                    >
                      Request permanent deletion
                    </button>
                  ) : (
                    <div className="w-full p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-red-700 dark:text-red-300">
                        Submit a permanent account deletion request?
                      </span>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(false)}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={submittingLifecycle}
                          onClick={() => handleAccountLifecycle('delete')}
                          className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
                        >
                          Confirm request
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </section>
            </div>
          )}

          {/* SEO SETTINGS (ALL-PAGE 8-FIELD REGISTRY) */}
          {section === 'seo' && <SeoSettingsManager />}

          {/* TERMS & CONDITIONS PAGE (ALL COUNTRIES GOVERNMENT REGULATIONS) */}
          {section === 'terms' && (
            <LegalDocumentViewer
              docType="terms"
              defaultLocale={settings.locale}
              onSwitchDoc={(next) =>
                handleSelectSection(next === 'privacy' ? 'privacy-policy' : 'terms')
              }
            />
          )}

          {/* PRIVACY POLICY PAGE (ALL COUNTRIES GOVERNMENT REGULATIONS) */}
          {section === 'privacy-policy' && (
            <LegalDocumentViewer
              docType="privacy"
              defaultLocale={settings.locale}
              onSwitchDoc={(next) =>
                handleSelectSection(next === 'privacy' ? 'privacy-policy' : 'terms')
              }
            />
          )}
        </div>
      )}
    </div>
  );
}
