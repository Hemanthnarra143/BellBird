import React, { useState, useEffect, useRef } from 'react';
import { X, Image as ImageIcon, Video, Globe, Sparkles, AlertCircle, Upload, Loader2, Smile } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { useAuthStore } from '../store/useStore';
import { apiFetch } from '../lib/api';
import { compressImage } from '../utils/imageUtils';
import { safeAvatarSrc } from '../utils/avatarFallback';
import VerifiedBadge from './VerifiedBadge';
import { useNavigate } from 'react-router-dom';
import clsx from 'clsx';

const MAX_CHARS = 500;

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
  const [mediaUrl, setMediaUrl] = useState('');
  const [mediaType, setMediaType] = useState<'image' | 'video' | 'gif'>('image');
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

  useEffect(() => {
    if (isComposeOpen) {
      setTimeout(() => textareaRef.current?.focus(), 50);
    } else {
      setContent('');
      setMediaUrl('');
      setMediaType('image');
      setShowUrlInput(false);
      setShowGifPicker(false);
      setCustomUrlInput('');
      setUploadProgress(0);
      setError(null);
    }
  }, [isComposeOpen]);

  if (!isComposeOpen) return null;

  const charCount = content.length;
  const charsRemaining = MAX_CHARS - charCount;
  const isOverLimit = charsRemaining < 0;
  const canPost = content.trim().length > 0 && !isOverLimit && !isSubmitting && !isProcessing;

  const handleImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    if (!file.type.startsWith('image/')) {
      setError('Please select a valid image file (JPEG, PNG, WebP, or GIF).');
      return;
    }
    setIsProcessing(true);
    setUploadProgress(25);
    try {
      if (file.type === 'image/gif') {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onprogress = (ev) => {
            if (ev.lengthComputable) setUploadProgress(Math.round((ev.loaded / ev.total) * 100));
          };
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error('Failed to read GIF file'));
          reader.readAsDataURL(file);
        });
        setMediaUrl(dataUrl);
        setMediaType('gif');
      } else {
        setUploadProgress(60);
        const compressed = await compressImage(file, 1280, 1280, 0.85);
        setUploadProgress(100);
        setMediaUrl(compressed);
        setMediaType('image');
      }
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
      setMediaUrl(dataUrl);
      setMediaType('video');
      setShowGifPicker(false);
    } catch (err: any) {
      setError(err?.message || 'Could not load video.');
    } finally {
      setIsProcessing(false);
      e.target.value = '';
    }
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
          mediaUrl: mediaUrl.trim() || null,
          mediaType,
          quotedPostId: quotedPostToCompose?.id || null,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to publish post');
      }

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
        <input ref={imageInputRef} type="file" accept="image/*" className="hidden" onChange={handleImageFile} />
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

          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider hidden sm:inline">
            {quotedPostToCompose ? 'Quote Post' : 'New Post'}
          </span>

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
        <div className="flex-1 p-4 sm:p-5 flex gap-3 overflow-y-auto">
          <img
            src={safeAvatarSrc(user?.avatar, user?.name || 'You')}
            alt={user?.name || 'You'}
            className="w-10 h-10 rounded-full object-cover shrink-0 mt-1 bg-slate-200 dark:bg-slate-800"
          />

          <div className="flex-1 min-w-0 flex flex-col">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1769FF] mb-2">
              <Globe size={13} />
              <span>{user?.isPrivate ? 'Visible to followers' : 'Public post · Everyone can reply'}</span>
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

            {mediaUrl && !isProcessing && (
              <div className="relative mt-2 mb-3 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-950">
                {mediaType === 'video' ? (
                  <video src={mediaUrl} controls className="w-full max-h-64 bg-black" />
                ) : (
                  <img src={mediaUrl} alt="Attachment preview" className="w-full max-h-64 object-cover" />
                )}
                <button
                  type="button"
                  onClick={() => setMediaUrl('')}
                  aria-label="Remove media"
                  className="absolute top-2.5 right-2.5 p-1.5 bg-black/70 hover:bg-black text-white rounded-full transition-colors cursor-pointer"
                >
                  <X size={15} />
                </button>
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
                        setMediaUrl(`/api/gifs/${gif.slug}.svg`);
                        setMediaType('gif');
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
                    if (customUrlInput.trim()) {
                      setMediaUrl(customUrlInput.trim());
                      setMediaType('image');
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
              onClick={() => imageInputRef.current?.click()}
              aria-label="Upload image"
              title="Upload photo or GIF from device"
              className="p-2.5 rounded-full text-slate-600 dark:text-slate-300 hover:bg-blue-50 dark:hover:bg-blue-950/50 hover:text-[#1769FF] transition-colors cursor-pointer"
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
              onClick={() => setShowUrlInput((prev) => !prev)}
              aria-label="Attach image URL"
              title="Attach image via URL"
              className="p-2.5 rounded-full text-slate-600 dark:text-slate-300 hover:bg-blue-50 dark:hover:bg-blue-950/50 hover:text-[#1769FF] transition-colors cursor-pointer"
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
