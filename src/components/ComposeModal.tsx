import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Image as ImageIcon,
  Video,
  Globe,
  Users,
  AtSign,
  Sparkles,
  AlertCircle,
  Upload,
  Loader2,
  Smile,
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { useAuthStore } from '../store/useStore';
import { apiFetch } from '../lib/api';
import { compressImage } from '../utils/imageUtils';
import { safeAvatarSrc } from '../utils/avatarFallback';
import VerifiedBadge from './VerifiedBadge';
import { useNavigate } from 'react-router-dom';
import clsx from 'clsx';

const MAX_CHARS = 500;
const MAX_MEDIA = 4;
const DRAFT_KEY = 'bellbird_compose_draft';

type PostVisibility = 'public' | 'followers' | 'mentioned';

interface AttachedMedia {
  id: string;
  url: string;
  type: 'image' | 'video' | 'gif';
  altText: string;
}

const REACTION_GIF_OPTIONS = [
  { slug: 'celebrate', label: 'Celebrate' },
  { slug: 'applause', label: 'Bravo' },
  { slug: 'fire', label: 'On Fire' },
  { slug: 'mindblown', label: 'Next Level' },
  { slug: 'shipit', label: 'Shipped' },
  { slug: 'coffee', label: 'Coffee' },
];

export default function ComposeModal() {
  const isComposeOpen = useAuthStore((state) => state.isComposeOpen);
  const quotedPostToCompose = useAuthStore((state) => state.quotedPostToCompose);
  const closeCompose = useAuthStore((state) => state.closeCompose);
  const triggerFeedRefresh = useAuthStore((state) => state.triggerFeedRefresh);
  const user = useAuthStore((state) => state.user);
  const navigate = useNavigate();

  const [content, setContent] = useState('');
  const [visibility, setVisibility] = useState<PostVisibility>('public');
  const [mediaItems, setMediaItems] = useState<AttachedMedia[]>([]);
  const [draftRestored, setDraftRestored] = useState(false);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [showGifPicker, setShowGifPicker] = useState(false);
  const [customUrlInput, setCustomUrlInput] = useState('');
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);

  // Restore saved draft when opening regular compose
  useEffect(() => {
    if (isComposeOpen) {
      if (!quotedPostToCompose) {
        try {
          const saved = localStorage.getItem(DRAFT_KEY);
          if (saved) {
            const parsed = JSON.parse(saved);
            if (typeof parsed.content === 'string' && parsed.content.trim()) {
              setContent(parsed.content);
              setDraftRestored(true);
            }
            if (parsed.visibility === 'followers' || parsed.visibility === 'mentioned' || parsed.visibility === 'public') {
              setVisibility(parsed.visibility);
            }
          } else {
            setVisibility(user?.isPrivate ? 'followers' : 'public');
          }
        } catch {
          setVisibility(user?.isPrivate ? 'followers' : 'public');
        }
      } else {
        setContent('');
        setVisibility(user?.isPrivate ? 'followers' : 'public');
        setDraftRestored(false);
      }
      setTimeout(() => textareaRef.current?.focus(), 50);
    } else {
      setMediaItems([]);
      setShowUrlInput(false);
      setShowGifPicker(false);
      setCustomUrlInput('');
      setUploadProgress(0);
      setError(null);
      setDraftRestored(false);
    }
  }, [isComposeOpen, quotedPostToCompose, user?.isPrivate]);

  // Auto-save text & visibility draft locally while composing
  useEffect(() => {
    if (!isComposeOpen || quotedPostToCompose) return;
    try {
      if (content.trim()) {
        localStorage.setItem(DRAFT_KEY, JSON.stringify({ content, visibility }));
      } else {
        localStorage.removeItem(DRAFT_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }, [content, visibility, isComposeOpen, quotedPostToCompose]);

  if (!isComposeOpen) return null;

  const charCount = content.length;
  const charsRemaining = MAX_CHARS - charCount;
  const isOverLimit = charsRemaining < 0;
  const canPost = content.trim().length > 0 && !isOverLimit && !isSubmitting && !isProcessing;
  const hasVideo = mediaItems.some((m) => m.type === 'video');
  const canAddImage = !hasVideo && mediaItems.length < MAX_MEDIA;

  const handleClearDraft = () => {
    setContent('');
    setMediaItems([]);
    setDraftRestored(false);
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {
      // ignore
    }
    textareaRef.current?.focus();
  };

  const handleImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setError(null);

    if (hasVideo) {
      setError('Remove the attached video before adding photos.');
      e.target.value = '';
      return;
    }

    const remainingSlots = MAX_MEDIA - mediaItems.length;
    if (remainingSlots <= 0) {
      setError(`You can attach up to ${MAX_MEDIA} photos per post.`);
      e.target.value = '';
      return;
    }

    const batch = files.slice(0, remainingSlots);
    setIsProcessing(true);
    setUploadProgress(20);
    try {
      const added: AttachedMedia[] = [];
      for (let i = 0; i < batch.length; i++) {
        const file = batch[i];
        if (!file.type.startsWith('image/')) {
          throw new Error('Please select valid image files (JPEG, PNG, WebP, or GIF).');
        }
        setUploadProgress(Math.round(((i + 0.5) / batch.length) * 100));
        if (file.type === 'image/gif') {
          const dataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.onerror = () => reject(new Error('Failed to read GIF file'));
            reader.readAsDataURL(file);
          });
          added.push({ id: `${Date.now()}-${i}`, url: dataUrl, type: 'gif', altText: '' });
        } else {
          const compressed = await compressImage(file, 1280, 1280, 0.85);
          added.push({ id: `${Date.now()}-${i}`, url: compressed, type: 'image', altText: '' });
        }
      }
      setUploadProgress(100);
      setMediaItems((prev) => [...prev, ...added].slice(0, MAX_MEDIA));
      setShowGifPicker(false);
    } catch (err: any) {
      setError(err?.message || 'Could not process image.');
    } finally {
      setIsProcessing(false);
      e.target.value = '';
    }
  };

  const handleVideoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    if (!['video/mp4', 'video/webm', 'video/quicktime'].includes(file.type)) {
      setError('Unsupported video format. Please upload an MP4 or WebM clip.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('Video clip must be 10 MB or smaller.');
      return;
    }
    setIsProcessing(true);
    setUploadProgress(10);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onprogress = (ev) => {
          if (ev.lengthComputable) setUploadProgress(Math.round((ev.loaded / ev.total) * 100));
        };
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Failed to read video file'));
        reader.readAsDataURL(file);
      });
      setMediaItems([{ id: String(Date.now()), url: dataUrl, type: 'video', altText: '' }]);
      setShowGifPicker(false);
    } catch (err: any) {
      setError(err?.message || 'Could not load video.');
    } finally {
      setIsProcessing(false);
      e.target.value = '';
    }
  };

  const handleUpdateAltText = (id: string, altText: string) => {
    setMediaItems((prev) => prev.map((m) => (m.id === id ? { ...m, altText } : m)));
  };

  const handleRemoveMedia = (id: string) => {
    setMediaItems((prev) => prev.filter((m) => m.id !== id));
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!canPost) return;

    setIsSubmitting(true);
    setError(null);

    try {
      const res = await apiFetch('/api/posts', {
        method: 'POST',
        body: JSON.stringify({
          content: content.trim(),
          visibility,
          mediaItems: mediaItems.map((m) => ({
            url: m.url,
            type: m.type,
            altText: m.altText.trim() || null,
          })),
          quotedPostId: quotedPostToCompose?.id || null,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to publish post');
      }

      try {
        localStorage.removeItem(DRAFT_KEY);
      } catch {
        // ignore
      }
      setContent('');
      setMediaItems([]);
      triggerFeedRefresh();
      closeCompose();
      navigate('/');
    } catch (err: any) {
      setError(err?.message || 'Could not publish post. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleInsertTag = (tag: string) => {
    setContent((prev) => {
      const trimmed = prev.trim();
      return trimmed ? `${trimmed} ${tag} ` : `${tag} `;
    });
    textareaRef.current?.focus();
  };

  const visibilityIcon =
    visibility === 'followers' ? (
      <Users size={13} />
    ) : visibility === 'mentioned' ? (
      <AtSign size={13} />
    ) : (
      <Globe size={13} />
    );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={quotedPostToCompose ? 'Quote post' : 'Create a new post'}
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4 overflow-y-auto"
      onClick={closeCompose}
    >
      <div
        className="w-full h-full sm:h-auto sm:max-w-xl bg-white dark:bg-slate-900 sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden sm:border border-slate-200 dark:border-slate-800"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Hidden inputs */}
        <input
          ref={imageInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={handleImageFile}
        />
        <input ref={videoInputRef} type="file" accept="video/mp4,video/webm" className="hidden" onChange={handleVideoFile} />

        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={closeCompose}
            aria-label="Close compose modal"
            className="p-2 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors min-h-[40px] min-w-[40px] flex items-center justify-center cursor-pointer"
          >
            <X size={20} />
          </button>

          <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold uppercase tracking-wider">
              {quotedPostToCompose ? 'Quote Post' : 'New Post'}
            </span>
            {draftRestored && !quotedPostToCompose && (
              <>
                <span>·</span>
                <button
                  type="button"
                  onClick={handleClearDraft}
                  className="text-[#1769FF] hover:underline font-medium cursor-pointer"
                >
                  Clear draft
                </button>
              </>
            )}
          </div>

          <button
            type="button"
            disabled={!canPost}
            onClick={() => handleSubmit()}
            className="sm:hidden px-5 py-1.5 bg-[#1769FF] hover:bg-blue-600 disabled:opacity-40 text-white rounded-full font-bold text-sm transition-all"
          >
            {isSubmitting ? 'Posting...' : 'Post'}
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 p-4 sm:p-5 flex gap-3 overflow-y-auto max-h-[75vh]">
          <img
            src={safeAvatarSrc(user?.avatar, user?.name || 'You')}
            alt={user?.name || 'You'}
            className="w-10 h-10 rounded-full object-cover shrink-0 mt-1 bg-slate-200 dark:bg-slate-800"
          />

          <div className="flex-1 min-w-0 flex flex-col">
            {/* Audience / Visibility Selector */}
            <div className="flex items-center justify-between gap-2 mb-2">
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1769FF]">
                {visibilityIcon}
                <select
                  aria-label="Post audience visibility"
                  value={visibility}
                  onChange={(e) => setVisibility(e.target.value as PostVisibility)}
                  className="bg-transparent font-semibold text-[#1769FF] focus:outline-none cursor-pointer pr-1"
                >
                  <option value="public" className="text-slate-900">
                    Public · Everyone can view
                  </option>
                  <option value="followers" className="text-slate-900">
                    Followers only
                  </option>
                  <option value="mentioned" className="text-slate-900">
                    Mentioned accounts only
                  </option>
                </select>
              </label>

              {mediaItems.length > 0 && (
                <span className="text-[11px] font-mono tabular-nums text-slate-400">
                  {mediaItems.length}/{MAX_MEDIA} attached
                </span>
              )}
            </div>

            <textarea
              ref={textareaRef}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={
                quotedPostToCompose
                  ? 'Add your comment to this post...'
                  : "What's happening? Use #hashtags or @mentions..."
              }
              rows={4}
              maxLength={MAX_CHARS + 20}
              className="w-full text-base text-slate-900 dark:text-slate-100 placeholder:text-slate-400 bg-transparent resize-none border-none focus:outline-none leading-relaxed"
            />

            {error && (
              <div className="flex items-center gap-2 p-2.5 bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 text-xs rounded-xl mb-3 border border-red-200 dark:border-red-900">
                <AlertCircle size={15} className="shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {isProcessing && (
              <div className="py-3 space-y-1.5">
                <div className="flex items-center justify-between text-xs text-[#1769FF]">
                  <span className="inline-flex items-center gap-1.5">
                    <Loader2 size={14} className="animate-spin" />
                    Preparing media attachment...
                  </span>
                  <span className="font-mono tabular-nums">{uploadProgress}%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-[#1769FF] transition-all duration-150"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}

            {/* Multi-Media Preview Grid with Per-Image Alt Text */}
            {mediaItems.length > 0 && !isProcessing && (
              <div
                className={clsx(
                  'mt-2 mb-3 grid gap-2',
                  mediaItems.length === 1 ? 'grid-cols-1' : 'grid-cols-2'
                )}
              >
                {mediaItems.map((item, idx) => (
                  <div
                    key={item.id}
                    className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 flex flex-col"
                  >
                    <div className="relative">
                      {item.type === 'video' ? (
                        <video src={item.url} controls className="w-full max-h-56 bg-black" />
                      ) : (
                        <img
                          src={item.url}
                          alt={item.altText || `Attachment ${idx + 1}`}
                          className={clsx(
                            'w-full object-cover',
                            mediaItems.length === 1 ? 'max-h-64' : 'h-36'
                          )}
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => handleRemoveMedia(item.id)}
                        aria-label={`Remove attachment ${idx + 1}`}
                        className="absolute top-2 right-2 p-1.5 bg-black/75 hover:bg-black text-white rounded-full transition-colors cursor-pointer"
                      >
                        <X size={14} />
                      </button>
                    </div>
                    {item.type !== 'video' && (
                      <input
                        type="text"
                        value={item.altText}
                        onChange={(e) => handleUpdateAltText(item.id, e.target.value)}
                        maxLength={300}
                        placeholder="Add ALT description for screen readers..."
                        aria-label={`Alt text for attachment ${idx + 1}`}
                        className="w-full px-2.5 py-1.5 text-[11px] bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none"
                      />
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Embedded Quoted Post Preview */}
            {quotedPostToCompose && (
              <div className="mt-2 mb-3 rounded-2xl border border-slate-200 dark:border-slate-700 p-3.5 bg-slate-50/70 dark:bg-slate-950/60">
                <div className="flex items-center gap-2 text-xs mb-1.5">
                  <img
                    src={safeAvatarSrc(quotedPostToCompose.author.avatar, quotedPostToCompose.author.name)}
                    alt={quotedPostToCompose.author.name}
                    className="w-5 h-5 rounded-full object-cover"
                  />
                  <span className="font-bold text-slate-900 dark:text-white truncate">
                    {quotedPostToCompose.author.name}
                  </span>
                  <VerifiedBadge
                    isVerified={quotedPostToCompose.author.isVerified}
                    badgeType={quotedPostToCompose.author.badgeType}
                    size={13}
                  />
                  <span className="text-slate-500 dark:text-slate-400 truncate">
                    @{quotedPostToCompose.author.username}
                  </span>
                  <span className="text-slate-400">·</span>
                  <span className="text-slate-400 shrink-0 tabular-nums">
                    {formatDistanceToNow(new Date(quotedPostToCompose.createdAt), { addSuffix: false })}
                  </span>
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300 line-clamp-3 whitespace-pre-wrap">
                  {quotedPostToCompose.content}
                </p>
              </div>
            )}

            {/* Reaction GIF Picker */}
            {showGifPicker && (
              <div className="mt-2 mb-3 p-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">Pick a Reaction GIF</span>
                  <button
                    type="button"
                    onClick={() => setShowGifPicker(false)}
                    className="text-xs text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    Close
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {REACTION_GIF_OPTIONS.map((gif) => (
                    <button
                      key={gif.slug}
                      type="button"
                      onClick={() => {
                        setMediaItems([
                          {
                            id: String(Date.now()),
                            url: `/api/gifs/${gif.slug}.svg`,
                            type: 'gif',
                            altText: `${gif.label} animated reaction`,
                          },
                        ]);
                        setShowGifPicker(false);
                      }}
                      className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 hover:border-[#1769FF] transition-colors cursor-pointer"
                    >
                      <img
                        src={`/api/gifs/${gif.slug}.svg`}
                        alt={gif.label}
                        className="w-full h-16 object-cover"
                      />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {showUrlInput && (
              <div className="mt-2 mb-3 flex gap-2">
                <input
                  type="url"
                  value={customUrlInput}
                  onChange={(e) => setCustomUrlInput(e.target.value)}
                  placeholder="Paste an https:// image URL"
                  className="flex-1 px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:border-[#1769FF] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (customUrlInput.trim() && canAddImage) {
                      setMediaItems((prev) => [
                        ...prev,
                        { id: String(Date.now()), url: customUrlInput.trim(), type: 'image', altText: '' },
                      ]);
                      setCustomUrlInput('');
                      setShowUrlInput(false);
                    }
                  }}
                  className="px-3 py-1.5 bg-[#1769FF] text-white text-xs font-bold rounded-xl cursor-pointer"
                >
                  Attach
                </button>
              </div>
            )}

            {/* Quick hashtags */}
            <div className="flex items-center gap-1.5 flex-wrap my-2">
              <span className="text-xs text-slate-400 flex items-center gap-1 mr-1">
                <Sparkles size={12} className="text-[#1769FF]" /> Quick tags:
              </span>
              {['#BellBird', '#Technology', '#DesignSystems', '#Photography', '#WebDev'].map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => handleInsertTag(tag)}
                  className="px-2 py-1 bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/60 hover:text-[#1769FF] rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={!canAddImage}
              onClick={() => imageInputRef.current?.click()}
              aria-label="Upload up to 4 images"
              title="Upload up to 4 photos or GIFs"
              className="p-2.5 rounded-full text-slate-600 dark:text-slate-300 hover:bg-blue-50 dark:hover:bg-blue-950/50 hover:text-[#1769FF] disabled:opacity-40 transition-colors cursor-pointer"
            >
              <ImageIcon size={19} />
            </button>
            <button
              type="button"
              onClick={() => videoInputRef.current?.click()}
              aria-label="Upload video"
              title="Upload short video (MP4/WebM, max 10 MB)"
              className="p-2.5 rounded-full text-slate-600 dark:text-slate-300 hover:bg-blue-50 dark:hover:bg-blue-950/50 hover:text-[#1769FF] transition-colors cursor-pointer"
            >
              <Video size={19} />
            </button>
            <button
              type="button"
              onClick={() => setShowGifPicker((prev) => !prev)}
              aria-label="Choose GIF"
              title="Insert animated reaction GIF"
              className={clsx(
                'p-2.5 rounded-full transition-colors cursor-pointer',
                showGifPicker
                  ? 'bg-blue-50 dark:bg-blue-950/50 text-[#1769FF]'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-blue-50 dark:hover:bg-blue-950/50 hover:text-[#1769FF]'
              )}
            >
              <Smile size={19} />
            </button>
            <button
              type="button"
              disabled={!canAddImage}
              onClick={() => setShowUrlInput((prev) => !prev)}
              aria-label="Attach image URL"
              title="Attach image via URL"
              className="p-2.5 rounded-full text-slate-600 dark:text-slate-300 hover:bg-blue-50 dark:hover:bg-blue-950/50 hover:text-[#1769FF] disabled:opacity-40 transition-colors cursor-pointer"
            >
              <Upload size={18} />
            </button>
          </div>

          <div className="flex items-center gap-3">
            <span
              className={clsx(
                'text-xs font-mono tabular-nums',
                isOverLimit ? 'text-red-500 font-bold' : charsRemaining <= 40 ? 'text-amber-500' : 'text-slate-400'
              )}
            >
              {charsRemaining}
            </span>

            <button
              type="button"
              disabled={!canPost}
              onClick={() => handleSubmit()}
              className="hidden sm:flex items-center justify-center px-6 py-2 bg-[#1769FF] hover:bg-blue-600 disabled:opacity-40 text-white rounded-full font-bold text-sm transition-all min-h-[40px] cursor-pointer"
            >
              {isSubmitting ? 'Posting...' : quotedPostToCompose ? 'Quote Post' : 'Post'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
