import { create } from 'zustand';

export interface User {
  id: string;
  username: string;
  name: string;
  avatar: string;
  email?: string;
  phone?: string | null;
  phoneVerified?: boolean;
  provider?: string;
  coverImage?: string | null;
  bio: string;
  location?: string | null;
  website?: string | null;
  role?: string;
  followers: number;
  following: number;
  isPremium?: boolean;
  isVerified?: boolean;
  badgeType?: 'blue' | 'gold' | 'silver';
  profileVisits?: number;
  isPrivate?: boolean;
  isSuspended?: boolean;
  isBanned?: boolean;
  isFollowing?: boolean;
  isBlocked?: boolean;
  isMuted?: boolean;
  allowDMs?: boolean;
  twoFactor?: boolean;
  dataSaver?: boolean;
  reducedMotion?: boolean;
  fontSize?: 'small' | 'medium' | 'large';
}

export interface QuotedPostRef {
  id: string;
  authorId: string;
  content: string;
  image?: string | null;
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

export type ThemeMode = 'light' | 'dark';

function getInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  try {
    const saved = localStorage.getItem('bellbird_theme');
    if (saved === 'dark' || saved === 'light') {
      document.documentElement.classList.toggle('dark', saved === 'dark');
      return saved;
    }
    const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
    const mode: ThemeMode = prefersDark ? 'dark' : 'light';
    document.documentElement.classList.toggle('dark', mode === 'dark');
    return mode;
  } catch {
    return 'light';
  }
}

interface AuthState {
  user: User | null;
  /** Stored strictly in JS memory (never localStorage or sessionStorage) */
  token: string | null;
  authReady: boolean;
  theme: ThemeMode;
  isComposeOpen: boolean;
  quotedPostToCompose: QuotedPostRef | null;
  newPostCount: number;
  unreadNotifications: number;
  bookmarks: string[];
  onlineUserIds: string[];
  setAuthReady: (ready: boolean) => void;
  login: (user: User, token: string) => void;
  logout: () => void;
  updateUser: (fields: Partial<User>) => void;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  openCompose: () => void;
  openQuoteCompose: (post: QuotedPostRef) => void;
  closeCompose: () => void;
  triggerFeedRefresh: () => void;
  setUnreadNotifications: (count: number) => void;
  incrementUnreadNotifications: () => void;
  setBookmarks: (ids: string[]) => void;
  toggleBookmark: (postId: string) => void;
  clearAllBookmarks: () => void;
  setOnlineUserIds: (ids: string[]) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: null,
  authReady: false,
  theme: getInitialTheme(),
  isComposeOpen: false,
  quotedPostToCompose: null,
  newPostCount: 0,
  unreadNotifications: 0,
  bookmarks: [],
  onlineUserIds: [],
  setAuthReady: (ready) => set({ authReady: ready }),
  login: (user, token) => set({ user, token, authReady: true }),
  logout: () =>
    set({
      user: null,
      token: null,
      isComposeOpen: false,
      quotedPostToCompose: null,
      bookmarks: [],
      unreadNotifications: 0,
    }),
  updateUser: (fields) =>
    set((state) => ({
      user: state.user ? { ...state.user, ...fields } : null,
    })),
  setTheme: (theme) => {
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', theme === 'dark');
    }
    try {
      localStorage.setItem('bellbird_theme', theme);
    } catch {
      // ignore storage failure
    }
    set({ theme });
  },
  toggleTheme: () =>
    set((state) => {
      const next: ThemeMode = state.theme === 'dark' ? 'light' : 'dark';
      if (typeof document !== 'undefined') {
        document.documentElement.classList.toggle('dark', next === 'dark');
      }
      try {
        localStorage.setItem('bellbird_theme', next);
      } catch {
        // ignore storage failure
      }
      return { theme: next };
    }),
  openCompose: () => set({ isComposeOpen: true, quotedPostToCompose: null }),
  openQuoteCompose: (post) => set({ isComposeOpen: true, quotedPostToCompose: post }),
  closeCompose: () => set({ isComposeOpen: false, quotedPostToCompose: null }),
  triggerFeedRefresh: () => set((state) => ({ newPostCount: state.newPostCount + 1 })),
  setUnreadNotifications: (count) => set({ unreadNotifications: Math.max(0, count) }),
  incrementUnreadNotifications: () =>
    set((state) => ({ unreadNotifications: state.unreadNotifications + 1 })),
  setBookmarks: (ids) => set({ bookmarks: ids }),
  toggleBookmark: (postId) =>
    set((state) => {
      const exists = state.bookmarks.includes(postId);
      return {
        bookmarks: exists
          ? state.bookmarks.filter((id) => id !== postId)
          : [...state.bookmarks, postId],
      };
    }),
  clearAllBookmarks: () => set({ bookmarks: [] }),
  setOnlineUserIds: (ids) => set({ onlineUserIds: ids }),
}));
