import React, { useState, useEffect } from 'react';
import { formatDistanceToNow } from 'date-fns';
import {
  Heart,
  MessageCircle,
  Repeat2,
  Share,
  MoreHorizontal,
  Bookmark,
  Globe,
  Loader2,
  Flag,
  Trash2,
  Ban,
  VolumeX,
  Pencil,
  Quote,
  BarChart2,
  Send,
  Check,
  CheckCircle2,
  CornerDownRight,
  EyeOff,
  Lock,
  AtSign,
  X,
} from 'lucide-react';
import { useAuthStore } from '../store/useStore';
import { useTranslationStore, SUPPORTED_LANGUAGES } from '../store/useTranslationStore';
import { apiFetch } from '../lib/api';
import { safeAvatarSrc } from '../utils/avatarFallback';
import VerifiedBadge from './VerifiedBadge';
import clsx from 'clsx';
import { Link, useNavigate } from 'react-router-dom';

export interface QuotedPostPreview {
  id: string;
  authorId: string;
  content: string;
  image: string | null;
  media?: Array<{ id: string; url: string; type: 'image' | 'video' | 'gif' }>;
  createdAt: string;
  author: {
    id: string;
    name: string;
    username: string;
    avatar: string;
    isVerified?: boolean;
    badgeType?: 'blue' | 'gold' | 'silver';
  };
}

export interface Post {
  id: string;
  content: string;
  visibility?: 'public' | 'followers' | 'mentioned';
  image: string | null;
  media?: Array<{ id: string; url: string; type: 'image' | 'video' | 'gif'; altText?: string | null; sortOrder?: number }>;
  quotedPostId?: string | null;
  quotedPost?: QuotedPostPreview | null;
  likes: number;
  comments: number;
  reposts?: number;
  impressions?: number;
  editedAt?: string | null;
  createdAt: string;
  likedBy: string[];
  isLiked?: boolean;
  isReposted?: boolean;
  isBookmarked?: boolean;
  author: {
    id: string;
    name: string;
    username: string;
    avatar: string;
    isVerified?: boolean;
    badgeType?: 'blue' | 'gold' | 'silver';
  };
}

export interface CommentItem {
  id: string;
  postId: string;
  userId: string;
  parentCommentId?: string | null;
  content: string;
  createdAt: string;
  author: {
    id: string;
    name: string;
    username: string;
    avatar: string;
    isVerified?: boolean;
    badgeType?: 'blue' | 'gold' | 'silver';
  } | null;
}

interface PostCardProps {
  post: Post;
  onLike?: (postId: string) => void;
  onRepost?: (postId: string) => void;
  onDelete?: (postId: string) => void;
  onEdit?: (updated: Post) => void;
  onBookmark?: (postId: string) => void;
  onAuthorBlocked?: (authorId: string) => void;
  onNotInterested?: (postId: string) => void;
  defaultCommentsOpen?: boolean;
}

const REPORT_REASONS = [
  'Spam or misleading',
  'Harassment or hate speech',
  'Misinformation',
  'Sensitive or graphic media',
  'Impersonation or scam',
];

