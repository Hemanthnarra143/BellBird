import { useEffect } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { apiFetch, getActiveAuthToken } from '../lib/api';
import { useAuthStore } from '../store/useStore';

let activeSocket: WebSocket | null = null;

export function sendRealtimeEvent(payload: Record<string, unknown>): boolean {
  if (activeSocket && activeSocket.readyState === WebSocket.OPEN) {
    try {
      activeSocket.send(JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

/**
 * 1. Hydrates Firebase Auth sessions on mount and syncs profile + bookmarks.
 * 2. Maintains a live WebSocket (/ws) connection with exponential backoff for
 *    real-time profile updates, feed posts, direct/group chat, presence, typing,
 *    read receipts, stories, and notifications.
 */
export function useRealtimeSync() {
  const user = useAuthStore((state) => state.user);
  const token = useAuthStore((state) => state.token);
  const login = useAuthStore((state) => state.login);
  const setAuthReady = useAuthStore((state) => state.setAuthReady);
  const updateUser = useAuthStore((state) => state.updateUser);
  const setBookmarks = useAuthStore((state) => state.setBookmarks);
  const setUnreadNotifications = useAuthStore((state) => state.setUnreadNotifications);
  const incrementUnreadNotifications = useAuthStore((state) => state.incrementUnreadNotifications);
  const setOnlineUserIds = useAuthStore((state) => state.setOnlineUserIds);

  // Sync Firebase Auth session across reloads (with fallback timeout so boot never stalls)
  useEffect(() => {
    let settled = false;
    const finishBoot = () => {
      if (!settled) {
        settled = true;
        setAuthReady(true);
      }
    };

    const bootTimeout = setTimeout(finishBoot, 2500);

    let unsubscribe = () => {};
    try {
      unsubscribe = onAuthStateChanged(
        auth,
        async (fbUser) => {
          if (fbUser) {
            try {
              const idToken = await fbUser.getIdToken();
              const res = await fetch('/api/auth/me', {
                headers: { Authorization: `Bearer ${idToken}` },
              });
              if (res.ok) {
                const data = await res.json();
                if (data.user) {
                  settled = true;
                  clearTimeout(bootTimeout);
                  login(data.user, idToken);
                  return;
                }
              }
            } catch (err) {
              console.warn('[AuthSync] Could not sync Firebase session:', err);
            }
          }
          clearTimeout(bootTimeout);
          finishBoot();
        },
        (err) => {
          console.warn('[AuthSync] Auth listener error:', err);
          clearTimeout(bootTimeout);
          finishBoot();
        }
      );
    } catch (err) {
      console.warn('[AuthSync] Failed to attach auth listener:', err);
      clearTimeout(bootTimeout);
      finishBoot();
    }

    return () => {
      clearTimeout(bootTimeout);
      unsubscribe();
    };
  }, [login, setAuthReady]);

  // Hydrate bookmarks & unread notification badge when logged in
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      try {
        const [bmRes, notifRes] = await Promise.all([
          apiFetch('/api/bookmarks'),
          apiFetch('/api/notifications'),
        ]);
        if (!cancelled && bmRes.ok) {
          const bmData = await bmRes.json();
          if (Array.isArray(bmData)) {
            setBookmarks(bmData.map((p: { id: string }) => p.id));
          }
        }
        if (!cancelled && notifRes.ok) {
          const notifData = await notifRes.json();
          if (Array.isArray(notifData)) {
            setUnreadNotifications(notifData.filter((n: { read: boolean }) => !n.read).length);
          }
        }
      } catch {
        // ignore transient errors
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id, setBookmarks, setUnreadNotifications]);

  // WebSocket real-time hub
  useEffect(() => {
    if (typeof window === 'undefined' || !('WebSocket' in window)) return;

    let ws: WebSocket | null = null;
    let closed = false;
    let attempt = 0;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const connect = async () => {
      if (closed) return;
      try {
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const wsUrl = `${protocol}//${window.location.host}/ws`;
        ws = new WebSocket(wsUrl);
        activeSocket = ws;

        ws.onopen = async () => {
          attempt = 0;
          const activeToken = await getActiveAuthToken();
          if (activeToken && ws?.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'AUTH', token: activeToken }));
          }
        };

        ws.onmessage = (evt) => {
          try {
            const payload = JSON.parse(evt.data);
            const { event, data } = payload || {};
            if (!event) return;

            if (event === 'CONNECTED' && Array.isArray(data?.onlineUserIds)) {
              setOnlineUserIds(data.onlineUserIds);
            } else if (event === 'PRESENCE_UPDATE' && Array.isArray(data?.onlineUserIds)) {
              setOnlineUserIds(data.onlineUserIds);
            } else if (event === 'USER_UPDATED' && data) {
              const current = useAuthStore.getState().user;
              if (current && (data.id === current.id || data.username === current.username)) {
                updateUser(data);
              }
              window.dispatchEvent(new CustomEvent('bellbird:user-updated', { detail: data }));
            } else if (event === 'NEW_POST' && data) {
              window.dispatchEvent(new CustomEvent('bellbird:new-post', { detail: data }));
            } else if (event === 'POST_UPDATED' && data) {
              window.dispatchEvent(new CustomEvent('bellbird:post-updated', { detail: data }));
            } else if (event === 'POST_DELETED' && data) {
              window.dispatchEvent(new CustomEvent('bellbird:post-deleted', { detail: data }));
            } else if (event === 'STORY_CREATED' && data) {
              window.dispatchEvent(new CustomEvent('bellbird:story-created', { detail: data }));
            } else if (event === 'NOTIFICATION' && data) {
              incrementUnreadNotifications();
              window.dispatchEvent(new CustomEvent('bellbird:notification', { detail: data }));
            } else if (event === 'MESSAGE' && data) {
              window.dispatchEvent(new CustomEvent('bellbird:message', { detail: data }));
            } else if (event === 'TYPING' && data) {
              window.dispatchEvent(new CustomEvent('bellbird:typing', { detail: data }));
            } else if (event === 'MESSAGES_READ' && data) {
              window.dispatchEvent(new CustomEvent('bellbird:messages-read', { detail: data }));
            }
          } catch {
            // ignore malformed message
          }
        };

        ws.onclose = () => {
          if (activeSocket === ws) activeSocket = null;
          if (closed) return;
          const delay = Math.min(30000, 1500 * Math.pow(1.6, attempt));
          attempt += 1;
          reconnectTimer = setTimeout(connect, delay);
        };

        ws.onerror = () => {
          ws?.close();
        };
      } catch {
        const delay = Math.min(30000, 2000 * Math.pow(1.6, attempt));
        attempt += 1;
        reconnectTimer = setTimeout(connect, delay);
      }
    };

    connect();

    return () => {
      closed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (ws) {
        if (activeSocket === ws) activeSocket = null;
        ws.close();
      }
    };
  }, [user?.id, token, updateUser, incrementUnreadNotifications, setOnlineUserIds]);
}
