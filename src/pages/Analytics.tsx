import React, { useEffect, useState } from 'react';
import { BarChart3, Eye, Heart, Users, TrendingUp, BadgeCheck, Loader2, CheckCircle2, Clock, XCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../lib/api';
import { useAuthStore } from '../store/useStore';
import VerifiedBadge from '../components/VerifiedBadge';
import clsx from 'clsx';

interface AnalyticsPayload {
  summary: {
    totalPosts: number;
    totalImpressions: number;
    totalEngagements: number;
    totalLikes: number;
    totalComments: number;
    totalReposts: number;
    engagementRate: number;
    followers: number;
    following: number;
    profileVisits: number;
  };
  dailySeries: Array<{
    date: string;
    posts: number;
    impressions: number;
    engagements: number;
  }>;
  topPosts: Array<{
    id: string;
    content: string;
    impressions: number;
    likes: number;
    comments: number;
    reposts: number;
    createdAt: string;
  }>;
}

interface VerificationRecord {
  id: string;
  badgeType: 'blue' | 'gold' | 'silver';
  category: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
}

export default function Analytics() {
  const user = useAuthStore((s) => s.user);
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [verifications, setVerifications] = useState<VerificationRecord[]>([]);
  const [loading, setLoading] = useState(true);

  // Verification form
  const [badgeType, setBadgeType] = useState<'blue' | 'gold' | 'silver'>('blue');
  const [category, setCategory] = useState('Creator');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [verifMsg, setVerifMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    Promise.all([apiFetch('/api/analytics/me'), apiFetch('/api/verification/me')])
      .then(async ([aRes, vRes]) => {
        if (aRes.ok) setData(await aRes.json());
        if (vRes.ok) {
          const vList = await vRes.json();
          if (Array.isArray(vList)) setVerifications(vList);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSubmitVerification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (reason.trim().length < 10) {
      setVerifMsg({ type: 'err', text: 'Please share at least 10 characters about your profile or organization.' });
      return;
    }
    setSubmitting(true);
    setVerifMsg(null);
    try {
      const res = await apiFetch('/api/verification/request', {
        method: 'POST',
        body: JSON.stringify({ badgeType, category, reason: reason.trim() }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(payload.error || 'Unable to submit request');
      setVerifications((prev) => [payload, ...prev]);
      setReason('');
      setVerifMsg({ type: 'ok', text: 'Verification application submitted for admin review.' });
    } catch (err: any) {
      setVerifMsg({ type: 'err', text: err?.message || 'Submission failed.' });
    } finally {
      setSubmitting(false);
    }
  };

  const maxDailyImpressions = Math.max(
    1,
    ...(data?.dailySeries.map((d) => d.impressions) || [1])
  );
  const hasPendingRequest = verifications.some((v) => v.status === 'pending');

  return (
    <div className="w-full min-h-screen bg-white dark:bg-slate-950 pb-24">
      <header className="sticky top-0 z-30 bg-white/90 dark:bg-slate-950/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 px-5 py-3">
        <h1 className="text-lg font-bold text-[#0A192F] dark:text-white leading-tight">
          Creator Analytics & Verification
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Audience reach, engagement breakdown, and account verification badge status
        </p>
      </header>

      {loading || !data ? (
        <div className="py-16 flex items-center justify-center gap-2 text-sm text-slate-400">
          <Loader2 size={18} className="animate-spin text-[#1769FF]" />
          <span>Loading creator metrics...</span>
        </div>
      ) : (
        <div className="p-4 sm:p-5 space-y-6">
          {/* KPI Grid */}
          <section className="grid grid-cols-2 gap-3">
            <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-1.5">
                <span>Post Impressions</span>
                <Eye size={15} className="text-[#1769FF]" />
              </div>
              <p className="text-2xl font-extrabold text-[#0A192F] dark:text-white tabular-nums">
                {data.summary.totalImpressions.toLocaleString()}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                Across {data.summary.totalPosts} published posts
              </p>
            </div>

            <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-1.5">
                <span>Engagement Rate</span>
                <TrendingUp size={15} className="text-emerald-500" />
              </div>
              <p className="text-2xl font-extrabold text-[#0A192F] dark:text-white tabular-nums">
                {data.summary.engagementRate}%
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                {data.summary.totalEngagements.toLocaleString()} total interactions
              </p>
            </div>

            <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-1.5">
                <span>Profile Visits</span>
                <BarChart3 size={15} className="text-indigo-500" />
              </div>
              <p className="text-2xl font-extrabold text-[#0A192F] dark:text-white tabular-nums">
                {data.summary.profileVisits.toLocaleString()}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                {data.summary.totalLikes} likes · {data.summary.totalComments} replies
              </p>
            </div>

            <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-1.5">
                <span>Followers</span>
                <Users size={15} className="text-[#1769FF]" />
              </div>
              <p className="text-2xl font-extrabold text-[#0A192F] dark:text-white tabular-nums">
                {data.summary.followers.toLocaleString()}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                Following {data.summary.following.toLocaleString()} accounts
              </p>
            </div>
          </section>

          {/* 7-Day Impressions Chart */}
          <section className="p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-sm font-bold text-[#0A192F] dark:text-white">7-Day Reach Overview</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">Daily post impressions</p>
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {data.summary.totalReposts} reposts total
              </span>
            </div>

            <div className="grid grid-cols-7 gap-2 items-end h-36 pt-4">
              {data.dailySeries.map((day) => {
                const heightPct = Math.max(8, Math.round((day.impressions / maxDailyImpressions) * 100));
                return (
                  <div key={day.date} className="flex flex-col items-center gap-1.5 h-full justify-end">
                    <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                      {day.impressions}
                    </span>
                    <div className="w-full max-w-[36px] flex-1 flex items-end">
                      <div
                        className="w-full rounded-t-lg bg-[#1769FF]/85 hover:bg-[#1769FF] transition-all"
                        style={{ height: `${heightPct}%` }}
                        title={`${day.date}: ${day.impressions} impressions, ${day.engagements} engagements`}
                      />
                    </div>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 truncate max-w-full">
                      {day.date}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Top Performing Posts */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-white dark:bg-slate-900/60">
            <div className="px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#0A192F] dark:text-white">Top Performing Posts</h2>
              <Heart size={15} className="text-rose-500" />
            </div>
            {data.topPosts.length === 0 ? (
              <p className="p-5 text-xs text-slate-500 dark:text-slate-400">
                Publish posts to track impressions, likes, replies, and repost performance here.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.topPosts.map((p) => (
                  <Link
                    key={p.id}
                    to={`/post/${p.id}`}
                    className="block px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <p className="text-xs text-slate-800 dark:text-slate-200 line-clamp-2 mb-1.5">{p.content}</p>
                    <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      <span>{p.impressions} views</span>
                      <span>·</span>
                      <span>{p.likes} likes</span>
                      <span>·</span>
                      <span>{p.comments} replies</span>
                      <span>·</span>
                      <span>{p.reposts} reposts</span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>

          {/* Identity Verification Workflow */}
          <section className="p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-[#0A192F] dark:text-white flex items-center gap-1.5">
                  <BadgeCheck size={17} className="text-[#1769FF]" />
                  <span>Identity Verification</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Request a Blue Creator, Gold Organization, or Silver Official checkmark badge.
                </p>
              </div>
              {user?.isVerified && (
                <div className="inline-flex items-center gap-1 text-xs font-bold text-slate-800 dark:text-slate-100 shrink-0">
                  <VerifiedBadge isVerified={true} badgeType={user.badgeType} size={16} />
                  <span className="capitalize">{user.badgeType || 'Blue'} Verified</span>
                </div>
              )}
            </div>

            {!user?.isVerified && !hasPendingRequest && (
              <form onSubmit={handleSubmitVerification} className="space-y-3">
                <div className="grid grid-cols-3 gap-2">
                  {([
                    { id: 'blue', label: 'Blue', sub: 'Creator / Public' },
                    { id: 'gold', label: 'Gold', sub: 'Organization' },
                    { id: 'silver', label: 'Silver', sub: 'Official / Gov' },
                  ] as const).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setBadgeType(opt.id)}
                      className={clsx(
                        'p-3 rounded-xl border text-left transition-colors cursor-pointer',
                        badgeType === opt.id
                          ? 'border-[#1769FF] bg-blue-50/70 dark:bg-blue-950/30'
                          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                      )}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                        <VerifiedBadge isVerified={true} badgeType={opt.id} size={14} />
                        <span>{opt.label}</span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{opt.sub}</p>
                    </button>
                  ))}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                  >
                    <option value="Creator">Creator & Public Figure</option>
                    <option value="Technology">Technology & Builder</option>
                    <option value="Organization">Business & Brand</option>
                    <option value="Journalism">News & Journalism</option>
                    <option value="Official">Government & Official</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Verification rationale
                  </label>
                  <textarea
                    rows={3}
                    maxLength={600}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Share links to your website, publications, or notable community contributions..."
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white resize-none focus:border-[#1769FF] focus:outline-none"
                  />
                </div>

                {verifMsg && (
                  <p className={clsx('text-xs font-medium', verifMsg.type === 'ok' ? 'text-emerald-600' : 'text-red-500')}>
                    {verifMsg.text}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-full bg-[#1769FF] hover:bg-blue-600 text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
                >
                  {submitting ? 'Submitting...' : 'Submit verification request'}
                </button>
              </form>
            )}

            {verifications.length > 0 && (
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">Application History</p>
                {verifications.map((v) => (
                  <div
                    key={v.id}
                    className="flex items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white">
                        <VerifiedBadge isVerified={true} badgeType={v.badgeType} size={13} />
                        <span className="capitalize">{v.badgeType} · {v.category}</span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">{v.reason}</p>
                    </div>
                    <span
                      className={clsx(
                        'inline-flex items-center gap-1 font-bold capitalize shrink-0',
                        v.status === 'approved'
                          ? 'text-emerald-600'
                          : v.status === 'rejected'
                          ? 'text-red-500'
                          : 'text-amber-500'
                      )}
                    >
                      {v.status === 'approved' ? (
                        <CheckCircle2 size={13} />
                      ) : v.status === 'rejected' ? (
                        <XCircle size={13} />
                      ) : (
                        <Clock size={13} />
                      )}
                      {v.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
