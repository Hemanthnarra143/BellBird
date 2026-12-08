import React, { useEffect, useState, useCallback } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { Heart, UserPlus, Bell, MessageCircle, Repeat2, AtSign } from 'lucide-react';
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

export default function Notifications() {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const setUnreadNotifications = useAuthStore((state) => state.setUnreadNotifications);

  const loadNotifications = useCallback(async () => {
    try {
      const res = await apiFetch('/api/notifications');
      if (res.ok) {
        const data = await res.json();
        setNotifications(Array.isArray(data) ? data : []);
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

  const renderIcon = (type: string) => {
    switch (type) {
      case 'like':
        return <Heart size={20} className="text-rose-500" fill="currentColor" />;
      case 'comment':
        return <MessageCircle size={20} className="text-[#1769FF]" />;
      case 'repost':
        return <Repeat2 size={20} className="text-emerald-500" />;
      case 'mention':
        return <AtSign size={20} className="text-indigo-500" />;
      case 'follow':
        return <UserPlus size={20} className="text-[#1769FF]" />;
      default:
        return <Bell size={20} className="text-slate-400" />;
    }
  };

  return (
    <div className="w-full bg-white dark:bg-slate-950 pb-24 min-h-screen transition-colors">
      <header className="sticky top-0 z-10 bg-white/90 dark:bg-slate-950/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 py-3 flex items-center justify-between">
        <h1 className="text-lg font-bold text-[#0A192F] dark:text-white">Notifications</h1>
        <TranslationHeaderWidget />
      </header>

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
      ) : notifications.length === 0 ? (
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
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 line-clamp-2 pl-9">
                    {notif.post.content}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
