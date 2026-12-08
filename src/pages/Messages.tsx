import React, { useEffect, useState, useRef } from 'react';
import { useAuthStore } from '../store/useStore';
import { apiFetch } from '../lib/api';
import { Send, ArrowLeft, Users, MessageSquare, Hash } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { safeAvatarSrc } from '../utils/avatarFallback';
import clsx from 'clsx';

interface ChatUser {
  id: string;
  name: string;
  username: string;
  avatar: string;
}

interface GroupRoom {
  roomId: string;
  name: string;
  description: string;
}

interface ChatMessage {
  id: string;
  senderId: string;
  receiverId?: string | null;
  groupRoomId?: string | null;
  content: string;
  createdAt: string;
  sender?: ChatUser | null;
}

export default function Messages() {
  const user = useAuthStore((state) => state.user);
  const [tab, setTab] = useState<'direct' | 'groups'>('direct');
  const [directList, setDirectList] = useState<Array<{ user: ChatUser; lastMessage: ChatMessage | null }>>([]);
  const [groups, setGroups] = useState<GroupRoom[]>([]);
  const [activeDirect, setActiveDirect] = useState<ChatUser | null>(null);
  const [activeGroup, setActiveGroup] = useState<GroupRoom | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);

  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const res = await apiFetch('/api/conversations');
        if (res.ok && !cancelled) {
          const data = await res.json();
          setDirectList(Array.isArray(data.direct) ? data.direct : []);
          setGroups(Array.isArray(data.groups) ? data.groups : []);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Scroll to newest message
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  // Listen for live WebSocket messages
  useEffect(() => {
    const onLiveMessage = (e: Event) => {
      const msg = (e as CustomEvent).detail as ChatMessage;
      if (!msg?.id) return;

      if (msg.groupRoomId && activeGroup && msg.groupRoomId === activeGroup.roomId) {
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      } else if (!msg.groupRoomId && activeDirect) {
        const matchesDirect =
          (msg.senderId === activeDirect.id && msg.receiverId === user?.id) ||
          (msg.senderId === user?.id && msg.receiverId === activeDirect.id);
        if (matchesDirect) {
          setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
        }
      }
    };

    window.addEventListener('bellbird:message', onLiveMessage);
    return () => window.removeEventListener('bellbird:message', onLiveMessage);
  }, [activeDirect, activeGroup, user?.id]);

  const openDirectChat = async (target: ChatUser) => {
    setActiveGroup(null);
    setActiveDirect(target);
    try {
      const res = await apiFetch(`/api/messages/${target.id}`);
      if (res.ok) {
        const data = await res.json();
        setMessages(Array.isArray(data) ? data : []);
      }
    } catch {
      setMessages([]);
    }
  };

  const openGroupRoom = async (room: GroupRoom) => {
    setActiveDirect(null);
    setActiveGroup(room);
    try {
      const res = await apiFetch(`/api/messages/group/${encodeURIComponent(room.roomId)}`);
      if (res.ok) {
        const data = await res.json();
        setMessages(Array.isArray(data) ? data : []);
      }
    } catch {
      setMessages([]);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || sending || (!activeDirect && !activeGroup)) return;
    setSending(true);

    try {
      const payload = activeGroup
        ? { groupRoomId: activeGroup.roomId, groupName: activeGroup.name, content: input.trim() }
        : { receiverId: activeDirect!.id, content: input.trim() };

      const res = await apiFetch('/api/messages', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        const created = await res.json();
        setMessages((prev) => (prev.some((m) => m.id === created.id) ? prev : [...prev, created]));
        setInput('');
      }
    } finally {
      setSending(false);
    }
  };

  const hasActiveThread = Boolean(activeDirect || activeGroup);

  return (
    <div className="w-full bg-white dark:bg-slate-950 h-[calc(100vh-4rem)] md:h-screen flex flex-col md:flex-row relative transition-colors">
      {/* Conversations & Group Rooms List */}
      <div
        className={clsx(
          'w-full md:w-72 md:border-r border-slate-200 dark:border-slate-800 flex flex-col h-full',
          hasActiveThread ? 'hidden md:flex' : 'flex'
        )}
      >
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-3">
          <h1 className="text-lg font-bold text-[#0A192F] dark:text-white">Messages</h1>
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-xl text-xs font-bold">
            <button
              type="button"
              onClick={() => setTab('direct')}
              className={clsx(
                'py-2 rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer',
                tab === 'direct'
                  ? 'bg-white dark:bg-slate-800 text-[#1769FF] shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              )}
            >
              <MessageSquare size={13} />
              <span>Direct</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('groups')}
              className={clsx(
                'py-2 rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer',
                tab === 'groups'
                  ? 'bg-white dark:bg-slate-800 text-[#1769FF] shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              )}
            >
              <Users size={13} />
              <span>Groups</span>
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
          {loading ? (
            <div className="p-4 space-y-3 animate-pulse">
              {[1, 2, 3].map((i) => (
                <div key={i} className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-slate-200 dark:bg-slate-800" />
                  <div className="flex-1 space-y-1.5">
                    <div className="h-3.5 w-24 bg-slate-200 dark:bg-slate-800 rounded" />
                    <div className="h-3 w-36 bg-slate-100 dark:bg-slate-900 rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : tab === 'direct' ? (
            directList.length === 0 ? (
              <p className="p-6 text-xs text-slate-500 text-center">No contacts available yet.</p>
            ) : (
              directList.map((conv) => (
                <button
                  key={conv.user.id}
                  type="button"
                  onClick={() => openDirectChat(conv.user)}
                  className={clsx(
                    'w-full p-3.5 flex items-center gap-3 text-left transition-colors cursor-pointer',
                    activeDirect?.id === conv.user.id
                      ? 'bg-blue-50/70 dark:bg-blue-950/40'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-900'
                  )}
                >
                  <img
                    src={safeAvatarSrc(conv.user.avatar, conv.user.name)}
                    className="w-10 h-10 rounded-full object-cover shrink-0 bg-slate-200 dark:bg-slate-800"
                    alt={conv.user.name}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-baseline gap-1">
                      <span className="font-bold text-sm text-[#0A192F] dark:text-white truncate">
                        {conv.user.name}
                      </span>
                      {conv.lastMessage && (
                        <span className="text-[11px] text-slate-400 shrink-0 tabular-nums">
                          {formatDistanceToNow(new Date(conv.lastMessage.createdAt), { addSuffix: false })}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {conv.lastMessage ? conv.lastMessage.content : `@${conv.user.username}`}
                    </p>
                  </div>
                </button>
              ))
            )
          ) : (
            groups.map((room) => (
              <button
                key={room.roomId}
                type="button"
                onClick={() => openGroupRoom(room)}
                className={clsx(
                  'w-full p-3.5 flex items-start gap-3 text-left transition-colors cursor-pointer',
                  activeGroup?.roomId === room.roomId
                    ? 'bg-blue-50/70 dark:bg-blue-950/40'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-900'
                )}
              >
                <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#1769FF] flex items-center justify-center shrink-0">
                  <Hash size={18} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-sm text-[#0A192F] dark:text-white truncate">{room.name}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5">
                    {room.description}
                  </p>
                </div>
              </button>
            ))
          )}
        </div>
      </div>

      {/* Active Chat Panel */}
      <div
        className={clsx(
          'flex-1 flex flex-col h-full bg-white dark:bg-slate-950',
          !hasActiveThread ? 'hidden md:flex' : 'flex'
        )}
      >
        {hasActiveThread ? (
          <>
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setActiveDirect(null);
                  setActiveGroup(null);
                }}
                aria-label="Back to conversations"
                className="md:hidden p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                <ArrowLeft size={19} />
              </button>

              {activeDirect ? (
                <>
                  <img
                    src={safeAvatarSrc(activeDirect.avatar, activeDirect.name)}
                    className="w-9 h-9 rounded-full object-cover"
                    alt={activeDirect.name}
                  />
                  <div>
                    <h2 className="font-bold text-sm text-[#0A192F] dark:text-white">{activeDirect.name}</h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">@{activeDirect.username}</p>
                  </div>
                </>
              ) : (
                <>
                  <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#1769FF] flex items-center justify-center">
                    <Users size={18} />
                  </div>
                  <div>
                    <h2 className="font-bold text-sm text-[#0A192F] dark:text-white">{activeGroup?.name}</h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Community group room</p>
                  </div>
                </>
              )}
            </div>

            <div className="flex-1 p-4 overflow-y-auto flex flex-col gap-3">
              {messages.length === 0 ? (
                <div className="m-auto text-center text-slate-400 text-xs py-8">
                  No messages yet. Say hello to start the conversation!
                </div>
              ) : (
                messages.map((msg) => {
                  const isMine = msg.senderId === user?.id;
                  return (
                    <div key={msg.id} className={clsx('flex flex-col', isMine ? 'items-end' : 'items-start')}>
                      {!isMine && activeGroup && msg.sender && (
                        <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-0.5 px-1">
                          {msg.sender.name}
                        </span>
                      )}
                      <div
                        className={clsx(
                          'max-w-[78%] px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed',
                          isMine
                            ? 'bg-[#1769FF] text-white rounded-br-sm'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-bl-sm'
                        )}
                      >
                        <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                      </div>
                      <span className="text-[10px] text-slate-400 mt-1 px-1 tabular-nums">
                        {formatDistanceToNow(new Date(msg.createdAt), { addSuffix: true })}
                      </span>
                    </div>
                  );
                })
              )}
              <div ref={bottomRef} />
            </div>

            <div className="p-3 border-t border-slate-200 dark:border-slate-800 shrink-0">
              <form onSubmit={handleSend} className="flex gap-2">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={activeGroup ? `Message #${activeGroup.name}` : `Message ${activeDirect?.name}`}
                  className="flex-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-full px-4 py-2.5 text-sm text-slate-900 dark:text-white focus:border-[#1769FF] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!input.trim() || sending}
                  aria-label="Send message"
                  className="p-2.5 bg-[#1769FF] text-white rounded-full hover:bg-blue-600 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <Send size={18} />
                </button>
              </form>
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-[#1769FF] flex items-center justify-center mb-3">
              <MessageSquare size={22} />
            </div>
            <h2 className="text-lg font-bold text-[#0A192F] dark:text-white mb-1">Select a conversation</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs">
              Chat 1-on-1 in Direct messages or join a real-time community room under Groups.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
