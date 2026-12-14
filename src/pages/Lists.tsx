import React, { useEffect, useState } from 'react';
import { List as ListIcon, Plus, Trash2, Users, Lock, Globe, UserPlus, UserMinus, Loader2, X } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuthStore, User } from '../store/useStore';
import { safeAvatarSrc } from '../utils/avatarFallback';
import VerifiedBadge from '../components/VerifiedBadge';
import PostCard, { Post } from '../components/PostCard';
import clsx from 'clsx';

interface CustomList {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  isPrivate: boolean;
  createdAt: string;
  memberCount: number;
  members: User[];
  owner: User | null;
}

export default function Lists() {
  const user = useAuthStore((s) => s.user);
  const [lists, setLists] = useState<CustomList[]>([]);
  const [selectedListId, setSelectedListId] = useState<string | null>(null);
  const [listPosts, setListPosts] = useState<Post[]>([]);
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [postsLoading, setPostsLoading] = useState(false);

  // Create modal
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isPrivate, setIsPrivate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Member picker modal
  const [membersModalOpen, setMembersModalOpen] = useState(false);
  const [memberSearch, setMemberSearch] = useState('');

  const loadLists = async () => {
    try {
      const [listsRes, usersRes] = await Promise.all([apiFetch('/api/lists'), apiFetch('/api/users')]);
      if (listsRes.ok) {
        const data: CustomList[] = await listsRes.json();
        setLists(Array.isArray(data) ? data : []);
        if (data.length > 0 && !selectedListId) {
          setSelectedListId(data[0].id);
        }
      }
      if (usersRes.ok) {
        const uData = await usersRes.json();
        if (Array.isArray(uData)) setAllUsers(uData);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLists();
  }, []);

  const selectedList = lists.find((l) => l.id === selectedListId) || null;

  useEffect(() => {
    if (!selectedListId) {
      setListPosts([]);
      return;
    }
    setPostsLoading(true);
    apiFetch(`/api/lists/${selectedListId}/posts`)
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => setListPosts(Array.isArray(data) ? data : []))
      .finally(() => setPostsLoading(false));
  }, [selectedListId]);

  const handleCreateList = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    setError(null);
    try {
      const res = await apiFetch('/api/lists', {
        method: 'POST',
        body: JSON.stringify({ name: name.trim(), description: description.trim(), isPrivate }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not create list');
      if (data?.id) {
        setLists((prev) => [data, ...prev]);
        setSelectedListId(data.id);
      }
      setName('');
      setDescription('');
      setIsPrivate(false);
      setCreateOpen(false);
    } catch (err: any) {
      setError(err?.message || 'Failed to create list');
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteList = async (id: string) => {
    const res = await apiFetch(`/api/lists/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setLists((prev) => {
        const remaining = prev.filter((l) => l.id !== id);
        if (selectedListId === id) setSelectedListId(remaining[0]?.id || null);
        return remaining;
      });
    }
  };

  const handleToggleMember = async (member: User) => {
    if (!selectedList) return;
    const res = await apiFetch(`/api/lists/${selectedList.id}/members`, {
      method: 'POST',
      body: JSON.stringify({ memberId: member.id }),
    });
    if (res.ok) {
      const { added } = await res.json();
      setLists((prev) =>
        prev.map((l) => {
          if (l.id !== selectedList.id) return l;
          const nextMembers = added
            ? [...l.members, member]
            : l.members.filter((m) => m.id !== member.id);
          return { ...l, members: nextMembers, memberCount: nextMembers.length };
        })
      );
      // Reload list timeline
      const postsRes = await apiFetch(`/api/lists/${selectedList.id}/posts`);
      if (postsRes.ok) {
        const data = await postsRes.json();
        setListPosts(Array.isArray(data) ? data : []);
      }
    }
  };

  const handleLike = async (postId: string) => {
    const res = await apiFetch(`/api/posts/${postId}/like`, { method: 'POST' });
    if (res.ok) {
      const updated = await res.json();
      setListPosts((prev) => prev.map((p) => (p.id === postId ? updated : p)));
    }
  };

  const handleRepost = async (postId: string) => {
    const res = await apiFetch(`/api/posts/${postId}/repost`, { method: 'POST' });
    if (res.ok) {
      const updated = await res.json();
      setListPosts((prev) => prev.map((p) => (p.id === postId ? updated : p)));
    }
  };

  const filteredCandidates = allUsers.filter((u) => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return true;
    return u.name.toLowerCase().includes(q) || u.username.toLowerCase().includes(q);
  });

  return (
    <div className="w-full min-h-screen bg-white dark:bg-slate-950 pb-24">
      <header className="sticky top-0 z-30 bg-white/90 dark:bg-slate-950/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 px-4 py-3 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold text-[#0A192F] dark:text-white leading-tight">Lists</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Curated timelines organized by topic or community
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="px-4 py-2 rounded-full bg-[#1769FF] hover:bg-blue-600 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus size={14} />
          <span>New List</span>
        </button>
      </header>

      {loading ? (
        <div className="py-16 flex items-center justify-center gap-2 text-sm text-slate-400">
          <Loader2 size={18} className="animate-spin text-[#1769FF]" />
          <span>Loading lists...</span>
        </div>
      ) : lists.length === 0 ? (
        <div className="py-16 px-6 text-center max-w-sm mx-auto">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/50 text-[#1769FF] flex items-center justify-center mx-auto mb-3">
            <ListIcon size={22} />
          </div>
          <h2 className="text-base font-bold text-[#0A192F] dark:text-white mb-1">No lists created yet</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
            Group creators into focused timelines—like Tech News, Friends, or Photography—without cluttering your main feed.
          </p>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="px-5 py-2.5 rounded-full bg-[#1769FF] text-white text-xs font-bold cursor-pointer"
          >
            Create your first list
          </button>
        </div>
      ) : (
        <div>
          {/* Horizontal List Selector */}
          <div className="px-4 py-3 border-b border-slate-200/80 dark:border-slate-800 flex items-center gap-2 overflow-x-auto">
            {lists.map((l) => {
              const active = l.id === selectedListId;
              return (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setSelectedListId(l.id)}
                  className={clsx(
                    'px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors shrink-0 inline-flex items-center gap-1.5 cursor-pointer',
                    active
                      ? 'bg-[#1769FF] text-white border-[#1769FF]'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-[#1769FF]'
                  )}
                >
                  {l.isPrivate ? <Lock size={12} /> : <Globe size={12} />}
                  <span>{l.name}</span>
                  <span className={clsx('tabular-nums text-[11px]', active ? 'text-blue-100' : 'text-slate-400')}>
                    · {l.memberCount}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Active List Summary */}
          {selectedList && (
            <div className="px-5 py-4 border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-[#0A192F] dark:text-white truncate">
                    {selectedList.name}
                  </h2>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {selectedList.isPrivate ? 'Private' : 'Public'} · {selectedList.memberCount}{' '}
                    {selectedList.memberCount === 1 ? 'member' : 'members'}
                  </span>
                </div>
                {selectedList.description && (
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">{selectedList.description}</p>
                )}
              </div>

              {user && selectedList.ownerId === user.id && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setMembersModalOpen(true)}
                    className="px-3.5 py-1.5 rounded-full border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-[#1769FF] hover:text-[#1769FF] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Users size={13} />
                    <span>Manage members</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteList(selectedList.id)}
                    aria-label="Delete list"
                    className="p-2 rounded-full text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* List Timeline */}
          {postsLoading ? (
            <div className="py-14 flex items-center justify-center gap-2 text-xs text-slate-400">
              <Loader2 size={16} className="animate-spin text-[#1769FF]" />
              <span>Loading list timeline...</span>
            </div>
          ) : listPosts.length === 0 ? (
            <div className="py-14 px-6 text-center max-w-sm mx-auto">
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1">
                No posts in this list yet
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                Add creators to this list to see their posts aggregated here.
              </p>
              {user && selectedList?.ownerId === user.id && (
                <button
                  type="button"
                  onClick={() => setMembersModalOpen(true)}
                  className="px-4 py-2 rounded-full bg-[#1769FF] text-white text-xs font-bold cursor-pointer"
                >
                  Add members
                </button>
              )}
            </div>
          ) : (
            <div>
              {listPosts.map((post) => (
                <PostCard key={post.id} post={post} onLike={handleLike} onRepost={handleRepost} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Create List Modal */}
      {createOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Create new list"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setCreateOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-[#0A192F] dark:text-white">Create a new List</h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X size={17} />
              </button>
            </div>
            <form onSubmit={handleCreateList} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  List name
                </label>
                <input
                  type="text"
                  required
                  maxLength={60}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Design Inspiration, Core Engineering"
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:border-[#1769FF] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  maxLength={200}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="What kind of accounts belong in this list?"
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white resize-none focus:border-[#1769FF] focus:outline-none"
                />
              </div>
              <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-800 cursor-pointer">
                <div>
                  <span className="block text-xs font-bold text-slate-800 dark:text-slate-200">Make private</span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Only you can view this list
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={isPrivate}
                  onChange={(e) => setIsPrivate(e.target.checked)}
                  className="w-4 h-4 accent-[#1769FF]"
                />
              </label>
              {error && <p className="text-xs text-red-500">{error}</p>}
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating || !name.trim()}
                  className="px-5 py-2 rounded-xl bg-[#1769FF] text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
                >
                  {creating ? 'Creating...' : 'Create List'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manage Members Modal */}
      {membersModalOpen && selectedList && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Manage list members"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setMembersModalOpen(false)}
        >
          <div
            className="w-full max-w-md max-h-[80vh] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#0A192F] dark:text-white">
                Members · {selectedList.name}
              </h3>
              <button
                type="button"
                onClick={() => setMembersModalOpen(false)}
                className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X size={17} />
              </button>
            </div>
            <div className="p-3 border-b border-slate-200 dark:border-slate-800">
              <input
                type="text"
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
                placeholder="Search creators to add or remove..."
                className="w-full px-3.5 py-2 text-xs rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:border-[#1769FF] focus:outline-none"
              />
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {filteredCandidates.map((candidate) => {
                const isMember = selectedList.members.some((m) => m.id === candidate.id);
                return (
                  <div key={candidate.id} className="px-4 py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={safeAvatarSrc(candidate.avatar, candidate.name)}
                        alt={candidate.name}
                        className="w-9 h-9 rounded-full object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1 text-xs font-bold text-slate-900 dark:text-white truncate">
                          <span className="truncate">{candidate.name}</span>
                          <VerifiedBadge isVerified={candidate.isVerified} badgeType={candidate.badgeType} size={13} />
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          @{candidate.username}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleMember(candidate)}
                      className={clsx(
                        'px-3 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0',
                        isMember
                          ? 'border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-red-400 hover:text-red-500'
                          : 'bg-[#1769FF] text-white hover:bg-blue-600'
                      )}
                    >
                      {isMember ? <UserMinus size={12} /> : <UserPlus size={12} />}
                      <span>{isMember ? 'Remove' : 'Add'}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
