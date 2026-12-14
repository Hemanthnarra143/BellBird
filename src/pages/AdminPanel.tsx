import React, { useEffect, useState, useCallback } from 'react';
import {
  ShieldAlert,
  Users,
  FileText,
  Flag,
  Ban,
  Trash2,
  RefreshCw,
  AlertTriangle,
  MessageSquare,
  BarChart3,
  BadgeCheck,
  ClipboardList,
  Sparkles,
  Check,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuthStore } from '../store/useStore';
import { formatDistanceToNow } from 'date-fns';
import { safeAvatarSrc } from '../utils/avatarFallback';
import VerifiedBadge from '../components/VerifiedBadge';
import clsx from 'clsx';

interface OverviewStats {
  totalUsers: number;
  totalPosts: number;
  openReports: number;
  totalComments: number;
  totalMessages: number;
  pendingVerifications?: number;
  activeStories?: number;
}

interface AdminUser {
  id: string;
  username: string;
  name: string;
  email?: string;
  avatar: string;
  role: 'user' | 'moderator' | 'admin' | string;
  isSuspended: boolean;
  isBanned: boolean;
  isVerified: boolean;
  badgeType?: 'blue' | 'gold' | 'silver';
  followers: number;
  createdAt: string;
}

interface AdminReport {
  id: string;
  targetType: string;
  postId: string | null;
  reason: string;
  details: string | null;
  status: string;
  appealNote: string | null;
  createdAt: string;
  reporter: { name: string; username: string } | null;
  targetUser: { id: string; name: string; username: string } | null;
  post: { id: number; content: string } | null;
}

interface AdminPost {
  id: string;
  content: string;
  likes: number;
  comments: number;
  createdAt: string;
  author: { name: string; username: string; avatar: string };
}

interface AdminVerification {
  id: string;
  userId: string;
  badgeType: 'blue' | 'gold' | 'silver';
  category: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected' | string;
  createdAt: string;
  user: {
    id: string;
    name: string;
    username: string;
    avatar: string;
    followers?: number;
  } | null;
}

interface AuditLogEntry {
  id: string;
  action: string;
  targetType: string;
  targetId: number | null;
  details: string | null;
  createdAt: string;
  actor: {
    name: string;
    username: string;
    avatar: string;
  } | null;
}

type AdminTab = 'overview' | 'reports' | 'verifications' | 'users' | 'posts' | 'audit';

