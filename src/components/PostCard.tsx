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
  Send,
  Check,
  CheckCircle2,
  X,
} from 'lucide-react';
import { useAuthStore } from '../store/useStore';
import { useTranslationStore, SUPPORTED_LANGUAGES } from '../store/useTranslationStore';
import { apiFetch } from '../lib/api';
import { safeAvatarSrc } from '../utils/avatarFallback';
import clsx from 'clsx';
import { Link } from 'react-router-dom';

export interface Post {
  id: string;
  content: string;
  image: string | null;
  media?: Array<{ id: string; url: string; type: 'image' | 'video' }>;
  likes: number;
  comments: number;
  reposts?: number;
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
  };
}

interface CommentItem {
  id: string;
  postId: string;
  userId: string;
  content: string;
  createdAt: string;
  author: {
    id: string;
    name: string;
    username: string;
    avatar: string;
  } | null;
}

interface PostCardProps {
  post: Post;
  onLike?: (postId: string) => void;
  onRepost?: (postId: string) => void;
  onDelete?: (postId: string) => void;
  onBookmark?: (postId: string) => void;
  onAuthorBlocked?: (authorId: string) => void;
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
  onBookmark,
  onAuthorBlocked,
}: PostCardProps) {
  const user = useAuthStore((state) => state.user);
  const bookmarks = useAuthStore((state) => state.bookmarks);
  const toggleBookmark = useAuthStore((state) => state.toggleBookmark);

  // Translation
  const { isRealtimeActive, targetLanguage, translateText } = useTranslationStore();
  const [translatedContent, setTranslatedContent] = useState<string | null>(null);
  const [showOriginal, setShowOriginal] = useState(false);
  const [isTranslating, setIsTranslating] = useState(false);

  // Comments
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentsList, setCommentsList] = useState<CommentItem[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [commentSubmitting, setCommentSubmitting] = useState(false);
  const [commentCount, setCommentCount] = useState(post.comments || 0);

  // Local engagement / actions
  const [menuOpen, setMenuOpen] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState(REPORT_REASONS[0]);
  const [reportDetails, setReportDetails] = useState('');
  const [reportSent, setReportSent] = useState(false);

  useEffect(() => {
    setCommentCount(post.comments || 0);
  }, [post.comments]);

  const isLiked = Boolean(post.isLiked || (user && post.likedBy?.includes(user.id)));
  const isReposted = Boolean(post.isReposted);
  const isBookmarked = bookmarks.includes(post.id) || Boolean(post.isBookmarked);
  const canDelete = Boolean(
    user && (user.id === post.author.id || user.role === 'admin' || user.role === 'moderator')
  );

  const targetLangObj =
    SUPPORTED_LANGUAGES.find((l) => l.code === targetLanguage) || SUPPORTED_LANGUAGES[0];

  useEffect(() => {
    let cancelled = false;
    if (isRealtimeActive && post.content) {
      setIsTranslating(true);
      translateText(post.content, targetLanguage)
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
  }, [isRealtimeActive, targetLanguage, post.content, translateText]);

  const handleManualTranslate = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (translatedContent) {
      setShowOriginal(!showOriginal);
      return;
    }
    setIsTranslating(true);
    try {
      const result = await translateText(post.content, targetLanguage);
      setTranslatedContent(result);
      setShowOriginal(false);
    } finally {
      setIsTranslating(false);
    }
  };

  const handleBookmarkClick = async (e: React.MouseEvent) => {
    e.stopPropagation();
    toggleBookmark(post.id);
    onBookmark?.(post.id);
    try {
      await apiFetch(`/api/posts/${post.id}/bookmark`, { method: 'POST' });
    } catch {
      // revert silently if offline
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
        body: JSON.stringify({ content: commentText.trim() }),
      });
      if (res.ok) {
        const created = await res.json();
        setCommentsList((prev) => [...prev, created]);
        setCommentCount((c) => c + 1);
        setCommentText('');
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
    const shareUrl = `${window.location.origin}/?post=${post.id}`;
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

  const displayText = translatedContent && !showOriginal ? translatedContent : post.content;
  const isCurrentlyTranslated = Boolean(translatedContent && !showOriginal);
  const rawMedia =
    post.media && post.media.length > 0
      ? post.media
      : post.image
      ? [{ id: 'img', url: post.image, type: 'image' as const }]
      : [];
  const mediaList = rawMedia.filter((m) => typeof m.url === 'string' && m.url.trim().length > 0);

  return (
    <article className="border-b border-slate-200/80 dark:border-slate-800/80 p-4 sm:p-5 hover:bg-slate-50/60 dark:hover:bg-slate-900/40 transition-colors">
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
              {post.author.isVerified && (
                <CheckCircle2 size={14} className="text-[#1769FF] shrink-0" aria-label="Verified account" />
              )}
              <span className="text-slate-500 dark:text-slate-400 truncate text-xs sm:text-sm">
                @{post.author.username}
              </span>
              <span className="text-slate-400 dark:text-slate-600">·</span>
              <time
                dateTime={post.createdAt}
                className="text-slate-500 dark:text-slate-400 text-xs shrink-0 tabular-nums"
              >
                {formatDistanceToNow(new Date(post.createdAt), { addSuffix: false })}
              </time>
            </div>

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
                  {user && user.id !== post.author.id && (
                    <>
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
          </div>

          {/* Body Text */}
          <div className="text-slate-900 dark:text-slate-100 text-[15px] leading-relaxed whitespace-pre-wrap break-words mb-2">
            {renderFormattedContent(displayText)}
          </div>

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

          {/* Media Attachments */}
          {mediaList.length > 0 && (
            <div className="mb-3 space-y-2">
              {mediaList.map((m) => (
                <div
                  key={m.id}
                  className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900"
                >
                  {m.type === 'video' ? (
                    <video src={m.url} controls preload="metadata" className="w-full max-h-96 bg-black" />
                  ) : (
                    <img
                      src={m.url}
                      alt="Post attachment"
                      loading="lazy"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                      className="w-full h-auto object-cover max-h-96"
                    />
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Engagement Bar */}
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 max-w-md pt-0.5">
            <button
              type="button"
              aria-label="Comments"
              onClick={handleToggleComments}
              className={clsx(
                'flex items-center gap-1.5 group transition-colors min-h-[40px] -ml-2 px-2 cursor-pointer',
                commentsOpen ? 'text-[#1769FF]' : 'hover:text-[#1769FF]'
              )}
            >
              <div className="p-1.5 rounded-full group-hover:bg-blue-50 dark:group-hover:bg-blue-950/50 transition-colors">
                <MessageCircle size={17} />
              </div>
              <span className="text-xs font-semibold tabular-nums">{commentCount}</span>
            </button>

            <button
              type="button"
              aria-label={isReposted ? 'Undo repost' : 'Repost'}
              onClick={() => onRepost?.(post.id)}
              className={clsx(
                'flex items-center gap-1.5 group transition-colors min-h-[40px] px-2 cursor-pointer',
                isReposted ? 'text-emerald-600 dark:text-emerald-400' : 'hover:text-emerald-600 dark:hover:text-emerald-400'
              )}
            >
              <div className="p-1.5 rounded-full group-hover:bg-emerald-50 dark:group-hover:bg-emerald-950/40 transition-colors">
                <Repeat2 size={17} />
              </div>
              <span className="text-xs font-semibold tabular-nums">{post.reposts || 0}</span>
            </button>

            <button
              type="button"
              aria-label={isLiked ? 'Unlike post' : 'Like post'}
              onClick={() => onLike?.(post.id)}
              className={clsx(
                'flex items-center gap-1.5 group transition-colors min-h-[40px] px-2 cursor-pointer',
                isLiked ? 'text-rose-500' : 'hover:text-rose-500'
              )}
            >
              <div className="p-1.5 rounded-full group-hover:bg-rose-50 dark:group-hover:bg-rose-950/40 transition-colors">
                <Heart size={17} fill={isLiked ? 'currentColor' : 'none'} />
              </div>
              <span className="text-xs font-semibold tabular-nums">{post.likes}</span>
            </button>

            <button
              type="button"
              aria-label="Share post"
              onClick={handleShare}
              className="flex items-center gap-1 group transition-colors hover:text-[#1769FF] min-h-[40px] px-2 cursor-pointer"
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
                'flex items-center group transition-colors min-h-[40px] px-2 cursor-pointer',
                isBookmarked ? 'text-[#1769FF]' : 'hover:text-[#1769FF]'
              )}
            >
              <div className="p-1.5 rounded-full group-hover:bg-blue-50 dark:group-hover:bg-blue-950/50 transition-colors">
                <Bookmark size={17} fill={isBookmarked ? 'currentColor' : 'none'} />
              </div>
            </button>
          </div>

          {/* Comments Drawer */}
          {commentsOpen && (
            <div className="mt-3 pt-3 border-t border-slate-200/80 dark:border-slate-800 space-y-3">
              <form onSubmit={handlePostComment} className="flex gap-2">
                <input
                  type="text"
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Write a reply..."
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

              {commentsLoading ? (
                <p className="text-xs text-slate-400">Loading replies...</p>
              ) : commentsList.length === 0 ? (
                <p className="text-xs text-slate-400">No replies yet. Start the conversation.</p>
              ) : (
                <div className="space-y-2.5">
                  {commentsList.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200/60 dark:border-slate-800"
                    >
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
                        <p className="text-xs text-slate-700 dark:text-slate-300 mt-1 whitespace-pre-wrap break-words">
                          {c.content}
                        </p>
                      </div>
                    </div>
                  ))}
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
