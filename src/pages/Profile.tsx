import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useAuthStore } from '../store/useStore';
import { useTranslationStore, SUPPORTED_LANGUAGES } from '../store/useTranslationStore';
import { apiFetch } from '../lib/api';
import {
  ArrowLeft,
  MapPin,
  Link as LinkIcon,
  Calendar,
  Settings,
  Pencil,
  Camera,
  Globe,
  Loader2,
  Lock,
  Unlock,
  Ban,
  VolumeX,
  Flag,
  Bookmark,
  ShieldAlert,
  BarChart3,
  List as ListIcon,
  X,
} from 'lucide-react';
import PostCard, { Post } from '../components/PostCard';
import EditProfileModal from '../components/EditProfileModal';
import ChangeAvatarModal from '../components/ChangeAvatarModal';
import TranslationHeaderWidget from '../components/TranslationHeaderWidget';
import VerifiedBadge from '../components/VerifiedBadge';
import { safeAvatarSrc } from '../utils/avatarFallback';
import { useSeo } from '../hooks/useSeo';
import { trackSeoEvent } from '../lib/seoAnalytics';
import clsx from 'clsx';

function getSafeExternalUrl(raw?: string | null): string | null {
  if (!raw || !raw.trim()) return null;
  const candidate = raw.trim().startsWith('http') ? raw.trim() : `https://${raw.trim()}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export default function Profile({ handleOverride }: { handleOverride?: string } = {}) {
  const { id } = useParams();
  const navigate = useNavigate();
  const currentUser = useAuthStore((state) => state.user);
  const updateUser = useAuthStore((state) => state.updateUser);
  const profileId = handleOverride || id || currentUser?.id || 'me';

  const [profile, setProfile] = useState<any>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [activeTab, setActiveTab] = useState<'posts' | 'media'>('posts');
  const [loading, setLoading] = useState(true);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);
  const [isChangeAvatarOpen, setIsChangeAvatarOpen] = useState(false);
  const [followListModal, setFollowListModal] = useState<'followers' | 'following' | null>(null);
  const [followListUsers, setFollowListUsers] = useState<any[]>([]);
  const [followListLoading, setFollowListLoading] = useState(false);

  const hasProfileSubstance = Boolean(
    profile &&
      ((typeof profile.bio === 'string' && profile.bio.trim().length >= 10) ||
        posts.length > 0 ||
        profile.isVerified)
  );
  const isIndexableProfile = Boolean(
    profile && !profile.isPrivate && !profile.isBanned && !profile.isSuspended && hasProfileSubstance
  );
  const canonicalProfilePath = profile?.username
    ? `/@${encodeURIComponent(profile.username)}`
    : undefined;
  const profileHttpAvatar =
    profile?.avatar && /^https?:\/\//i.test(profile.avatar) ? profile.avatar : null;

  useSeo({
    title: profile
      ? `${profile.name} (@${profile.username}) – BellBird`
      : 'Member Profile – BellBird',
    description: profile?.bio
      ? `${profile.name} (@${profile.username}) on BellBird: ${String(profile.bio).replace(/\s+/g, ' ').trim().slice(0, 145)}`
      : profile
      ? `Follow ${profile.name} (@${profile.username}) on BellBird for real-time posts, photos, and conversations.`
      : 'Explore creators and conversations on BellBird.',
    canonicalPath: canonicalProfilePath,
    ogType: 'profile',
    image: profileHttpAvatar,
    imageAlt: profile ? `${profile.name} (@${profile.username}) on BellBird` : undefined,
    noIndex: !loading && !isIndexableProfile,
    jsonLd:
      isIndexableProfile && profile && canonicalProfilePath
        ? {
            '@context': 'https://schema.org',
            '@graph': [
              {
                '@type': 'ProfilePage',
                url: `${window.location.origin}${canonicalProfilePath}`,
                mainEntity: {
                  '@type': 'Person',
                  name: profile.name,
                  alternateName: `@${profile.username}`,
                  ...(profile.bio ? { description: profile.bio } : {}),
                  url: `${window.location.origin}${canonicalProfilePath}`,
                  ...(profileHttpAvatar ? { image: profileHttpAvatar } : {}),
                  interactionStatistic: {
                    '@type': 'InteractionCounter',
                    interactionType: 'https://schema.org/FollowAction',
                    userInteractionCount: profile.followers || 0,
                  },
                },
              },
              {
                '@type': 'BreadcrumbList',
                itemListElement: [
                  { '@type': 'ListItem', position: 1, name: 'Home', item: `${window.location.origin}/` },
                  { '@type': 'ListItem', position: 2, name: `@${profile.username}` },
                ],
              },
            ],
          }
        : null,
  });

  const { isRealtimeActive, targetLanguage, translateText } = useTranslationStore();
  const [translatedBio, setTranslatedBio] = useState<string | null>(null);
  const [showOriginalBio, setShowOriginalBio] = useState(false);
  const [isTranslatingBio, setIsTranslatingBio] = useState(false);

  const targetLangObj =
    SUPPORTED_LANGUAGES.find((l) => l.code === targetLanguage) || SUPPORTED_LANGUAGES[0];

  useEffect(() => {
    let cancelled = false;
    if (profile?.bio && isRealtimeActive) {
      setIsTranslatingBio(true);
      translateText(profile.bio, targetLanguage)
        .then((res) => {
          if (!cancelled) {
            setTranslatedBio(res);
            setShowOriginalBio(false);
          }
        })
        .finally(() => {
          if (!cancelled) setIsTranslatingBio(false);
        });
    } else if (!isRealtimeActive && !showOriginalBio) {
      setTranslatedBio(null);
    }
    return () => {
      cancelled = true;
    };
  }, [profile?.bio, isRealtimeActive, targetLanguage, translateText]);

  const handleManualTranslateBio = async () => {
    if (translatedBio) {
      setShowOriginalBio(!showOriginalBio);
      return;
    }
    if (!profile?.bio) return;
    setIsTranslatingBio(true);
    try {
      const res = await translateText(profile.bio, targetLanguage);
      setTranslatedBio(res);
      setShowOriginalBio(false);
    } finally {
      setIsTranslatingBio(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const userRes = await apiFetch(`/api/users/${encodeURIComponent(profileId)}`);
        let resolvedUser: any = null;
        if (userRes.ok) {
          resolvedUser = await userRes.json();
          if (!cancelled) setProfile(resolvedUser);
        } else if (currentUser && (profileId === 'me' || profileId === currentUser.id)) {
          resolvedUser = currentUser;
          if (!cancelled) setProfile(currentUser);
        }

        if (resolvedUser?.id) {
          const postsRes = await apiFetch(`/api/posts?authorId=${encodeURIComponent(resolvedUser.id)}&limit=30`);
          if (postsRes.ok && !cancelled) {
            const pData = await postsRes.json();
            setPosts(Array.isArray(pData) ? pData : pData.posts || []);
          }
        }
      } catch (err) {
        console.warn('[Profile] Error loading profile:', err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [profileId, currentUser?.id]);

  useEffect(() => {
    const handleUserUpdated = (e: Event) => {
      const updated = (e as CustomEvent).detail;
      if (!updated) return;
      setProfile((prev: any) => {
        if (!prev) return prev;
        if (prev.id === updated.id || prev.username === updated.username) {
          return { ...prev, ...updated };
        }
        return prev;
      });
    };
    window.addEventListener('bellbird:user-updated', handleUserUpdated);
    return () => window.removeEventListener('bellbird:user-updated', handleUserUpdated);
  }, []);

  const handleLike = async (postId: string) => {
    const res = await apiFetch(`/api/posts/${postId}/like`, { method: 'POST' });
    if (res.ok) {
      const updated = await res.json();
      setPosts((prev) => prev.map((p) => (p.id === postId ? updated : p)));
    }
  };

  const handleRepost = async (postId: string) => {
    const res = await apiFetch(`/api/posts/${postId}/repost`, { method: 'POST' });
    if (res.ok) {
      const updated = await res.json();
      setPosts((prev) => prev.map((p) => (p.id === postId ? updated : p)));
    }
  };

  const handleFollowToggle = async () => {
    if (!profile?.id) return;
    const wasFollowing = Boolean(profile.isFollowing);
    const res = await apiFetch(`/api/users/${profile.id}/follow`, { method: 'POST' });
    if (res.ok) {
      const updated = await res.json();
      setProfile((prev: any) => ({ ...prev, ...updated }));
      if (!wasFollowing) {
        trackSeoEvent('activation_event', { target: 'follow' });
      }
    }
  };

  const handleTogglePrivate = async () => {
    if (!profile?.id) return;
    const nextPrivacy = !profile.isPrivate;
    const res = await apiFetch(`/api/users/${profile.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isPrivate: nextPrivacy }),
    });
    if (res.ok) {
      const updated = await res.json();
      setProfile(updated);
      updateUser({ isPrivate: nextPrivacy });
      setActionMsg(nextPrivacy ? 'Account is now private (followers only).' : 'Account is now public.');
      setTimeout(() => setActionMsg(null), 2600);
    }
  };

  const handleBlockToggle = async () => {
    if (!profile?.id) return;
    const res = await apiFetch(`/api/users/${profile.id}/block`, {
      method: 'POST',
      body: JSON.stringify({ muteOnly: false }),
    });
    if (res.ok) {
      const data = await res.json();
      setProfile((prev: any) => ({ ...prev, isBlocked: data.blocked, isFollowing: data.blocked ? false : prev.isFollowing }));
      setActionMsg(data.blocked ? `Blocked @${profile.username}` : `Unblocked @${profile.username}`);
      setTimeout(() => setActionMsg(null), 2600);
    }
  };

  const handleMuteToggle = async () => {
    if (!profile?.id) return;
    const res = await apiFetch(`/api/users/${profile.id}/mute`, { method: 'POST' });
    if (res.ok) {
      const data = await res.json();
      setProfile((prev: any) => ({ ...prev, isMuted: data.muted }));
      setActionMsg(data.muted ? `Muted @${profile.username}` : `Unmuted @${profile.username}`);
      setTimeout(() => setActionMsg(null), 2600);
    }
  };

  const openFollowModal = async (kind: 'followers' | 'following') => {
    if (!profile?.id) return;
    setFollowListModal(kind);
    setFollowListLoading(true);
    try {
      const res = await apiFetch(`/api/users/${encodeURIComponent(profile.id)}/${kind}`);
      if (res.ok) {
        const list = await res.json();
        setFollowListUsers(Array.isArray(list) ? list : []);
      } else {
        setFollowListUsers([]);
      }
    } finally {
      setFollowListLoading(false);
    }
  };

  const handleModalUserFollowToggle = async (targetUserId: string) => {
    const res = await apiFetch(`/api/users/${targetUserId}/follow`, { method: 'POST' });
    if (res.ok) {
      const updated = await res.json();
      setFollowListUsers((prev) => prev.map((u) => (u.id === targetUserId ? { ...u, ...updated } : u)));
    }
  };

  const handleReportUser = async () => {
    if (!profile?.id) return;
    const res = await apiFetch('/api/reports', {
      method: 'POST',
      body: JSON.stringify({
        targetType: 'user',
        targetUserId: profile.id,
        reason: 'Profile review requested',
      }),
    });
    if (res.ok) {
      setActionMsg('Account reported for moderation review.');
      setTimeout(() => setActionMsg(null), 2600);
    }
  };

  if (loading) {
    return (
      <div className="p-6 space-y-4 animate-pulse bg-white dark:bg-slate-950 min-h-screen">
        <div className="h-36 bg-slate-200 dark:bg-slate-800 rounded-2xl" />
        <div className="w-24 h-24 rounded-full bg-slate-200 dark:bg-slate-800 -mt-12 ml-4 border-4 border-white dark:border-slate-950" />
        <div className="h-5 w-44 bg-slate-200 dark:bg-slate-800 rounded" />
        <div className="h-4 w-72 bg-slate-100 dark:bg-slate-900 rounded" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="p-12 text-center text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-950 min-h-screen">
        User not found.
      </div>
    );
  }

  const isOwnProfile = Boolean(!id || id === 'me' || currentUser?.id === profile.id);
  const safeWebsite = getSafeExternalUrl(profile.website);
  const displayedPosts = activeTab === 'media' ? posts.filter((p) => (p.media?.length || 0) > 0 || p.image) : posts;
  const joinedLabel = profile.createdAt
    ? new Date(profile.createdAt).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
    : '2026';

  return (
    <div className="w-full bg-white dark:bg-slate-950 pb-24 min-h-screen transition-colors">
      {/* Header */}
      <header className="sticky top-0 z-10 bg-white/90 dark:bg-slate-950/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-3 py-2.5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label="Back"
            className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors cursor-pointer"
          >
            <ArrowLeft size={19} />
          </button>
          <div>
            <div className="flex items-center gap-1.5">
              <h1 className="text-lg font-bold text-[#0A192F] dark:text-white">{profile.name}</h1>
              <VerifiedBadge isVerified={profile.isVerified} badgeType={profile.badgeType} size={16} />
              {profile.isPrivate && <Lock size={14} className="text-slate-400" />}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">{posts.length} posts</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <TranslationHeaderWidget />
          {isOwnProfile && (
            <Link
              to="/settings"
              aria-label="Settings"
              className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full text-slate-600 dark:text-slate-300"
            >
              <Settings size={19} />
            </Link>
          )}
        </div>
      </header>

      {actionMsg && (
        <div className="px-4 py-2.5 bg-blue-50 dark:bg-blue-950/50 border-b border-blue-200 dark:border-blue-900 text-xs font-semibold text-[#1769FF] text-center">
          {actionMsg}
        </div>
      )}

      {/* Cover & Avatar */}
      <div>
        <div
          className="h-32 sm:h-44 w-full bg-cover bg-center relative group bg-gradient-to-r from-[#0A192F] to-[#1769FF]"
          style={profile.coverImage ? { backgroundImage: `url(${profile.coverImage})` } : undefined}
        >
          {isOwnProfile && (
            <button
              type="button"
              onClick={() => setIsEditProfileOpen(true)}
              className="absolute top-3 right-3 bg-black/55 hover:bg-black/75 text-white px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 backdrop-blur-xs cursor-pointer"
            >
              <Camera size={13} />
              <span>Edit cover</span>
            </button>
          )}
        </div>

        <div className="px-4 sm:px-6 relative">
          <div className="flex flex-wrap justify-between items-end gap-2">
            <div className="relative -mt-12 sm:-mt-16">
              <div
                onClick={() => isOwnProfile && setIsChangeAvatarOpen(true)}
                className={clsx('relative rounded-full', isOwnProfile && 'cursor-pointer group')}
              >
                <img
                  src={safeAvatarSrc(profile.avatar, profile.name)}
                  alt={profile.name}
                  className="w-24 h-24 sm:w-28 sm:h-28 rounded-full border-4 border-white dark:border-slate-950 bg-slate-200 dark:bg-slate-800 object-cover shadow-xs"
                />
                {isOwnProfile && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsChangeAvatarOpen(true);
                    }}
                    aria-label="Change profile photo"
                    className="absolute bottom-1 right-1 bg-[#1769FF] hover:bg-blue-600 text-white p-2 rounded-full border-2 border-white dark:border-slate-950 shadow-sm cursor-pointer"
                  >
                    <Camera size={14} />
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-3">
              {isOwnProfile ? (
                <>
                  <button
                    type="button"
                    onClick={() => setIsChangeAvatarOpen(true)}
                    className="px-3.5 py-2 rounded-full font-bold border border-blue-200 dark:border-blue-900 text-[#1769FF] bg-blue-50/70 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-900/60 text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Camera size={14} />
                    <span>Change Photo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsEditProfileOpen(true)}
                    className="px-4 py-2 rounded-full font-bold border border-slate-300 dark:border-slate-700 text-[#0A192F] dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800 text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Pencil size={13} />
                    <span>Edit profile</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleTogglePrivate}
                    className="px-3.5 py-2 rounded-full font-bold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-[#1769FF] text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    {profile.isPrivate ? <Lock size={13} /> : <Unlock size={13} />}
                    <span>{profile.isPrivate ? 'Private' : 'Public'}</span>
                  </button>
                </>
              ) : currentUser ? (
                <>
                  <button
                    type="button"
                    onClick={handleFollowToggle}
                    className={clsx(
                      'px-5 py-2 rounded-full font-bold text-xs transition-colors cursor-pointer',
                      profile.isFollowing
                        ? 'border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-red-400 hover:text-red-500'
                        : profile.hasPendingFollowRequest
                        ? 'border border-blue-300 dark:border-blue-800 text-[#1769FF] bg-blue-50/70 dark:bg-blue-950/50 hover:border-red-400 hover:text-red-500'
                        : 'bg-[#1769FF] hover:bg-blue-600 text-white'
                    )}
                  >
                    {profile.isFollowing
                      ? 'Following'
                      : profile.hasPendingFollowRequest
                      ? 'Requested'
                      : 'Follow'}
                  </button>
                  <button
                    type="button"
                    onClick={handleMuteToggle}
                    className="px-3 py-2 rounded-full font-semibold border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 hover:text-[#1769FF] hover:border-[#1769FF] flex items-center gap-1 cursor-pointer"
                  >
                    <VolumeX size={13} />
                    <span>{profile.isMuted ? 'Unmute' : 'Mute'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleBlockToggle}
                    className="px-3 py-2 rounded-full font-semibold border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 hover:text-red-600 hover:border-red-300 flex items-center gap-1 cursor-pointer"
                  >
                    <Ban size={13} />
                    <span>{profile.isBlocked ? 'Unblock' : 'Block'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleReportUser}
                    aria-label="Report user"
                    className="p-2 rounded-full border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-amber-600 cursor-pointer"
                  >
                    <Flag size={14} />
                  </button>
                </>
              ) : (
                <Link
                  to="/auth"
                  className="px-5 py-2 rounded-full bg-[#1769FF] hover:bg-blue-600 text-white font-bold text-xs transition-colors"
                >
                  Sign in to follow
                </Link>
              )}
            </div>
          </div>

          <div className="mt-3">
            <div className="flex items-center gap-1.5">
              <h2 className="text-xl font-bold text-[#0A192F] dark:text-white">{profile.name}</h2>
              <VerifiedBadge isVerified={profile.isVerified} badgeType={profile.badgeType} size={18} />
            </div>
            <p className="text-slate-500 dark:text-slate-400 text-sm">@{profile.username}</p>
          </div>

          {/* Bio + Translation */}
          {profile.bio && (
            <div className="mt-2.5">
              <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                {translatedBio && !showOriginalBio ? translatedBio : profile.bio}
              </p>
              <div className="mt-1 text-xs">
                {isTranslatingBio ? (
                  <span className="inline-flex items-center gap-1 text-[#1769FF]">
                    <Loader2 size={11} className="animate-spin" /> Translating bio...
                  </span>
                ) : translatedBio && !showOriginalBio ? (
                  <button
                    type="button"
                    onClick={() => setShowOriginalBio(true)}
                    className="text-[11px] text-[#1769FF] hover:underline cursor-pointer"
                  >
                    {targetLangObj.flag} Translated · Show original
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleManualTranslateBio}
                    className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400 hover:text-[#1769FF] cursor-pointer"
                  >
                    <Globe size={11} />
                    <span>Translate bio to {targetLangObj.name}</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Metadata strip */}
          <div className="flex flex-wrap gap-x-4 gap-y-1.5 mt-3 text-xs text-slate-500 dark:text-slate-400">
            {profile.location && (
              <span className="inline-flex items-center gap-1">
                <MapPin size={14} /> {profile.location}
              </span>
            )}
            {safeWebsite && (
              <a
                href={safeWebsite}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#1769FF] hover:underline"
              >
                <LinkIcon size={14} /> {safeWebsite.replace(/^https?:\/\//, '')}
              </a>
            )}
            <span className="inline-flex items-center gap-1">
              <Calendar size={14} /> Joined {joinedLabel}
            </span>
          </div>

          {/* Clickable Follower / Following counts */}
          <div className="flex gap-5 mt-3.5 text-sm">
            <button
              type="button"
              onClick={() => openFollowModal('following')}
              className="hover:underline cursor-pointer"
            >
              <strong className="text-[#0A192F] dark:text-white tabular-nums">{profile.following}</strong>{' '}
              <span className="text-slate-500 dark:text-slate-400">Following</span>
            </button>
            <button
              type="button"
              onClick={() => openFollowModal('followers')}
              className="hover:underline cursor-pointer"
            >
              <strong className="text-[#0A192F] dark:text-white tabular-nums">{profile.followers}</strong>{' '}
              <span className="text-slate-500 dark:text-slate-400">Followers</span>
            </button>
          </div>

          {isOwnProfile && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs font-semibold">
              <Link to="/analytics" className="text-[#1769FF] hover:underline inline-flex items-center gap-1">
                <BarChart3 size={13} /> Analytics
              </Link>
              <span className="text-slate-300 dark:text-slate-700">·</span>
              <Link to="/lists" className="text-[#1769FF] hover:underline inline-flex items-center gap-1">
                <ListIcon size={13} /> Lists
              </Link>
              <span className="text-slate-300 dark:text-slate-700">·</span>
              <Link to="/bookmarks" className="text-[#1769FF] hover:underline inline-flex items-center gap-1">
                <Bookmark size={13} /> Bookmarks
              </Link>
              <span className="text-slate-300 dark:text-slate-700">·</span>
              <Link to="/settings" className="text-[#1769FF] hover:underline inline-flex items-center gap-1">
                <Settings size={13} /> Settings
              </Link>
              <span className="text-slate-300 dark:text-slate-700">·</span>
              <Link to="/policies" className="text-slate-600 dark:text-slate-400 hover:text-[#1769FF] hover:underline">
                Guidelines &amp; Privacy
              </Link>
              {(currentUser?.role === 'admin' || currentUser?.role === 'moderator') && (
                <>
                  <span className="text-slate-300 dark:text-slate-700">·</span>
                  <Link to="/admin" className="text-[#1769FF] hover:underline inline-flex items-center gap-1">
                    <ShieldAlert size={13} /> Admin Panel
                  </Link>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="mt-4 border-b border-slate-200 dark:border-slate-800 flex text-sm font-bold">
        <button
          type="button"
          onClick={() => setActiveTab('posts')}
          className={clsx(
            'flex-1 py-3 text-center relative cursor-pointer',
            activeTab === 'posts' ? 'text-[#0A192F] dark:text-white' : 'text-slate-500 dark:text-slate-400'
          )}
        >
          Posts
          {activeTab === 'posts' && (
            <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-12 h-0.5 bg-[#1769FF] rounded-full" />
          )}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('media')}
          className={clsx(
            'flex-1 py-3 text-center relative cursor-pointer',
            activeTab === 'media' ? 'text-[#0A192F] dark:text-white' : 'text-slate-500 dark:text-slate-400'
          )}
        >
          Media
          {activeTab === 'media' && (
            <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-12 h-0.5 bg-[#1769FF] rounded-full" />
          )}
        </button>
      </div>

      {/* Posts List */}
      <div>
        {displayedPosts.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            {activeTab === 'media' ? 'No media posts yet.' : 'No posts yet.'}
          </div>
        ) : (
          displayedPosts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              onLike={handleLike}
              onRepost={handleRepost}
              onDelete={(pid) => setPosts((prev) => prev.filter((p) => p.id !== pid))}
            />
          ))
        )}
      </div>

      <EditProfileModal
        isOpen={isEditProfileOpen}
        onClose={() => setIsEditProfileOpen(false)}
        onSaved={(updated) => setProfile((prev: any) => ({ ...prev, ...updated }))}
      />

      <ChangeAvatarModal
        isOpen={isChangeAvatarOpen}
        onClose={() => setIsChangeAvatarOpen(false)}
        onAvatarUpdated={(newAvatarUrl) => setProfile((prev: any) => ({ ...prev, avatar: newAvatarUrl }))}
      />

      {/* Followers / Following List Modal */}
      {followListModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={followListModal === 'followers' ? 'Followers' : 'Following'}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setFollowListModal(null)}
        >
          <div
            className="w-full max-w-md max-h-[75vh] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#0A192F] dark:text-white capitalize">
                {profile.name} · {followListModal}
              </h3>
              <button
                type="button"
                onClick={() => setFollowListModal(null)}
                className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X size={17} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {followListLoading ? (
                <div className="py-10 flex items-center justify-center gap-2 text-xs text-slate-400">
                  <Loader2 size={15} className="animate-spin text-[#1769FF]" />
                  <span>Loading accounts...</span>
                </div>
              ) : followListUsers.length === 0 ? (
                <p className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                  No accounts to show yet.
                </p>
              ) : (
                followListUsers.map((person) => (
                  <div key={person.id} className="px-4 py-3 flex items-center justify-between gap-3">
                    <Link
                      to={`/profile/${person.id}`}
                      onClick={() => setFollowListModal(null)}
                      className="flex items-center gap-2.5 min-w-0"
                    >
                      <img
                        src={safeAvatarSrc(person.avatar, person.name)}
                        alt={person.name}
                        className="w-9 h-9 rounded-full object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1 text-xs font-bold text-slate-900 dark:text-white truncate">
                          <span className="truncate">{person.name}</span>
                          <VerifiedBadge isVerified={person.isVerified} badgeType={person.badgeType} size={13} />
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          @{person.username}
                        </p>
                      </div>
                    </Link>
                    {currentUser && person.id !== currentUser.id && (
                      <button
                        type="button"
                        onClick={() => handleModalUserFollowToggle(person.id)}
                        className={clsx(
                          'px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer shrink-0',
                          person.isFollowing
                            ? 'border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                            : person.hasPendingFollowRequest
                            ? 'border border-blue-300 dark:border-blue-800 text-[#1769FF]'
                            : 'bg-[#1769FF] text-white hover:bg-blue-600'
                        )}
                      >
                        {person.isFollowing
                          ? 'Following'
                          : person.hasPendingFollowRequest
                          ? 'Requested'
                          : 'Follow'}
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
