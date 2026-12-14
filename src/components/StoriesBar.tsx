import React, { useEffect, useState, useRef } from 'react';
import { Plus, X, Image as ImageIcon, Eye, Trash2, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { useAuthStore } from '../store/useStore';
import { apiFetch } from '../lib/api';
import { safeAvatarSrc } from '../utils/avatarFallback';
import { compressImage } from '../utils/imageUtils';
import VerifiedBadge from './VerifiedBadge';
import clsx from 'clsx';

export interface StoryItem {
  id: string;
  userId: string;
  mediaUrl: string | null;
  mediaType: 'text' | 'image' | 'video';
  caption: string;
  bgColor: string;
  expiresAt: string;
  createdAt: string;
  viewsCount: number;
  viewedByMe: boolean;
  myReaction: string | null;
  reactions: Array<{ emoji: string; count: number }>;
  author: {
    id: string;
    name: string;
    username: string;
    avatar: string;
    isVerified?: boolean;
    badgeType?: 'blue' | 'gold' | 'silver';
  };
}

const STORY_BG_COLORS = [
  '#1769FF',
  '#0A192F',
  '#0F766E',
  '#B45309',
  '#BE123C',
  '#4338CA',
];

const QUICK_REACTIONS = ['🔥', '❤️', '👏', '😂', '🙌'];

export default function StoriesBar() {
  const user = useAuthStore((s) => s.user);
  const [stories, setStories] = useState<StoryItem[]>([]);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);

  // Composer state
  const [caption, setCaption] = useState('');
  const [bgColor, setBgColor] = useState(STORY_BG_COLORS[0]);
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const loadStories = async () => {
    try {
      const res = await apiFetch('/api/stories');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) setStories(data);
      }
    } catch {
      // ignore transient error
    }
  };

  useEffect(() => {
    loadStories();
    const onCreated = (e: Event) => {
      const incoming = (e as CustomEvent).detail as StoryItem;
      if (!incoming?.id) return;
      setStories((prev) => (prev.some((s) => s.id === incoming.id) ? prev : [incoming, ...prev]));
    };
    window.addEventListener('bellbird:story-created', onCreated);
    return () => window.removeEventListener('bellbird:story-created', onCreated);
  }, []);

  const activeStory = viewerIndex !== null ? stories[viewerIndex] : null;

  // Record view whenever active story changes
  useEffect(() => {
    if (!activeStory || !user) return;
    if (!activeStory.viewedByMe) {
      apiFetch(`/api/stories/${activeStory.id}/view`, {
        method: 'POST',
        body: JSON.stringify({}),
      })
        .then((res) => {
          if (res.ok) {
            setStories((prev) =>
              prev.map((s) =>
                s.id === activeStory.id
                  ? { ...s, viewedByMe: true, viewsCount: s.viewsCount + 1 }
                  : s
              )
            );
          }
        })
        .catch(() => {});
    }
  }, [activeStory?.id, user]);

  const handleReact = async (emoji: string) => {
    if (!activeStory || !user) return;
    const res = await apiFetch(`/api/stories/${activeStory.id}/view`, {
      method: 'POST',
      body: JSON.stringify({ reaction: emoji }),
    });
    if (res.ok) {
      setStories((prev) =>
        prev.map((s) => {
          if (s.id !== activeStory.id) return s;
          const prevEmoji = s.myReaction;
          const counts = new Map(s.reactions.map((r) => [r.emoji, r.count]));
          if (prevEmoji && counts.has(prevEmoji)) {
            const nextVal = (counts.get(prevEmoji) || 1) - 1;
            if (nextVal <= 0) counts.delete(prevEmoji);
            else counts.set(prevEmoji, nextVal);
          }
          counts.set(emoji, (counts.get(emoji) || 0) + 1);
          return {
            ...s,
            myReaction: emoji,
            reactions: Array.from(counts.entries()).map(([e, c]) => ({ emoji: e, count: c })),
          };
        })
      );
    }
  };

  const handleDeleteStory = async (storyId: string) => {
    const res = await apiFetch(`/api/stories/${storyId}`, { method: 'DELETE' });
    if (res.ok) {
      setStories((prev) => prev.filter((s) => s.id !== storyId));
      setViewerIndex(null);
    }
  };

  const handleStoryImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setIsUploading(true);
    try {
      const compressed = await compressImage(file, 1080, 1440, 0.84);
      setMediaUrl(compressed);
    } catch (err: any) {
      setError(err?.message || 'Could not process image.');
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  const handlePublishStory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!caption.trim() && !mediaUrl) {
      setError('Add a short caption or upload a photo.');
      return;
    }
    setIsSubmitting(true);
    setError(null);
    try {
      const res = await apiFetch('/api/stories', {
        method: 'POST',
        body: JSON.stringify({
          mediaUrl,
          mediaType: mediaUrl ? 'image' : 'text',
          caption: caption.trim(),
          bgColor,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not publish story');
      if (data?.id) {
        setStories((prev) => (prev.some((s) => s.id === data.id) ? prev : [data, ...prev]));
      }
      setCaption('');
      setMediaUrl(null);
      setComposerOpen(false);
    } catch (err: any) {
      setError(err?.message || 'Failed to publish story.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="border-b border-slate-200/80 dark:border-slate-800 px-4 py-3 bg-white dark:bg-slate-950">
      <div className="flex items-center gap-3.5 overflow-x-auto pb-1 scrollbar-none">
        {/* Add Story CTA */}
        <button
          type="button"
          onClick={() => setComposerOpen(true)}
          className="flex flex-col items-center gap-1.5 shrink-0 group cursor-pointer"
        >
          <div className="relative w-14 h-14 rounded-full p-[2px] border-2 border-dashed border-slate-300 dark:border-slate-700 group-hover:border-[#1769FF] transition-colors flex items-center justify-center">
            <img
              src={safeAvatarSrc(user?.avatar, user?.name || 'You')}
              alt="Add story"
              className="w-full h-full rounded-full object-cover"
            />
            <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-[#1769FF] text-white flex items-center justify-center border-2 border-white dark:border-slate-950">
              <Plus size={12} strokeWidth={3} />
            </span>
          </div>
          <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 max-w-[64px] truncate">
            Add story
          </span>
        </button>

        {/* Active 24h Stories */}
        {stories.map((story, idx) => (
          <button
            key={story.id}
            type="button"
            onClick={() => setViewerIndex(idx)}
            className="flex flex-col items-center gap-1.5 shrink-0 group cursor-pointer"
          >
            <div
              className={clsx(
                'w-14 h-14 rounded-full p-[2.5px] transition-transform group-hover:scale-105',
                story.viewedByMe
                  ? 'bg-slate-300 dark:bg-slate-700'
                  : 'bg-gradient-to-tr from-[#1769FF] via-sky-400 to-indigo-500'
              )}
            >
              <div className="w-full h-full rounded-full bg-white dark:bg-slate-950 p-[2px]">
                <img
                  src={safeAvatarSrc(story.author.avatar, story.author.name)}
                  alt={story.author.name}
                  className="w-full h-full rounded-full object-cover"
                />
              </div>
            </div>
            <span className="text-[11px] font-medium text-slate-700 dark:text-slate-300 max-w-[64px] truncate">
              {story.author.username}
            </span>
          </button>
        ))}

        {stories.length === 0 && (
          <div className="text-xs text-slate-400 dark:text-slate-500 pl-1">
            Share a 24-hour story with your followers
          </div>
        )}
      </div>

      {/* Story Composer Modal */}
      {composerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Create 24-hour story"
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setComposerOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleStoryImage} />
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#0A192F] dark:text-white">Create 24-Hour Story</h3>
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handlePublishStory} className="p-4 space-y-4">
              {/* Live Story Preview */}
              <div
                className="relative h-64 rounded-2xl overflow-hidden flex items-center justify-center p-6 text-center text-white"
                style={{ backgroundColor: bgColor }}
              >
                {mediaUrl && (
                  <img
                    src={mediaUrl}
                    alt="Story preview"
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                )}
                {mediaUrl && <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />}
                <p className="relative z-10 text-lg font-bold leading-snug drop-shadow-sm break-words max-w-full">
                  {caption || 'Your 24-hour update...'}
                </p>
                {mediaUrl && (
                  <button
                    type="button"
                    onClick={() => setMediaUrl(null)}
                    className="absolute top-3 right-3 z-10 p-1.5 rounded-full bg-black/60 text-white hover:bg-black cursor-pointer"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              <textarea
                rows={2}
                maxLength={240}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Write a story caption..."
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white resize-none focus:border-[#1769FF] focus:outline-none"
              />

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {STORY_BG_COLORS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      aria-label={`Select background ${color}`}
                      onClick={() => setBgColor(color)}
                      className={clsx(
                        'w-6 h-6 rounded-full cursor-pointer transition-transform',
                        bgColor === color && 'ring-2 ring-offset-2 ring-[#1769FF] dark:ring-offset-slate-900 scale-110'
                      )}
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  disabled={isUploading}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#1769FF] cursor-pointer"
                >
                  {isUploading ? <Loader2 size={14} className="animate-spin" /> : <ImageIcon size={14} />}
                  <span>Add photo</span>
                </button>
              </div>

              {error && <p className="text-xs text-red-500 font-medium">{error}</p>}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setComposerOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || isUploading}
                  className="px-5 py-2 rounded-xl bg-[#1769FF] hover:bg-blue-600 text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
                >
                  {isSubmitting ? 'Publishing...' : 'Share Story'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Full-Screen Story Viewer */}
      {activeStory && viewerIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${activeStory.author.name}'s story`}
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
          onClick={() => setViewerIndex(null)}
        >
          <div
            className="relative w-full max-w-sm h-[560px] max-h-[85vh] rounded-3xl overflow-hidden shadow-2xl flex flex-col justify-between text-white"
            style={{ backgroundColor: activeStory.bgColor }}
            onClick={(e) => e.stopPropagation()}
          >
            {activeStory.mediaUrl && (
              <>
                <img
                  src={activeStory.mediaUrl}
                  alt={activeStory.caption || 'Story media'}
                  className="absolute inset-0 w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-black/75" />
              </>
            )}

            {/* Top bar */}
            <div className="relative z-10 p-4 space-y-3">
              <div className="flex gap-1">
                {stories.map((s, i) => (
                  <div
                    key={s.id}
                    className={clsx(
                      'h-1 flex-1 rounded-full transition-colors',
                      i <= viewerIndex ? 'bg-white' : 'bg-white/30'
                    )}
                  />
                ))}
              </div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <img
                    src={safeAvatarSrc(activeStory.author.avatar, activeStory.author.name)}
                    alt={activeStory.author.name}
                    className="w-9 h-9 rounded-full object-cover border border-white/40"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1 text-sm font-bold truncate">
                      <span className="truncate">{activeStory.author.name}</span>
                      <VerifiedBadge isVerified={activeStory.author.isVerified} badgeType={activeStory.author.badgeType} size={13} />
                    </div>
                    <p className="text-[11px] text-white/75 tabular-nums">
                      {formatDistanceToNow(new Date(activeStory.createdAt), { addSuffix: true })}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  {user && (user.id === activeStory.userId || user.role === 'admin') && (
                    <button
                      type="button"
                      onClick={() => handleDeleteStory(activeStory.id)}
                      aria-label="Delete story"
                      className="p-2 rounded-full hover:bg-white/15 cursor-pointer"
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setViewerIndex(null)}
                    aria-label="Close story viewer"
                    className="p-2 rounded-full hover:bg-white/15 cursor-pointer"
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>
            </div>

            {/* Center Caption */}
            <div className="relative z-10 px-6 text-center">
              {activeStory.caption && (
                <p className="text-xl font-bold leading-snug drop-shadow-md break-words">
                  {activeStory.caption}
                </p>
              )}
            </div>

            {/* Prev / Next Arrows */}
            {viewerIndex > 0 && (
              <button
                type="button"
                aria-label="Previous story"
                onClick={() => setViewerIndex(viewerIndex - 1)}
                className="absolute left-2 top-1/2 -translate-y-1/2 z-20 p-2 rounded-full bg-black/35 hover:bg-black/60 cursor-pointer"
              >
                <ChevronLeft size={20} />
              </button>
            )}
            {viewerIndex < stories.length - 1 && (
              <button
                type="button"
                aria-label="Next story"
                onClick={() => setViewerIndex(viewerIndex + 1)}
                className="absolute right-2 top-1/2 -translate-y-1/2 z-20 p-2 rounded-full bg-black/35 hover:bg-black/60 cursor-pointer"
              >
                <ChevronRight size={20} />
              </button>
            )}

            {/* Bottom Views & Reactions */}
            <div className="relative z-10 p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs text-white/80">
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Eye size={14} />
                  {activeStory.viewsCount} {activeStory.viewsCount === 1 ? 'view' : 'views'}
                </span>
                {activeStory.reactions.length > 0 && (
                  <div className="flex items-center gap-2 tabular-nums">
                    {activeStory.reactions.map((r) => (
                      <span key={r.emoji}>
                        {r.emoji} {r.count}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 bg-black/35 backdrop-blur-sm rounded-2xl p-2">
                {QUICK_REACTIONS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => handleReact(emoji)}
                    className={clsx(
                      'flex-1 py-1.5 rounded-xl text-lg transition-transform hover:scale-110 cursor-pointer',
                      activeStory.myReaction === emoji ? 'bg-white/25' : 'hover:bg-white/10'
                    )}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