export default function AdminPanel() {
  const user = useAuthStore((state) => state.user);
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [overview, setOverview] = useState<OverviewStats | null>(null);
  const [usersList, setUsersList] = useState<AdminUser[]>([]);
  const [reportsList, setReportsList] = useState<AdminReport[]>([]);
  const [postsList, setPostsList] = useState<AdminPost[]>([]);
  const [verificationsList, setVerificationsList] = useState<AdminVerification[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);

  const isAdmin = user?.role === 'admin' || user?.role === 'moderator';

  const loadAll = useCallback(async () => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [ovRes, uRes, rRes, pRes, vRes, aRes] = await Promise.all([
        apiFetch('/api/admin/overview'),
        apiFetch('/api/admin/users'),
        apiFetch('/api/admin/reports'),
        apiFetch('/api/admin/posts'),
        apiFetch('/api/admin/verifications'),
        apiFetch('/api/admin/audit-logs'),
      ]);
      if (ovRes.ok) setOverview(await ovRes.json());
      if (uRes.ok) setUsersList(await uRes.json());
      if (rRes.ok) setReportsList(await rRes.json());
      if (pRes.ok) setPostsList(await pRes.json());
      if (vRes.ok) setVerificationsList(await vRes.json());
      if (aRes.ok) setAuditLogs(await aRes.json());
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const showToast = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 2500);
  };

  const refreshAudit = async () => {
    const res = await apiFetch('/api/admin/audit-logs');
    if (res.ok) setAuditLogs(await res.json());
  };

  const handleUpdateUser = async (targetId: string, patch: Partial<AdminUser>) => {
    const res = await apiFetch(`/api/admin/users/${targetId}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      const updated = await res.json();
      setUsersList((prev) => prev.map((u) => (u.id === targetId ? { ...u, ...updated } : u)));
      showToast('Account status updated.');
      refreshAudit();
    }
  };

  const handleResolveReport = async (reportId: string, status: 'resolved' | 'dismissed', removePost = false) => {
    const res = await apiFetch(`/api/admin/reports/${reportId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, removePost }),
    });
    if (res.ok) {
      setReportsList((prev) => prev.map((r) => (r.id === reportId ? { ...r, status } : r)));
      if (removePost) {
        const target = reportsList.find((r) => r.id === reportId);
        if (target?.postId) {
          setPostsList((prev) => prev.filter((p) => p.id !== target.postId));
        }
      }
      setOverview((prev) => (prev ? { ...prev, openReports: Math.max(0, prev.openReports - 1) } : prev));
      showToast(removePost ? 'Report resolved and post removed.' : `Report marked as ${status}.`);
      refreshAudit();
    }
  };

  const handleReviewVerification = async (
    reqId: string,
    status: 'approved' | 'rejected',
    badgeType?: 'blue' | 'gold' | 'silver'
  ) => {
    const res = await apiFetch(`/api/admin/verifications/${reqId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, ...(badgeType ? { badgeType } : {}) }),
    });
    if (res.ok) {
      const updated = await res.json();
      const targetReq = verificationsList.find((v) => v.id === reqId);
      setVerificationsList((prev) =>
        prev.map((v) =>
          v.id === reqId ? { ...v, status: updated.status, badgeType: updated.badgeType || v.badgeType } : v
        )
      );
      if (status === 'approved' && targetReq) {
        setUsersList((prev) =>
          prev.map((u) =>
            u.id === targetReq.userId
              ? { ...u, isVerified: true, badgeType: updated.badgeType || targetReq.badgeType }
              : u
          )
        );
      }
      setOverview((prev) =>
        prev
          ? {
              ...prev,
              pendingVerifications: Math.max(0, (prev.pendingVerifications || 0) - 1),
            }
          : prev
      );
      showToast(
        status === 'approved'
          ? `Approved ${updated.badgeType || badgeType || 'blue'} verification badge.`
          : 'Verification request declined.'
      );
      refreshAudit();
    }
  };

  const handleDeletePost = async (postId: string) => {
    const res = await apiFetch(`/api/admin/posts/${postId}`, { method: 'DELETE' });
    if (res.ok) {
      setPostsList((prev) => prev.filter((p) => p.id !== postId));
      setOverview((prev) => (prev ? { ...prev, totalPosts: Math.max(0, prev.totalPosts - 1) } : prev));
      showToast('Post removed from feed.');
      refreshAudit();
    }
  };

  if (!isAdmin) {
    return (
      <div className="p-12 text-center bg-white dark:bg-slate-950 min-h-screen">
        <ShieldAlert size={36} className="mx-auto text-slate-400 mb-3" />
        <h1 className="text-lg font-bold text-[#0A192F] dark:text-white mb-1">Moderator access required</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          This moderation console is restricted to authorized BellBird administrators.
        </p>
      </div>
    );
  }

  const tabs: Array<{ id: AdminTab; label: string; icon: React.ElementType; count?: number }> = [
    { id: 'overview', label: 'Overview', icon: BarChart3 },
    { id: 'reports', label: 'Reports', icon: Flag, count: overview?.openReports },
    { id: 'verifications', label: 'Verifications', icon: BadgeCheck, count: overview?.pendingVerifications },
    { id: 'users', label: 'Users', icon: Users, count: overview?.totalUsers },
    { id: 'posts', label: 'Posts', icon: FileText, count: overview?.totalPosts },
    { id: 'audit', label: 'Audit log', icon: ClipboardList, count: auditLogs.length },
  ];

  return (
    <div className="w-full bg-white dark:bg-slate-950 pb-24 min-h-screen transition-colors">
      <header className="sticky top-0 z-20 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 py-3 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold text-[#0A192F] dark:text-white flex items-center gap-2">
            <ShieldAlert size={18} className="text-[#1769FF]" />
            <span>Admin &amp; Moderation</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Users, identity verification, safety queue, and audit trail
          </p>
        </div>

        <button
          type="button"
          onClick={loadAll}
          className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-[#1769FF] cursor-pointer"
          aria-label="Refresh admin data"
        >
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
        </button>
      </header>

      {feedback && (
        <div className="px-4 py-2.5 bg-emerald-50 dark:bg-emerald-950/40 border-b border-emerald-200 dark:border-emerald-900 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
          {feedback}
        </div>
      )}

      {/* Tabs */}
      <div className="flex border-b border-slate-200 dark:border-slate-800 px-2 overflow-x-auto">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={clsx(
              'px-3.5 py-3 text-xs font-bold flex items-center gap-1.5 relative whitespace-nowrap transition-colors cursor-pointer',
              activeTab === t.id
                ? 'text-[#1769FF]'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            )}
          >
            <t.icon size={14} />
            <span>{t.label}</span>
            {typeof t.count === 'number' && (
              <span className="font-mono text-[11px] tabular-nums opacity-75">{t.count}</span>
            )}
            {activeTab === t.id && (
              <span className="absolute bottom-0 left-3 right-3 h-0.5 bg-[#1769FF] rounded-full" />
            )}
          </button>
        ))}
      </div>

      <div className="p-4 sm:p-5">
        {loading && !overview ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 animate-pulse">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-20 rounded-xl bg-slate-100 dark:bg-slate-900" />
            ))}
          </div>
        ) : activeTab === 'overview' && overview ? (
          <div className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {[
                { label: 'Total users', value: overview.totalUsers, icon: Users },
                { label: 'Active posts', value: overview.totalPosts, icon: FileText },
                { label: 'Open reports', value: overview.openReports, icon: Flag },
                { label: 'Pending badges', value: overview.pendingVerifications ?? 0, icon: BadgeCheck },
                { label: 'Active 24h stories', value: overview.activeStories ?? 0, icon: Sparkles },
                { label: 'Comments & DMs', value: overview.totalComments + overview.totalMessages, icon: MessageSquare },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800"
                >
                  <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
                    <span>{stat.label}</span>
                    <stat.icon size={15} />
                  </div>
                  <p className="text-2xl font-bold text-[#0A192F] dark:text-white mt-2 font-mono tabular-nums">
                    {stat.value}
                  </p>
                </div>
              ))}
            </div>

            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 text-xs text-slate-600 dark:text-slate-400 space-y-1.5">
              <p className="font-bold text-slate-900 dark:text-white text-sm">Platform governance</p>
              <p>
                Every verification review, role change, suspension, and content removal is logged chronologically in the Audit log tab for accountability.
              </p>
            </div>
          </div>
        ) : activeTab === 'reports' ? (
          reportsList.length === 0 ? (
            <div className="p-10 text-center text-slate-500 dark:text-slate-400 text-xs">
              No reports in the moderation queue.
            </div>
          ) : (
            <div className="space-y-3">
              {reportsList.map((r) => (
                <div
                  key={r.id}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                      <AlertTriangle size={14} className="text-amber-500" />
                      <span>{r.reason}</span>
                      <span className="text-slate-400 font-normal">· {r.targetType}</span>
                    </div>
                    <span
                      className={clsx(
                        'font-mono text-[11px] font-semibold uppercase',
                        r.status === 'open'
                          ? 'text-amber-600 dark:text-amber-400'
                          : r.status === 'resolved'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-400'
                      )}
                    >
                      {r.status}
                    </span>
                  </div>

                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Reported by @{r.reporter?.username || 'member'} ·{' '}
                    {formatDistanceToNow(new Date(r.createdAt), { addSuffix: true })}
                  </p>

                  {r.details && (
                    <p className="text-xs text-slate-700 dark:text-slate-300">{r.details}</p>
                  )}

                  {r.post && (
                    <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300">
                      &ldquo;{r.post.content}&rdquo;
                    </div>
                  )}

                  {r.appealNote && (
                    <div className="p-2.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 text-xs text-blue-900 dark:text-blue-200">
                      <strong>Appeal note:</strong> {r.appealNote}
                    </div>
                  )}

                  {r.status === 'open' && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {r.postId && (
                        <button
                          type="button"
                          onClick={() => handleResolveReport(r.id, 'resolved', true)}
                          className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
                        >
                          Remove post &amp; resolve
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleResolveReport(r.id, 'resolved', false)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                      >
                        Mark resolved
                      </button>
                      <button
                        type="button"
                        onClick={() => handleResolveReport(r.id, 'dismissed', false)}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        Dismiss
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )
        ) : activeTab === 'verifications' ? (
          verificationsList.length === 0 ? (
            <div className="p-10 text-center text-slate-500 dark:text-slate-400 text-xs">
              No identity verification applications submitted yet.
            </div>
          ) : (
            <div className="space-y-3">
              {verificationsList.map((v) => (
                <div
                  key={v.id}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={safeAvatarSrc(v.user?.avatar, v.user?.name || 'Member')}
                        alt={v.user?.name || 'Member'}
                        className="w-10 h-10 rounded-full object-cover"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-sm text-[#0A192F] dark:text-white truncate">
                            {v.user?.name || `User #${v.userId}`}
                          </span>
                          <VerifiedBadge isVerified badgeType={v.badgeType} size={14} />
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          @{v.user?.username || 'member'} · {v.category} · Requested {v.badgeType} badge ·{' '}
                          {formatDistanceToNow(new Date(v.createdAt), { addSuffix: true })}
                        </p>
                      </div>
                    </div>
                    <span
                      className={clsx(
                        'font-mono text-[11px] font-semibold uppercase shrink-0',
                        v.status === 'pending'
                          ? 'text-amber-600 dark:text-amber-400'
                          : v.status === 'approved'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-red-500'
                      )}
                    >
                      {v.status}
                    </span>
                  </div>

                  <p className="text-xs text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 rounded-lg p-3 leading-relaxed">
                    {v.reason}
                  </p>

                  {v.status === 'pending' && (
                    <div className="flex flex-wrap items-center gap-2">
                      {(['blue', 'gold', 'silver'] as const).map((tier) => (
                        <button
                          key={tier}
                          type="button"
                          onClick={() => handleReviewVerification(v.id, 'approved', tier)}
                          className={clsx(
                            'px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors',
                            tier === v.badgeType
                              ? 'bg-[#1769FF] hover:bg-blue-600 text-white'
                              : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-[#1769FF]'
                          )}
                        >
                          <Check size={13} />
                          <span>Approve {tier}</span>
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => handleReviewVerification(v.id, 'rejected')}
                        className="px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <X size={13} />
                        <span>Decline</span>
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )
        ) : activeTab === 'users' ? (
          <div className="divide-y divide-slate-200/80 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            {usersList.map((u) => (
              <div
                key={u.id}
                className="p-3.5 flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img src={safeAvatarSrc(u.avatar, u.name)} alt={u.name} className="w-9 h-9 rounded-full object-cover" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-sm text-[#0A192F] dark:text-white truncate">{u.name}</span>
                      <VerifiedBadge isVerified={u.isVerified} badgeType={u.badgeType} size={13} />
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      @{u.username} · {u.role}
                      {u.isSuspended && ' · Suspended'}
                      {u.isBanned && ' · Banned'}
                    </p>
                  </div>
                </div>

                {u.id !== user?.id && (
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <select
                      aria-label={`Role for ${u.username}`}
                      value={u.role}
                      onChange={(e) => handleUpdateUser(u.id, { role: e.target.value })}
                      className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 font-semibold cursor-pointer"
                    >
                      <option value="user">User</option>
                      <option value="moderator">Moderator</option>
                      <option value="admin">Admin</option>
                    </select>
                    <select
                      aria-label={`Badge color for ${u.username}`}
                      value={u.badgeType || 'blue'}
                      onChange={(e) =>
                        handleUpdateUser(u.id, {
                          isVerified: true,
                          badgeType: e.target.value as 'blue' | 'gold' | 'silver',
                        })
                      }
                      className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 font-semibold cursor-pointer"
                    >
                      <option value="blue">Blue badge</option>
                      <option value="gold">Gold badge</option>
                      <option value="silver">Silver badge</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => handleUpdateUser(u.id, { isVerified: !u.isVerified })}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold text-slate-700 dark:text-slate-200 hover:border-[#1769FF] cursor-pointer"
                    >
                      {u.isVerified ? 'Unverify' : 'Verify'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleUpdateUser(u.id, { isSuspended: !u.isSuspended })}
                      className="px-2.5 py-1.5 rounded-lg border border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-300 font-semibold hover:bg-amber-50 dark:hover:bg-amber-950/40 cursor-pointer"
                    >
                      {u.isSuspended ? 'Unsuspend' : 'Suspend'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleUpdateUser(u.id, { isBanned: !u.isBanned })}
                      className="px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Ban size={12} />
                      <span>{u.isBanned ? 'Unban' : 'Ban'}</span>
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : activeTab === 'posts' ? (
          <div className="space-y-3">
            {postsList.map((p) => (
              <div
                key={p.id}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-start justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#0A192F] dark:text-white">
                    {p.author.name}{' '}
                    <span className="font-normal text-slate-500">
                      @{p.author.username} · {formatDistanceToNow(new Date(p.createdAt), { addSuffix: true })}
                    </span>
                  </p>
                  <p className="text-sm text-slate-700 dark:text-slate-300 mt-1 break-words">{p.content}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeletePost(p.id)}
                  aria-label="Remove post"
                  className="p-2 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 shrink-0 cursor-pointer"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
        ) : auditLogs.length === 0 ? (
          <div className="p-10 text-center text-slate-500 dark:text-slate-400 text-xs">
            No administrative actions recorded yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-200/80 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            {auditLogs.map((entry) => (
              <div
                key={entry.id}
                className="p-3.5 bg-white dark:bg-slate-900 flex items-start justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#0A192F] dark:text-white">
                    <span className="font-mono text-[#1769FF]">{entry.action}</span>{' '}
                    <span className="font-normal text-slate-500 dark:text-slate-400">
                      on {entry.targetType}
                      {entry.targetId !== null ? ` #${entry.targetId}` : ''}
                    </span>
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    By {entry.actor ? `${entry.actor.name} (@${entry.actor.username})` : 'System'} ·{' '}
                    {formatDistanceToNow(new Date(entry.createdAt), { addSuffix: true })}
                  </p>
                  {entry.details && (
                    <p className="text-[11px] font-mono text-slate-600 dark:text-slate-300 mt-1 break-all">
                      {entry.details}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