export default function PostCard({
  post,
  onLike,
  onRepost,
  onDelete,
  onEdit,
  onBookmark,
  onAuthorBlocked,
  onNotInterested,
  defaultCommentsOpen = false,
}: PostCardProps) {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const bookmarks = useAuthStore((state) => state.bookmarks);
  const toggleBookmark = useAuthStore((state) => state.toggleBookmark);
  const openQuoteCompose = useAuthStore((state) => state.openQuoteCompose);
  const [openAltId, setOpenAltId] = useState<string | null>(null);

  // Translation
  const { isRealtimeActive, targetLanguage, translateText } = useTranslationStore();
  const [translatedContent, setTranslatedContent] = useState<string | null>(null);
  const [showOriginal, setShowOriginal] = useState(false);
  const [isTranslating, setIsTranslating] = useState(false);

  // Inline Edit
  const [isEditing, setIsEditing] = useState(false);
  const [editDraft, setEditDraft] = useState(post.content);
  const [editSaving, setEditSaving] = useState(false);
  const [localContent, setLocalContent] = useState(post.content);
  const [localEditedAt, setLocalEditedAt] = useState(post.editedAt || null);

  // Comments & Threaded Replies
  const [commentsOpen, setCommentsOpen] = useState(defaultCommentsOpen);
  const [commentsList, setCommentsList] = useState<CommentItem[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [replyingTo, setReplyingTo] = useState<CommentItem | null>(null);
  const [commentSubmitting, setCommentSubmitting] = useState(false);
  const [commentCount, setCommentCount] = useState(post.comments || 0);

  // Popovers / Modals
  const [menuOpen, setMenuOpen] = useState(false);
  const [repostMenuOpen, setRepostMenuOpen] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState(REPORT_REASONS[0]);
  const [reportDetails, setReportDetails] = useState('');
  const [reportSent, setReportSent] = useState(false);

  useEffect(() => {
    setCommentCount(post.comments || 0);
  }, [post.comments]);

  useEffect(() => {
    setLocalContent(post.content);
    setEditDraft(post.content);
    setLocalEditedAt(post.editedAt || null);
  }, [post.content, post.editedAt]);

  useEffect(() => {
    if (defaultCommentsOpen && commentsList.length === 0) {
      setCommentsLoading(true);
      apiFetch(`/api/posts/${post.id}/comments`)
        .then((res) => (res.ok ? res.json() : []))
        .then((data) => setCommentsList(Array.isArray(data) ? data : []))
        .finally(() => setCommentsLoading(false));
    }
  }, [defaultCommentsOpen, post.id]);

  const isLiked = Boolean(post.isLiked || (user && post.likedBy?.includes(user.id)));
  const isReposted = Boolean(post.isReposted);
  const isBookmarked = bookmarks.includes(post.id) || Boolean(post.isBookmarked);
  const canEdit = Boolean(user && (user.id === post.author.id || user.role === 'admin'));
  const canDelete = Boolean(
    user && (user.id === post.author.id || user.role === 'admin' || user.role === 'moderator')
  );

  const targetLangObj =
    SUPPORTED_LANGUAGES.find((l) => l.code === targetLanguage) || SUPPORTED_LANGUAGES[0];

  useEffect(() => {
    let cancelled = false;
    if (isRealtimeActive && localContent) {
      setIsTranslating(true);
      translateText(localContent, targetLanguage)
        .then((result) => {
          if (!cancelled) {
            setTranslatedContent(result);
            setShowOriginal(false);
          }
        })
        .finally(() => {
          if (!cancelled) setIsTranslating(false);
        });
    } else if (!showOriginal && !isRealtimeActive) {
      setTranslatedContent(null);
    }
    return () => {
      cancelled = true;
    };
  }, [isRealtimeActive, targetLanguage, localContent, translateText]);

  const handleManualTranslate = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (translatedContent) {
      setShowOriginal(!showOriginal);
      return;
    }
    setIsTranslating(true);
    try {
      const result = await translateText(localContent, targetLanguage);
      setTranslatedContent(result);
      setShowOriginal(false);
    } finally {
      setIsTranslating(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editDraft.trim() || editSaving) return;
    setEditSaving(true);
    try {
      const res = await apiFetch(`/api/posts/${post.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ content: editDraft.trim() }),
      });
      if (res.ok) {
        const updated = await res.json();
        setLocalContent(updated.content);
        setLocalEditedAt(updated.editedAt || new Date().toISOString());
        setIsEditing(false);
        onEdit?.(updated);
      }
    } finally {
      setEditSaving(false);
    }
  };

  const handleBookmarkClick = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user) {
      navigate('/auth');
      return;
    }
    toggleBookmark(post.id);
    onBookmark?.(post.id);
    try {
      await apiFetch(`/api/posts/${post.id}/bookmark`, { method: 'POST' });
    } catch {
      // ignore offline
    }
  };

  const handleToggleComments = async () => {
    const next = !commentsOpen;
    setCommentsOpen(next);
    if (next && commentsList.length === 0) {
      setCommentsLoading(true);
      try {
        const res = await apiFetch(`/api/posts/${post.id}/comments`);
        if (res.ok) {
          const data = await res.json();
          setCommentsList(Array.isArray(data) ? data : []);
        }
      } finally {
        setCommentsLoading(false);
      }
    }
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim() || commentSubmitting) return;
    setCommentSubmitting(true);
    try {
      const res = await apiFetch(`/api/posts/${post.id}/comments`, {
        method: 'POST',
        body: JSON.stringify({
          content: commentText.trim(),
          parentCommentId: replyingTo?.id || null,
        }),
      });
      if (res.ok) {
        const created = await res.json();
        setCommentsList((prev) => [...prev, created]);
        setCommentCount((c) => c + 1);
        setCommentText('');
        setReplyingTo(null);
      }
    } finally {
      setCommentSubmitting(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    const res = await apiFetch(`/api/comments/${commentId}`, { method: 'DELETE' });
    if (res.ok) {
      setCommentsList((prev) => prev.filter((c) => c.id !== commentId));
      setCommentCount((c) => Math.max(0, c - 1));
    }
  };

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}/post/${post.id}`;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      }
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 1800);
    } catch {
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 1800);
    }
  };

  const handleDeletePost = async () => {
    setMenuOpen(false);
    const res = await apiFetch(`/api/posts/${post.id}`, { method: 'DELETE' });
    if (res.ok) {
      onDelete?.(post.id);
    }
  };

  const handleMuteAuthor = async () => {
    setMenuOpen(false);
    const res = await apiFetch(`/api/users/${post.author.id}/mute`, { method: 'POST' });
    if (res.ok) {
      onAuthorBlocked?.(post.author.id);
    }
  };

  const handleBlockAuthor = async () => {
    setMenuOpen(false);
    const res = await apiFetch(`/api/users/${post.author.id}/block`, {
      method: 'POST',
      body: JSON.stringify({ muteOnly: false }),
    });
    if (res.ok) {
      onAuthorBlocked?.(post.author.id);
    }
  };

  const handleNotInterested = async () => {
    setMenuOpen(false);
    const res = await apiFetch(`/api/posts/${post.id}/not-interested`, { method: 'POST' });
    if (res.ok) {
      onNotInterested?.(post.id);
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch('/api/reports', {
      method: 'POST',
      body: JSON.stringify({
        targetType: 'post',
        postId: post.id,
        targetUserId: post.author.id,
        reason: reportReason,
        details: reportDetails.trim() || undefined,
      }),
    });
    if (res.ok) {
      setReportSent(true);
      setTimeout(() => {
        setReportOpen(false);
        setReportSent(false);
        setReportDetails('');
      }, 1200);
    }
  };

  const renderFormattedContent = (text: string) => {
    const parts = text.split(/(#[a-zA-Z0-9_]+|@[a-zA-Z0-9_]+)/g);
    return parts.map((part, index) => {
      if (part.startsWith('#')) {
        return (
          <Link
            key={index}
            to={`/search?q=${encodeURIComponent(part)}`}
            className="text-[#1769FF] font-medium hover:underline"
            onClick={(e) => e.stopPropagation()}
          >
            {part}
          </Link>
        );
      }
      if (part.startsWith('@')) {
        return (
          <Link
            key={index}
            to={`/search?q=${encodeURIComponent(part.slice(1))}&tab=people`}
            className="text-[#1769FF] font-medium hover:underline"
            onClick={(e) => e.stopPropagation()}
          >
            {part}
          </Link>
        );
      }
      return part;
    });
  };

  const displayText = translatedContent && !showOriginal ? translatedContent : localContent;
  const isCurrentlyTranslated = Boolean(translatedContent && !showOriginal);
  const rawMedia =
    post.media && post.media.length > 0
      ? post.media
      : post.image
      ? [{ id: 'img', url: post.image, type: 'image' as const }]
      : [];
  const mediaList = rawMedia.filter((m) => typeof m.url === 'string' && m.url.trim().length > 0);

  // Organize threaded comments
  const topLevelComments = commentsList.filter((c) => !c.parentCommentId);
  const repliesByParent = new Map<string, CommentItem[]>();
  for (const c of commentsList) {
    if (c.parentCommentId) {
      const arr = repliesByParent.get(c.parentCommentId) || [];
      arr.push(c);
      repliesByParent.set(c.parentCommentId, arr);
    }
  }

  return (
    <article className="border-b border-slate-200/80 dark:border-slate-800/80 p-4 sm:p-5 hover:bg-slate-50/50 dark:hover:bg-slate-900/35 transition-colors">
      <div className="flex gap-3 sm:gap-3.5">
        <Link to={`/profile/${post.author.id}`} className="flex-shrink-0">
          <img
            src={safeAvatarSrc(post.author.avatar, post.author.name)}
            alt={post.author.name}
            className="w-10 h-10 sm:w-11 sm:h-11 rounded-full object-cover bg-slate-200 dark:bg-slate-800"
          />
        </Link>

        <div className="flex-1 min-w-0">
          {/* Meta Header */}
          <div className="flex items-center justify-between gap-2 mb-1 relative">
            <div className="flex items-center gap-1.5 min-w-0 text-sm">
              <Link
                to={`/profile/${post.author.id}`}
                className="font-bold text-[#0A192F] dark:text-white hover:underline truncate"
              >
                {post.author.name}
              </Link>
              <VerifiedBadge isVerified={post.author.isVerified} badgeType={post.author.badgeType} size={14} />
              <span className="text-slate-500 dark:text-slate-400 truncate text-xs sm:text-sm">
                @{post.author.username}
              </span>
              <span className="text-slate-400 dark:text-slate-600">·</span>
              <Link
                to={`/post/${post.id}`}
                className="text-slate-500 dark:text-slate-400 hover:underline text-xs shrink-0 tabular-nums"
              >
                {formatDistanceToNow(new Date(post.createdAt), { addSuffix: false })}
              </Link>
              {localEditedAt && (
                <span className="text-[11px] text-slate-400 dark:text-slate-500 shrink-0">(edited)</span>
              )}
              {post.visibility && post.visibility !== 'public' && (
                <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                  <span>·</span>
                  {post.visibility === 'followers' ? <Lock size={11} /> : <AtSign size={11} />}
                  <span>{post.visibility === 'followers' ? 'Followers' : 'Mentioned'}</span>
                </span>
              )}
            </div>

            {user && (
              <div className="relative">
                <button
                  type="button"
                  aria-label="Post options"
                  onClick={() => setMenuOpen((prev) => !prev)}
                  className="text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 rounded-full p-1.5 transition-colors cursor-pointer"
                >
                  <MoreHorizontal size={18} />
                </button>

                {menuOpen && (
                  <div
                    className="absolute right-0 mt-1 w-48 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-lg py-1 z-20 text-xs"
                    onMouseLeave={() => setMenuOpen(false)}
                  >
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          setEditDraft(localContent);
                          setIsEditing(true);
                        }}
                        className="w-full px-3.5 py-2 text-left flex items-center gap-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Pencil size={14} className="text-[#1769FF]" />
                        <span>Edit post</span>
                      </button>
                    )}
                    {user.id !== post.author.id && (
                      <>
                        <button
                          type="button"
                          onClick={handleNotInterested}
                          className="w-full px-3.5 py-2 text-left flex items-center gap-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <EyeOff size={14} className="text-slate-500" />
                          <span>Not interested</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleMuteAuthor}
                          className="w-full px-3.5 py-2 text-left flex items-center gap-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <VolumeX size={14} className="text-slate-500" />
                          <span>Mute @{post.author.username}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setMenuOpen(false);
                            setReportOpen(true);
                          }}
                          className="w-full px-3.5 py-2 text-left flex items-center gap-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Flag size={14} className="text-amber-500" />
                          <span>Report post</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleBlockAuthor}
                          className="w-full px-3.5 py-2 text-left flex items-center gap-2 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                        >
                          <Ban size={14} />
                          <span>Block @{post.author.username}</span>
                        </button>
                      </>
                    )}
                    {canDelete && (
                      <button
                        type="button"
                        onClick={handleDeletePost}
                        className="w-full px-3.5 py-2 text-left flex items-center gap-2 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                      >
                        <Trash2 size={14} />
                        <span>Delete post</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Body Text or Inline Edit Form */}
          {isEditing ? (
            <form onSubmit={handleSaveEdit} className="mb-3 space-y-2">
              <textarea
                rows={3}
                value={editDraft}
                onChange={(e) => setEditDraft(e.target.value)}
                maxLength={2000}
                className="w-full p-3 text-sm rounded-xl border border-[#1769FF] bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none resize-none"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!editDraft.trim() || editSaving}
                  className="px-3.5 py-1.5 rounded-lg bg-[#1769FF] text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
                >
                  {editSaving ? 'Saving...' : 'Save changes'}
                </button>
              </div>
            </form>
          ) : (
            <div className="text-slate-900 dark:text-slate-100 text-[15px] leading-relaxed whitespace-pre-wrap break-words mb-2">
              {renderFormattedContent(displayText)}
            </div>
          )}

          {/* Translation control */}
          <div className="mb-2.5 flex items-center gap-2 text-xs">
            {isTranslating ? (
              <span className="inline-flex items-center gap-1.5 text-[#1769FF]">
                <Loader2 size={12} className="animate-spin" />
                <span>Translating...</span>
              </span>
            ) : isCurrentlyTranslated ? (
              <div className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                <span>
                  {targetLangObj.flag} Translated to {targetLangObj.name}
                </span>
                <span>·</span>
                <button
                  type="button"
                  onClick={() => setShowOriginal(true)}
                  className="font-semibold text-[#1769FF] hover:underline cursor-pointer"
                >
                  Show original
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleManualTranslate}
                className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400 hover:text-[#1769FF] transition-colors cursor-pointer"
              >
                <Globe size={12} />
                <span>
                  {showOriginal && translatedContent
                    ? `Show ${targetLangObj.name}`
                    : `Translate to ${targetLangObj.name}`}
                </span>
              </button>
            )}
          </div>

          {/* Media Attachments (1 to 4 responsive grid with accessible ALT descriptions) */}
          {mediaList.length > 0 && (
            <div
              className={clsx(
                'mb-3 grid gap-1.5',
                mediaList.length === 1 ? 'grid-cols-1' : 'grid-cols-2'
              )}
            >
              {mediaList.map((m, idx) => (
                <div
                  key={m.id || idx}
                  className={clsx(
                    'relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900',
                    mediaList.length === 3 && idx === 0 && 'row-span-2'
                  )}
                >
                  {m.type === 'video' ? (
                    <video src={m.url} controls preload="metadata" className="w-full max-h-96 bg-black" />
                  ) : (
                    <>
                      <img
                        src={m.url}
                        alt={m.altText || 'Post attachment'}
                        loading="lazy"
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
                        className={clsx(
                          'w-full object-cover',
                          mediaList.length === 1 ? 'h-auto max-h-96' : 'h-48 sm:h-52'
                        )}
                      />
                      {m.altText && (
                        <>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenAltId((prev) => (prev === m.id ? null : m.id));
                            }}
                            aria-label="Read image description"
                            className="absolute bottom-2 left-2 px-1.5 py-0.5 rounded bg-black/75 hover:bg-black text-white text-[10px] font-bold tracking-wider uppercase cursor-pointer"
                          >
                            ALT
                          </button>
                          {openAltId === m.id && (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="absolute inset-x-2 bottom-9 p-2.5 rounded-xl bg-black/85 text-white text-xs leading-relaxed shadow-lg"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <span>{m.altText}</span>
                                <button
                                  type="button"
                                  onClick={() => setOpenAltId(null)}
                                  aria-label="Close image description"
                                  className="text-slate-300 hover:text-white shrink-0 cursor-pointer"
                                >
                                  <X size={13} />
                                </button>
                              </div>
                            </div>
                          )}
                        </>
                      )}
                    </>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Embedded Quoted Post */}
          {post.quotedPost && (
            <Link
              to={`/post/${post.quotedPost.id}`}
              className="block mb-3 rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 hover:bg-slate-50 dark:hover:bg-slate-900/70 transition-colors"
            >
              <div className="flex items-center gap-1.5 text-xs mb-1.5">
                <img
                  src={safeAvatarSrc(post.quotedPost.author.avatar, post.quotedPost.author.name)}
                  alt={post.quotedPost.author.name}
                  className="w-5 h-5 rounded-full object-cover"
                />
                <span className="font-bold text-[#0A192F] dark:text-white truncate">
                  {post.quotedPost.author.name}
                </span>
                <VerifiedBadge
                  isVerified={post.quotedPost.author.isVerified}
                  badgeType={post.quotedPost.author.badgeType}
                  size={13}
                />
                <span className="text-slate-500 dark:text-slate-400 truncate">
                  @{post.quotedPost.author.username}
                </span>
                <span className="text-slate-400">·</span>
                <span className="text-slate-400 shrink-0 tabular-nums">
                  {formatDistanceToNow(new Date(post.quotedPost.createdAt), { addSuffix: false })}
                </span>
              </div>
              <p className="text-sm text-slate-700 dark:text-slate-300 line-clamp-3 whitespace-pre-wrap break-words">
                {post.quotedPost.content}
              </p>
              {post.quotedPost.image && (
                <img
                  src={post.quotedPost.image}
                  alt="Quoted post media"
                  className="mt-2 rounded-xl max-h-48 w-full object-cover border border-slate-200/70 dark:border-slate-800"
                />
              )}
            </Link>
          )}

          {/* Engagement Bar */}
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 max-w-lg pt-0.5">
            <button
              type="button"
              aria-label="Comments"
              onClick={handleToggleComments}
              className={clsx(
                'flex items-center gap-1 group transition-colors min-h-[40px] -ml-2 px-1.5 cursor-pointer',
                commentsOpen ? 'text-[#1769FF]' : 'hover:text-[#1769FF]'
              )}
            >
              <div className="p-1.5 rounded-full group-hover:bg-blue-50 dark:group-hover:bg-blue-950/50 transition-colors">
                <MessageCircle size={17} />
              </div>
              <span className="text-xs font-semibold tabular-nums">{commentCount}</span>
            </button>

            {/* Repost / Quote Popover */}
            <div className="relative">
              <button
                type="button"
                aria-label="Repost or quote"
                onClick={() => {
                  if (!user) {
                    navigate('/auth');
                    return;
                  }
                  setRepostMenuOpen((prev) => !prev);
                }}
                className={clsx(
                  'flex items-center gap-1 group transition-colors min-h-[40px] px-1.5 cursor-pointer',
                  isReposted ? 'text-emerald-600 dark:text-emerald-400' : 'hover:text-emerald-600 dark:hover:text-emerald-400'
                )}
              >
                <div className="p-1.5 rounded-full group-hover:bg-emerald-50 dark:group-hover:bg-emerald-950/40 transition-colors">
                  <Repeat2 size={17} />
                </div>
                <span className="text-xs font-semibold tabular-nums">{post.reposts || 0}</span>
              </button>

              {repostMenuOpen && (
                <div
                  className="absolute left-0 bottom-10 w-40 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-lg py-1 z-20 text-xs"
                  onMouseLeave={() => setRepostMenuOpen(false)}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setRepostMenuOpen(false);
                      onRepost?.(post.id);
                    }}
                    className="w-full px-3.5 py-2 text-left flex items-center gap-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Repeat2 size={14} className="text-emerald-500" />
                    <span>{isReposted ? 'Undo repost' : 'Repost'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRepostMenuOpen(false);
                      openQuoteCompose({
                        id: post.id,
                        authorId: post.author.id,
                        content: localContent,
                        image: post.image,
                        createdAt: post.createdAt,
                        author: post.author,
                      });
                    }}
                    className="w-full px-3.5 py-2 text-left flex items-center gap-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Quote size={14} className="text-[#1769FF]" />
                    <span>Quote post</span>
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              aria-label={isLiked ? 'Unlike post' : 'Like post'}
              onClick={() => {
                if (!user) {
                  navigate('/auth');
                  return;
                }
                onLike?.(post.id);
              }}
              className={clsx(
                'flex items-center gap-1 group transition-colors min-h-[40px] px-1.5 cursor-pointer',
                isLiked ? 'text-rose-500' : 'hover:text-rose-500'
              )}
            >
              <div className="p-1.5 rounded-full group-hover:bg-rose-50 dark:group-hover:bg-rose-950/40 transition-colors">
                <Heart size={17} fill={isLiked ? 'currentColor' : 'none'} />
              </div>
              <span className="text-xs font-semibold tabular-nums">{post.likes}</span>
            </button>

            <Link
              to={`/post/${post.id}`}
              aria-label="View post impressions and thread"
              className="flex items-center gap-1 group transition-colors hover:text-[#1769FF] min-h-[40px] px-1.5"
            >
              <div className="p-1.5 rounded-full group-hover:bg-blue-50 dark:group-hover:bg-blue-950/50 transition-colors">
                <BarChart2 size={16} />
              </div>
              <span className="text-xs font-semibold tabular-nums">{post.impressions ?? 1}</span>
            </Link>

            <div className="flex items-center">
              <button
                type="button"
                aria-label="Share post"
                onClick={handleShare}
                className="flex items-center group transition-colors hover:text-[#1769FF] min-h-[40px] px-1.5 cursor-pointer"
              >
                <div className="p-1.5 rounded-full group-hover:bg-blue-50 dark:group-hover:bg-blue-950/50 transition-colors">
                  {copiedShare ? <Check size={16} className="text-emerald-500" /> : <Share size={16} />}
                </div>
              </button>

              <button
                type="button"
                aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark post'}
                onClick={handleBookmarkClick}
                className={clsx(
                  'flex items-center group transition-colors min-h-[40px] px-1.5 cursor-pointer',
                  isBookmarked ? 'text-[#1769FF]' : 'hover:text-[#1769FF]'
                )}
              >
                <div className="p-1.5 rounded-full group-hover:bg-blue-50 dark:group-hover:bg-blue-950/50 transition-colors">
                  <Bookmark size={17} fill={isBookmarked ? 'currentColor' : 'none'} />
                </div>
              </button>
            </div>
          </div>

          {/* Threaded Comments Drawer */}
          {commentsOpen && (
            <div className="mt-3 pt-3 border-t border-slate-200/80 dark:border-slate-800 space-y-3">
              {replyingTo && (
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 px-1">
                  <span>
                    Replying to <span className="font-semibold text-[#1769FF]">@{replyingTo.author?.username || 'member'}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setReplyingTo(null)}
                    className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}

              {user ? (
                <form onSubmit={handlePostComment} className="flex gap-2">
                  <input
                    type="text"
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder={replyingTo ? `Reply to @${replyingTo.author?.username || 'member'}...` : 'Write a reply...'}
                    maxLength={500}
                    className="flex-1 px-3.5 py-2 text-xs rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:border-[#1769FF] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!commentText.trim() || commentSubmitting}
                    aria-label="Send reply"
                    className="px-3.5 py-2 rounded-xl bg-[#1769FF] hover:bg-blue-600 text-white text-xs font-bold disabled:opacity-40 transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <Send size={13} />
                    <span>Reply</span>
                  </button>
                </form>
              ) : (
                <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs">
                  <span className="text-slate-500 dark:text-slate-400">Sign in to join this conversation.</span>
                  <Link to="/auth" className="font-bold text-[#1769FF] hover:underline">
                    Sign in
                  </Link>
                </div>
              )}

              {commentsLoading ? (
                <p className="text-xs text-slate-400">Loading replies...</p>
              ) : topLevelComments.length === 0 ? (
                <p className="text-xs text-slate-400">No replies yet. Start the conversation.</p>
              ) : (
                <div className="space-y-2.5">
                  {topLevelComments.map((c) => {
                    const childReplies = repliesByParent.get(c.id) || [];
                    return (
                      <div key={c.id} className="space-y-2">
                        <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200/60 dark:border-slate-800">
                          {c.author && (
                            <Link to={`/profile/${c.author.id}`} className="shrink-0">
                              <img
                                src={safeAvatarSrc(c.author.avatar, c.author.name)}
                                alt={c.author.name}
                                className="w-7 h-7 rounded-full object-cover"
                              />
                            </Link>
                          )}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 text-xs truncate">
                                <span className="font-bold text-slate-900 dark:text-white truncate">
                                  {c.author?.name || 'Member'}
                                </span>
                                <span className="text-slate-400">@{c.author?.username || 'user'}</span>
                                <span className="text-slate-400">·</span>
                                <span className="text-slate-400 tabular-nums">
                                  {formatDistanceToNow(new Date(c.createdAt), { addSuffix: false })}
                                </span>
                              </div>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => setReplyingTo(c)}
                                  className="text-[11px] font-semibold text-slate-500 hover:text-[#1769FF] px-1.5 py-0.5 cursor-pointer"
                                >
                                  Reply
                                </button>
                                {user && (user.id === c.userId || user.role === 'admin') && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteComment(c.id)}
                                    aria-label="Delete comment"
                                    className="text-slate-400 hover:text-red-500 p-1 cursor-pointer"
                                  >
                                    <Trash2 size={12} />
                                  </button>
                                )}
                              </div>
                            </div>
                            <p className="text-xs text-slate-700 dark:text-slate-300 mt-1 whitespace-pre-wrap break-words">
                              {c.content}
                            </p>
                          </div>
                        </div>

                        {childReplies.length > 0 && (
                          <div className="pl-6 space-y-1.5">
                            {childReplies.map((reply) => (
                              <div
                                key={reply.id}
                                className="flex items-start gap-2 p-2 rounded-xl bg-slate-50/70 dark:bg-slate-900/50 border border-slate-200/50 dark:border-slate-800/70"
                              >
                                <CornerDownRight size={12} className="text-slate-400 mt-1 shrink-0" />
                                {reply.author && (
                                  <Link to={`/profile/${reply.author.id}`} className="shrink-0">
                                    <img
                                      src={safeAvatarSrc(reply.author.avatar, reply.author.name)}
                                      alt={reply.author.name}
                                      className="w-6 h-6 rounded-full object-cover"
                                    />
                                  </Link>
                                )}
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center justify-between gap-2 text-[11px]">
                                    <div className="flex items-center gap-1.5 truncate">
                                      <span className="font-bold text-slate-900 dark:text-white truncate">
                                        {reply.author?.name || 'Member'}
                                      </span>
                                      <span className="text-slate-400">@{reply.author?.username || 'user'}</span>
                                    </div>
                                    {user && (user.id === reply.userId || user.role === 'admin') && (
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteComment(reply.id)}
                                        aria-label="Delete reply"
                                        className="text-slate-400 hover:text-red-500 p-0.5 cursor-pointer"
                                      >
                                        <Trash2 size={11} />
                                      </button>
                                    )}
                                  </div>
                                  <p className="text-xs text-slate-700 dark:text-slate-300 mt-0.5 whitespace-pre-wrap break-words">
                                    {reply.content}
                                  </p>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {!defaultCommentsOpen && (
                <div className="pt-1">
                  <Link
                    to={`/post/${post.id}`}
                    className="text-xs font-semibold text-[#1769FF] hover:underline"
                  >
                    Open full conversation thread →
                  </Link>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Report Post Modal */}
      {reportOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Report post"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setReportOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-[#0A192F] dark:text-white flex items-center gap-2">
                <Flag size={16} className="text-amber-500" />
                <span>Report post</span>
              </h3>
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X size={17} />
              </button>
            </div>

            {reportSent ? (
              <div className="py-6 text-center space-y-2">
                <CheckCircle2 size={32} className="text-emerald-500 mx-auto" />
                <p className="text-sm font-bold text-slate-900 dark:text-white">Report submitted</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Our moderation team will review this content under Community Guidelines.
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmitReport} className="space-y-3.5">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Reason for reporting
                  </label>
                  <select
                    value={reportReason}
                    onChange={(e) => setReportReason(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                  >
                    {REPORT_REASONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Additional context (optional)
                  </label>
                  <textarea
                    rows={3}
                    value={reportDetails}
                    onChange={(e) => setReportDetails(e.target.value)}
                    placeholder="Share any details that help moderators review this report..."
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white resize-none"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setReportOpen(false)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
                  >
                    Submit report
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </article>
  );
}
