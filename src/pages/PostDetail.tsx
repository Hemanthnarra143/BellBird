import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Loader2, MessageSquareOff } from 'lucide-react';
import { apiFetch } from '../lib/api';
import PostCard, { Post } from '../components/PostCard';
import { useSeo } from '../hooks/useSeo';

export default function PostDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [post, setPost] = useState<Post | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const postSnippet = post?.content
    ? post.content.replace(/\s+/g, ' ').trim().slice(0, 48)
    : '';
  const postFirstHttpImg = post?.media?.find(
    (m) => m.type !== 'video' && /^https?:\/\//i.test(m.url)
  );
  const isSubstantivePost = Boolean(
    post && (post.content.trim().length >= 20 || (post.media?.length ?? 0) > 0)
  );
  const isIndexablePost = Boolean(
    post && (!post.visibility || post.visibility === 'public') && isSubstantivePost
  );
  const authorCanonicalPath = post?.author?.username
    ? `/@${encodeURIComponent(post.author.username)}`
    : '';

  useSeo({
    title: post
      ? `${post.author.name} on BellBird: "${postSnippet}${post.content.length > 48 ? '…' : ''}"`
      : 'Post Conversation – BellBird',
    description: post
      ? `${post.author.name} (@${post.author.username}): ${post.content.replace(/\s+/g, ' ').trim().slice(0, 150)}`
      : 'Read real-time conversations, replies, and media on BellBird.',
    canonicalPath: id ? `/post/${id}` : undefined,
    ogType: 'article',
    image: postFirstHttpImg?.url || null,
    imageAlt: postFirstHttpImg?.altText || (post ? `Post by ${post.author.name} on BellBird` : undefined),
    noIndex: !loading && !isIndexablePost,
    jsonLd:
      isIndexablePost && post
        ? {
            '@context': 'https://schema.org',
            '@graph': [
              {
                '@type': 'SocialMediaPosting',
                headline: post.content.replace(/\s+/g, ' ').trim().slice(0, 110),
                articleBody: post.content,
                datePublished: post.createdAt,
                ...(post.editedAt ? { dateModified: post.editedAt } : {}),
                url: `${window.location.origin}/post/${post.id}`,
                author: {
                  '@type': 'Person',
                  name: post.author.name,
                  alternateName: `@${post.author.username}`,
                  url: `${window.location.origin}${authorCanonicalPath}`,
                },
                interactionStatistic: [
                  {
                    '@type': 'InteractionCounter',
                    interactionType: 'https://schema.org/LikeAction',
                    userInteractionCount: post.likes,
                  },
                  {
                    '@type': 'InteractionCounter',
                    interactionType: 'https://schema.org/CommentAction',
                    userInteractionCount: post.comments,
                  },
                  {
                    '@type': 'InteractionCounter',
                    interactionType: 'https://schema.org/ShareAction',
                    userInteractionCount: post.reposts ?? 0,
                  },
                ],
              },
              {
                '@type': 'BreadcrumbList',
                itemListElement: [
                  { '@type': 'ListItem', position: 1, name: 'Home', item: `${window.location.origin}/` },
                  {
                    '@type': 'ListItem',
                    position: 2,
                    name: `@${post.author.username}`,
                    item: `${window.location.origin}${authorCanonicalPath}`,
                  },
                  { '@type': 'ListItem', position: 3, name: `Post #${post.id}` },
                ],
              },
            ],
          }
        : null,
  });

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    setLoading(true);
    setError(null);

    apiFetch(`/api/posts/${id}`)
      .then(async (res) => {
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || 'Post not found');
        }
        return res.json();
      })
      .then((data) => {
        if (!cancelled) setPost(data.post || null);
      })
      .catch((err) => {
        if (!cancelled) setError(err?.message || 'Unable to load post');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  const handleLike = async (postId: string) => {
    const res = await apiFetch(`/api/posts/${postId}/like`, { method: 'POST' });
    if (res.ok) {
      const updated = await res.json();
      setPost(updated);
    }
  };

  const handleRepost = async (postId: string) => {
    const res = await apiFetch(`/api/posts/${postId}/repost`, { method: 'POST' });
    if (res.ok) {
      const updated = await res.json();
      setPost(updated);
    }
  };

  return (
    <div className="w-full min-h-screen bg-white dark:bg-slate-950 pb-24">
      <header className="sticky top-0 z-30 bg-white/90 dark:bg-slate-950/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 px-4 py-3 flex items-center gap-4">
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label="Go back"
          className="p-2 -ml-2 rounded-full text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <ArrowLeft size={19} />
        </button>
        <div>
          <h1 className="text-lg font-bold text-[#0A192F] dark:text-white leading-tight">Post</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">Conversation thread</p>
        </div>
      </header>

      {loading ? (
        <div className="py-16 flex items-center justify-center gap-2 text-sm text-slate-500 dark:text-slate-400">
          <Loader2 size={18} className="animate-spin text-[#1769FF]" />
          <span>Loading conversation...</span>
        </div>
      ) : error || !post ? (
        <div className="py-16 px-6 text-center max-w-sm mx-auto">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-900 text-slate-400 flex items-center justify-center mx-auto mb-3">
            <MessageSquareOff size={22} />
          </div>
          <h2 className="text-base font-bold text-[#0A192F] dark:text-white mb-1">
            {error || 'Post unavailable'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
            This post may have been deleted or belongs to a private account.
          </p>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="px-5 py-2 rounded-full bg-[#1769FF] text-white text-xs font-bold cursor-pointer"
          >
            Back to Home
          </button>
        </div>
      ) : (
        <div>
          <div className="px-5 py-2.5 border-b border-slate-100 dark:border-slate-900 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            <span>{new Date(post.createdAt).toLocaleString()}</span>
            <span>·</span>
            <span>
              <strong className="text-slate-900 dark:text-white">{post.impressions ?? 1}</strong> Views
            </span>
            <span>·</span>
            <span>
              <strong className="text-slate-900 dark:text-white">{post.reposts ?? 0}</strong> Reposts
            </span>
            <span>·</span>
            <span>
              <strong className="text-slate-900 dark:text-white">{post.likes}</strong> Likes
            </span>
          </div>

          <PostCard
            post={post}
            defaultCommentsOpen={true}
            onLike={handleLike}
            onRepost={handleRepost}
            onEdit={(updated) => setPost(updated)}
            onDelete={() => navigate('/')}
          />
        </div>
      )}
    </div>
  );
}
