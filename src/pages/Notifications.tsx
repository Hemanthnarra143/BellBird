import React, { useEffect, useState, useCallback } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { Heart, UserPlus, Bell, MessageCircle, Repeat2, AtSign, Quote, Check, X, Lock } from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../lib/api';
import { useAuthStore } from '../store/useStore';
import TranslationHeaderWidget from '../components/TranslationHeaderWidget';
import { safeAvatarSrc } from '../utils/avatarFallback';
import clsx from 'clsx';

interface NotificationItem {
  id: string;
  type: string;
  message?: string | null;
  read: boolean;
  createdAt: string;
  actor: {
    id: string;
    name: string;
    username: string;
    avatar: string;
  } | null;
  post: {
    id: number;
    content: string;
  } | null;
}

interface FollowRequestItem {
  id: string;
  requesterId: string;
  status: string;
  createdAt: string;
  requester: {
    id: string;
    name: string;
    username: string;
    avatar: string;
  };
}

export default function Notifications() {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [followRequests, setFollowRequests] = useState<FollowRequestItem[]>([]);
  const [busyReqId, setBusyReqId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const setUnreadNotifications = useAuthStore((state) => state.setUnreadNotifications);

  const loadNotifications = useCallback(async () => {
    try {
      const [notifRes, reqRes] = await Promise.all([
        apiFetch('/api/notifications'),
        apiFetch('/api/follow-requests'),
      ]);
      if (notifRes.ok) {
        const data = await notifRes.json();
        setNotifications(Array.isArray(data) ? data : []);
      }
      if (reqRes.ok) {
        const reqData = await reqRes.json();
        setFollowRequests(Array.isArray(reqData) ? reqData : []);
      }
      await apiFetch('/api/notifications/read', { method: 'POST' });
      setUnreadNotifications(0);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [setUnreadNotifications]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  useEffect(() => {
    const onLiveNotif = () => {
      loadNotifications();
    };
    window.addEventListener('bellbird:notification', onLiveNotif);
    return () => window.removeEventListener('bellbird:notification', onLiveNotif);
  }, [loadNotifications]);

  const handleFollowRequestAction = async (requestId: string, action: 'approve' | 'decline') => {
    setBusyReqId(requestId);
    try {
      const res = await apiFetch(`/api/follow-requests/${requestId}/${action}`, { method: 'POST' });
      if (res.ok) {
        setFollowRequests((prev) => prev.filter((r) => r.id !== requestId));
      }
    } finally {
      setBusyReqId(null);
    }
  };

  const renderIcon = (type: string) => {
    switch (type) {
      case 'like':
        return <Heart size={20} className="text-rose-500" fill="currentColor" />;
      case 'comment':
        return <MessageCircle size={20} className="text-[#1769FF]" />;
      case 'repost':
        return <Repeat2 size={20} className="text-emerald-500" />;
      case 'quote':
        return <Quote size={20} className="text-[#1769FF]" />;
      case 'mention':
        return <AtSign size={20} className="text-indigo-500" />;
      case 'follow':
      case 'follow_request':
        return <UserPlus size={20} className="text-[#1769FF]" />;
      default:
        return <Bell size={20} className="text-slate-400" />;
    }
  };

  return (
    <div className="w-full bg-white dark:bg-slate-950 pb-24 min-h-screen transition-colors">
      <header className="sticky top-0 z-10 bg-white/90 dark:bg-slate-950/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 py-3 flex items-center justify-between">
        <h1 className="text-lg font-bold text-[#0A192F] dark:text-white">Notifications</h1>
        <div className="flex items-center gap-2">
          <Link to="/settings" className="text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-[#1769FF]">
            Preferences
          </Link>
          <TranslationHeaderWidget />
        </div>
      </header>

      {/* Pending Private Account Follow Requests */}
      {followRequests.length > 0 && (
        <section className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40">
          <div className="px-4 py-2.5 flex items-center justify-between border-b border-slate-200/70 dark:border-slate-800/80">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
              <Lock size={13} className="text-[#1769FF]" />
              <span>Follow requests</span>
            </h2>
            <span className="text-xs font-mono tabular-nums font-semibold text-[#1769FF]">
              {followRequests.length}
            </span>
          </div>
          <div className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
            {followRequests.map((req) => (
              <div key={req.id} className="px-4 py-3 flex items-center justify-between gap-3">
                <Link to={`/profile/${req.requester.id}`} className="flex items-center gap-2.5 min-w-0">
                  <img
                    src={safeAvatarSrc(req.requester.avatar, req.requester.name)}
                    alt={req.requester.name}
                    className="w-9 h-9 rounded-full object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#0A192F] dark:text-white truncate">
                      {req.requester.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      @{req.requester.username} · {formatDistanceToNow(new Date(req.createdAt), { addSuffix: true })}
                    </p>
                  </div>
                </Link>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={busyReqId === req.id}
                    onClick={() => handleFollowRequestAction(req.id, 'approve')}
                    className="px-3 py-1.5 rounded-full bg-[#1769FF] hover:bg-blue-600 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Check size={13} />
                    <span>Approve</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyReqId === req.id}
                    onClick={() => handleFollowRequestAction(req.id, 'decline')}
                    className="px-3 py-1.5 rounded-full border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-red-400 hover:text-red-500 disabled:opacity-50 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <X size={13} />
                    <span>Decline</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {loading ? (
        <div className="divide-y divide-slate-100 dark:divide-slate-800 animate-pulse">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="p-4 flex gap-3.5">
              <div className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-800" />
              <div className="flex-1 space-y-2">
                <div className="h-3.5 w-48 bg-slate-200 dark:bg-slate-800 rounded" />
                <div className="h-3 w-64 bg-slate-100 dark:bg-slate-900 rounded" />
              </div>
            </div>
          ))}
        </div>
      ) : notifications.length === 0 && followRequests.length === 0 ? (
        <div className="p-12 text-center text-slate-500 dark:text-slate-400 flex flex-col items-center">
          <Bell size={40} className="text-slate-300 dark:text-slate-700 mb-3" />
          <p className="text-base font-bold text-[#0A192F] dark:text-white mb-1">All caught up</p>
          <p className="text-xs max-w-xs">
            When someone likes, replies, reposts, mentions, or follows you, it will appear here in real time.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
          {notifications.map((notif) => (
            <div
              key={notif.id}
              className={clsx(
                'p-4 flex gap-3.5 transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-900/50',
                !notif.read && 'bg-blue-50/40 dark:bg-blue-950/20'
              )}
            >
              <div className="shrink-0 pt-0.5">{renderIcon(notif.type)}</div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {notif.actor && (
                      <Link to={`/profile/${notif.actor.id}`} className="shrink-0">
                        <img
                          src={safeAvatarSrc(notif.actor.avatar, notif.actor.name)}
                          className="w-7 h-7 rounded-full object-cover"
                          alt={notif.actor.name}
                        />
                      </Link>
                    )}
                    <p className="text-sm text-slate-800 dark:text-slate-200 truncate">
                      {notif.actor ? (
                        <Link
                          to={`/profile/${notif.actor.id}`}
                          className="font-bold text-[#0A192F] dark:text-white hover:underline"
                        >
                          {notif.actor.name}
                        </Link>
                      ) : (
                        <span className="font-bold">BellBird</span>
                      )}{' '}
                      <span className="text-slate-600 dark:text-slate-400">
                        {notif.message || `interacted (${notif.type})`}
                      </span>
                    </p>
                  </div>
                  <time className="text-[11px] text-slate-400 shrink-0 tabular-nums">
                    {formatDistanceToNow(new Date(notif.createdAt), { addSuffix: false })}
                  </time>
                </div>

                {notif.post && (
                  <Link
                    to={`/post/${notif.post.id}`}
                    className="block text-xs text-slate-500 dark:text-slate-400 mt-1.5 line-clamp-2 pl-9 hover:text-[#1769FF]"
                  >
                    {notif.post.content}
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
