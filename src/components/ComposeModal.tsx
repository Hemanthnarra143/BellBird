import React, { useState, useEffect, useRef } from 'react';
import { X, Image as ImageIcon, Video, Globe, Sparkles, AlertCircle, Upload, Loader2 } from 'lucide-react';
import { useAuthStore } from '../store/useStore';
import { apiFetch } from '../lib/api';
import { compressImage } from '../utils/imageUtils';
import { useNavigate } from 'react-router-dom';
import clsx from 'clsx';

const MAX_CHARS = 500;

export default function ComposeModal() {
  const isComposeOpen = useAuthStore((state) => state.isComposeOpen);
  const closeCompose = useAuthStore((state) => state.closeCompose);
  const triggerFeedRefresh = useAuthStore((state) => state.triggerFeedRefresh);
  const user = useAuthStore((state) => state.user);
  const navigate = useNavigate();

  const [content, setContent] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [mediaType, setMediaType] = useState<'image' | 'video'>('image');
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [customUrlInput, setCustomUrlInput] = useState('');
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
      setCustomUrlInput('');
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
    try {
      const compressed = await compressImage(file, 1280, 1280, 0.85);
      setMediaUrl(compressed);
      setMediaType('image');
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
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Failed to read video file'));
        reader.readAsDataURL(file);
      });
      setMediaUrl(dataUrl);
      setMediaType('video');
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
      aria-label="Create a new post"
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
            New Post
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
          {user?.avatar && (
            <img
              src={user.avatar}
              alt={user.name}
              className="w-10 h-10 rounded-full object-cover shrink-0 mt-1 bg-slate-200 dark:bg-slate-800"
            />
          )}

          <div className="flex-1 min-w-0 flex flex-col">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1769FF] mb-2">
              <Globe size={13} />
              <span>{user?.isPrivate ? 'Visible to followers' : 'Public post · Everyone can reply'}</span>
            </div>

            <textarea
              ref={textareaRef}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="What's happening? Use #hashtags or @mentions..."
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
              <div className="flex items-center gap-2 text-xs text-[#1769FF] py-3">
                <Loader2 size={16} className="animate-spin" />
                <span>Preparing media attachment...</span>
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
              title="Upload photo from device"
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
              {isSubmitting ? 'Posting...' : 'Post'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
