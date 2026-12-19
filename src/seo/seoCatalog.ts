// Shared BellBird SEO Content Catalog (used by both SSR serverSeo.ts and React public pages)

export const SITE_NAME = 'BellBird';
export const SITE_FULL_NAME = 'BellBird Social Media';
export const OFFICIAL_DOMAIN = 'https://bellbird.ai.studio';

export const BRAND_ALTERNATE_NAMES = [
  'BellBird Social Media',
  'BellBird App',
  'BellBird Social',
  'BellBird Social Network',
];

export const BRAND_SAME_AS = [
  'https://play.google.com/store/apps/details?id=studio.ai.bellbird.social',
];

export const HOME_SEO = {
  title: 'BellBird – Social Media Platform | Share Posts & Communities',
  description:
    'BellBird is the official social media platform to share posts, follow people, explore curated topics, and join real-time conversations with privacy controls.',
  h1: 'Connect, share, and discover on BellBird',
  ogImageAlt: 'BellBird – Official Social Media Platform for Posts, People & Communities',
  focusKeyword: 'BellBird',
};

export interface BrandFaqItem {
  question: string;
  answer: string;
}

export const HOME_FAQ: BrandFaqItem[] = [
  {
    question: 'What is BellBird?',
    answer:
      'BellBird (bellbird.ai.studio) is a real-time social media platform where you can publish text, photo, and short video posts, follow people and curated topics, send direct messages, and manage your own timeline and privacy settings.',
  },
  {
    question: 'Is BellBird free to join and use?',
    answer:
      'Yes. Creating a BellBird account, publishing posts, following creators, browsing topic hubs, and using privacy and safety controls are free across web, Android, and iOS.',
  },
  {
    question: 'How do I download the BellBird app?',
    answer:
      'You can access BellBird directly in any browser at bellbird.ai.studio, install the Android Trusted Web Activity release from the Download page, or add BellBird to your iPhone or iPad home screen from Safari.',
  },
  {
    question: 'How does BellBird protect account privacy and safety?',
    answer:
      'BellBird enforces privacy on the server: you can switch to a Private Account with follow-request approvals, mute words or accounts, block users, export your data in JSON format, and review country-specific privacy regulations inside Privacy & Settings.',
  },
];

export interface BreadcrumbItem {
  name: string;
  path: string;
}

export interface SeoPageSection {
  heading: string;
  body: string;
  bullets?: string[];
}

export interface SeoStaticPage {
  slug: string;
  path: string;
  parentPage: string;
  parentPath: string;
  focusKeyword: string;
  title: string;
  description: string;
  h1: string;
  kicker: string;
  summary: string;
  updatedAt: string;
  breadcrumbs: BreadcrumbItem[];
  sections: SeoPageSection[];
  relatedLinks: Array<{ label: string; path: string; note: string }>;
  ctaLabel: string;
  ctaPath: string;
  priority: string;
  changefreq: 'daily' | 'weekly' | 'monthly';
}

export const STATIC_SEO_PAGES: SeoStaticPage[] = [
  {
    slug: 'features',
    path: '/features',
    parentPage: 'Home (/)',
    parentPath: '/',
    focusKeyword: 'BellBird features',
    title: 'BellBird Features | Posts, Discovery & Privacy Controls',
    description:
      'Explore BellBird features for public conversation, media sharing with alt text, curated topic discovery, profile controls, and built-in community safety.',
    h1: 'Built for clear public conversation and user control',
    kicker: 'BellBird product overview',
    summary:
      'BellBird brings together real-time publishing, transparent timelines, private messaging, and explicit safety tools in one responsive social platform for web and Android.',
    updatedAt: '2026-12-15',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Features', path: '/features' },
    ],
    sections: [
      {
        heading: '01. Posts, media, and threaded conversations',
        body: 'Publish text updates, multi-image posts with descriptive alt text, short video, quote posts, and threaded replies while choosing who can view or reply.',
        bullets: [
          'Audience visibility per post: public, followers-only, or mentioned-only',
          'Accessible alt text on uploaded photos and automatic draft saving',
          'Real-time likes, reposts, bookmarks, and quote conversations',
        ],
      },
      {
        heading: '02. Topic discovery and transparent timelines',
        body: 'Switch between a chronological Following timeline and a ranked For You feed, explore active hashtag communities, and tune recommendations with Not Interested signals or muted words.',
        bullets: [
          'Curated topic hubs with editorial context and public conversation threads',
          'Keyword muting with configurable expiration windows',
          'One-click recommendation reset whenever you want a fresh feed',
        ],
      },
      {
        heading: '03. Profiles, following, and curated lists',
        body: 'Share a clean canonical handle URL, customize your bio and header, organize accounts into custom lists, or lock your account behind approve-and-decline follow requests.',
        bullets: [
          'Canonical public profile URLs (/@handle) when your account is public',
          'Private account mode with explicit follow-request review',
          'Direct messages and community rooms with typing and read states',
        ],
      },
      {
        heading: '04. Privacy, safety, and accessibility built in',
        body: 'Block or silently mute accounts, report policy violations into an audited moderation queue, inspect active sessions, export your account data as JSON, and configure reduced motion or contrast preferences.',
      },
    ],
    relatedLinks: [
      { label: 'Posts & Conversations', path: '/features/posts-and-conversations', note: 'Publishing, replies, reposts, and audience controls' },
      { label: 'Discovery & Topics', path: '/features/discovery', note: 'Explore, curated topics, and feed controls' },
      { label: 'Profiles & Following', path: '/features/profiles-and-following', note: 'Handles, private requests, and custom lists' },
      { label: 'Community Safety', path: '/safety', note: 'Moderation, blocking, muting, and reporting' },
    ],
    ctaLabel: 'Create your BellBird account',
    ctaPath: '/auth',
    priority: '0.9',
    changefreq: 'weekly',
  },
  {
    slug: 'features/posts-and-conversations',
    path: '/features/posts-and-conversations',
    parentPage: 'Features (/features)',
    parentPath: '/features',
    focusKeyword: 'BellBird posts and conversations',
    title: 'BellBird Posts & Conversations | Share Updates & Replies',
    description:
      'Share BellBird posts and conversations with up to four photos, alt text, short videos, quote posts, threaded replies, and per-post audience controls.',
    h1: 'Share posts and join real-time conversations',
    kicker: 'BellBird features · Posting and conversation',
    summary:
      'Every BellBird post supports clear formatting, accessible media attachments, quote context, and granular visibility settings so you always know who can see and join your thread.',
    updatedAt: '2026-12-15',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Features', path: '/features' },
      { name: 'Posts & Conversations', path: '/features/posts-and-conversations' },
    ],
    sections: [
      {
        heading: 'Rich publishing with accessibility first',
        body: 'Compose concise updates or detailed reflections up to 500 characters, attach up to four compressed images with custom alt text, or share short videos and GIFs. Local draft auto-save keeps works in progress safe if you switch tabs.',
      },
      {
        heading: 'Replies, reposts, and quote posts',
        body: 'Respond directly in threaded conversations, repost updates to your followers, or add your own commentary with a quote post. Save helpful threads privately with Bookmarks for quick reference later.',
      },
      {
        heading: 'Per-post visibility and reply controls',
        body: 'Select Public, Followers Only, or Mentioned Only before publishing. Non-public posts are never exposed to search crawlers or unauthenticated visitors.',
      },
    ],
    relatedLinks: [
      { label: 'How to publish a post', path: '/help/publish-a-post', note: 'Step-by-step posting guide' },
      { label: 'Discovery & Topics', path: '/features/discovery', note: 'How hashtags and feeds surface public threads' },
      { label: 'Privacy Controls', path: '/privacy', note: 'How visibility settings protect your posts' },
    ],
    ctaLabel: 'Start posting on BellBird',
    ctaPath: '/auth',
    priority: '0.8',
    changefreq: 'monthly',
  },
  {
    slug: 'features/discovery',
    path: '/features/discovery',
    parentPage: 'Features (/features)',
    parentPath: '/features',
    focusKeyword: 'BellBird topic discovery',
    title: 'BellBird Topic Discovery | Explore Hashtags & Public Feeds',
    description:
      'Explore BellBird topic discovery with active hashtag communities, curated topic hubs, public conversations, transparent feeds, and muted keyword filters.',
    h1: 'Discover topics, communities, and public discussions',
    kicker: 'BellBird features · Discovery',
    summary:
      'Find conversations worth following without giving up control of your timeline. BellBird combines curated topic hubs, fast full-text search, and clear chronological or ranked feeds.',
    updatedAt: '2026-12-15',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Features', path: '/features' },
      { name: 'Discovery', path: '/features/discovery' },
    ],
    sections: [
      {
        heading: 'Curated topic hubs and active hashtags',
        body: 'Browse curated topic pages covering technology, design systems, web engineering, photography, and privacy. Each hub highlights real public posts from active BellBird members.',
      },
      {
        heading: 'Chronological Following and transparent For You feeds',
        body: 'Stay strictly chronological in your Following tab or switch to For You to discover new voices. Mark any post as Not Interested or reset recommendation signals in one click.',
      },
      {
        heading: 'Muted keywords and real-time translation',
        body: 'Filter out spoilers or unwanted topics by muting keywords for 24 hours, 7 days, 30 days, or indefinitely. Translate international posts on demand so language never blocks discovery.',
      },
    ],
    relatedLinks: [
      { label: 'Technology Topic Hub', path: '/topics/technology', note: 'Live technology discussions on BellBird' },
      { label: 'Design Systems Topic Hub', path: '/topics/designsystems', note: 'Inclusive UI and design conversations' },
      { label: 'Following People & Topics Guide', path: '/help/follow-people-and-topics', note: 'Tips for building a high-signal feed' },
    ],
    ctaLabel: 'Explore BellBird',
    ctaPath: '/auth',
    priority: '0.8',
    changefreq: 'monthly',
  },
  {
    slug: 'features/profiles-and-following',
    path: '/features/profiles-and-following',
    parentPage: 'Features (/features)',
    parentPath: '/features',
    focusKeyword: 'BellBird profiles and following',
    title: 'BellBird Profiles & Following | Handles, Lists & Privacy',
    description:
      'Customize BellBird profiles and following with your canonical @handle, private follow requests, custom curated lists, and direct messaging controls.',
    h1: 'Build your profile and follow people you trust',
    kicker: 'BellBird features · Community',
    summary:
      'Your BellBird profile puts your voice, bio, website, and recent posts front and center, while giving you full authority over who can follow you and see your updates.',
    updatedAt: '2026-12-15',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Features', path: '/features' },
      { name: 'Profiles & Following', path: '/features/profiles-and-following' },
    ],
    sections: [
      {
        heading: 'Readable profile URLs and creator presence',
        body: 'Public accounts receive a clean canonical handle link (/@username), custom avatar and banner images, verified creator badges where approved, and a dedicated media tab.',
      },
      {
        heading: 'Private accounts and follow-request approvals',
        body: 'Turn on Private Account mode at any time in Settings. New followers must request access before viewing your posts, and switching to private immediately removes your profile from public search indexing.',
      },
      {
        heading: 'Custom Lists and Direct Messages',
        body: 'Group creators and colleagues into focused custom lists, and move public discussions into one-to-one or community direct messages whenever needed.',
      },
    ],
    relatedLinks: [
      { label: 'Account Privacy Guide', path: '/help/account-privacy', note: 'How to lock your account and manage requests' },
      { label: 'Getting Started Guide', path: '/help/getting-started', note: 'Set up your profile in minutes' },
      { label: 'Safety & Protections', path: '/safety', note: 'Blocking, muting, and anti-abuse controls' },
    ],
    ctaLabel: 'Claim your handle',
    ctaPath: '/auth',
    priority: '0.8',
    changefreq: 'monthly',
  },
  {
    slug: 'safety',
    path: '/safety',
    parentPage: 'Home (/)',
    parentPath: '/',
    focusKeyword: 'BellBird community safety',
    title: 'BellBird Community Safety | Block, Mute & Report Tools',
    description:
      'Learn how BellBird community safety protects members with blocking, silent muting, keyword filters, private accounts, reporting, and audited moderation.',
    h1: 'Community safety built into every interaction',
    kicker: 'BellBird trust and safety',
    summary:
      'Healthy public conversation depends on clear boundaries and responsive safety tools. BellBird gives every member immediate self-defense controls backed by transparent community guidelines.',
    updatedAt: '2026-12-15',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Safety', path: '/safety' },
    ],
    sections: [
      {
        heading: 'Personal safety controls: block, mute, and filter',
        body: 'Block an account to sever follows, hide posts in both directions, and stop unwanted direct messages. Use Mute when you want to remove someone from your timeline quietly, or mute specific words with optional expiration dates.',
      },
      {
        heading: 'Reporting harmful content and audited moderation',
        body: 'Report spam, harassment, impersonation, or unsafe content directly from any post or profile. Every moderation decision is tracked in an internal audit log, and restricted or suspended content is immediately excluded from public discovery and search indexing.',
      },
      {
        heading: 'Reply and message boundaries',
        body: 'Choose whether everyone, only followers, or only mentioned accounts can reply to your posts, and configure who is permitted to send you direct message requests.',
      },
    ],
    relatedLinks: [
      { label: 'How to block, mute, and report', path: '/help/block-mute-and-report', note: 'Step-by-step safety walkthrough' },
      { label: 'Community Guidelines', path: '/policies?section=guidelines', note: 'Full community standards and enforcement policy' },
      { label: 'Privacy Practices', path: '/privacy', note: 'Data ownership and account privacy controls' },
    ],
    ctaLabel: 'Review full Community Guidelines',
    ctaPath: '/policies?section=guidelines',
    priority: '0.8',
    changefreq: 'monthly',
  },
  {
    slug: 'privacy',
    path: '/privacy',
    parentPage: 'Home (/)',
    parentPath: '/',
    focusKeyword: 'BellBird privacy controls',
    title: 'BellBird Privacy Controls | Private Accounts & Data Export',
    description:
      'Manage BellBird privacy controls, search indexability, active login sessions, and JSON data exports. Private accounts and messages are never indexed.',
    h1: 'Your account, your visibility, your data',
    kicker: 'BellBird privacy',
    summary:
      'BellBird enforces privacy on the server, not just in visual settings. Private profiles, direct messages, bookmarks, notifications, and settings are strictly protected and never exposed to search engines.',
    updatedAt: '2026-12-15',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Privacy', path: '/privacy' },
    ],
    sections: [
      {
        heading: 'Server-enforced indexability and private accounts',
        body: 'Search crawlers can only access public pages and quality-eligible public posts or profiles. The moment you make your account private, delete a post, or restrict visibility to followers, public indexing is revoked automatically.',
      },
      {
        heading: 'Session visibility and account security',
        body: 'Review active devices and login sessions directly inside Settings, revoke unfamiliar sessions immediately, and protect your account with password recovery and verification controls.',
      },
      {
        heading: 'Data portability and deletion requests',
        body: 'Download a structured JSON archive of your profile, posts, settings, and social graph at any time, or submit an account deactivation or deletion request directly from Settings.',
      },
    ],
    relatedLinks: [
      { label: 'Manage Account Privacy Guide', path: '/help/account-privacy', note: 'Configure privacy step by step' },
      { label: 'Full Privacy Policy', path: '/policies?section=privacy', note: 'Complete legal privacy notice' },
      { label: 'Community Safety', path: '/safety', note: 'Blocking, muting, and moderation' },
    ],
    ctaLabel: 'Read full Privacy Policy',
    ctaPath: '/policies?section=privacy',
    priority: '0.8',
    changefreq: 'monthly',
  },
  {
    slug: 'about',
    path: '/about',
    parentPage: 'Home (/)',
    parentPath: '/',
    focusKeyword: 'About BellBird',
    title: 'About BellBird | Social Media Mission, Platform & Contact',
    description:
      'Learn about BellBird Social Media, a fast and accessible social networking platform built for clear public conversations, discovery, and user privacy.',
    h1: 'About BellBird Social Media',
    kicker: 'About BellBird',
    summary:
      'BellBird was built to make public social conversation faster, calmer, and more accountable — combining real-time web performance with transparent feeds, strong privacy defaults, and WCAG-aligned accessibility.',
    updatedAt: '2026-12-15',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'About', path: '/about' },
    ],
    sections: [
      {
        heading: 'Why we built BellBird',
        body: 'People want a place to share ideas, follow creators, and discuss live topics without opaque algorithms or confusing privacy defaults. BellBird focuses on essential social tools done cleanly: fast timelines, accessible media, private messaging, and real user controls.',
      },
      {
        heading: 'Accessible by design across web and mobile',
        body: 'BellBird supports full keyboard navigation, screen-reader labels, alt text on post images, configurable high-contrast and large-text modes, reduced-motion preferences, and responsive layouts from phones to desktop monitors.',
      },
      {
        heading: 'Contact and support',
        body: 'For product help, start in the BellBird Help Center. For safety or policy inquiries, review our Community Guidelines and Privacy Policy or use the in-app reporting tools.',
      },
    ],
    relatedLinks: [
      { label: 'Explore BellBird Features', path: '/features', note: 'See what is live on BellBird today' },
      { label: 'Download BellBird', path: '/download', note: 'Install on Android, iOS, or desktop web' },
      { label: 'BellBird Help Center', path: '/help', note: 'Guides and troubleshooting' },
    ],
    ctaLabel: 'Join BellBird',
    ctaPath: '/auth',
    priority: '0.7',
    changefreq: 'monthly',
  },
  {
    slug: 'download',
    path: '/download',
    parentPage: 'Home (/)',
    parentPath: '/',
    focusKeyword: 'Download BellBird app',
    title: 'Download BellBird App | Android, iPhone (iOS) & Web',
    description:
      'Download BellBird app on Android, iPhone, or desktop. Install the verified Android Trusted Web Activity package or add BellBird to your iOS home screen.',
    h1: 'Get BellBird on Android, iPhone, and the web',
    kicker: 'BellBird mobile & web app',
    summary:
      'Connect, share posts, follow people, and discover conversations on BellBird wherever you are. Use the verified Android package or install the fast Progressive Web App on iPhone and desktop.',
    updatedAt: '2026-12-15',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Download', path: '/download' },
    ],
    sections: [
      {
        heading: 'Android app (Trusted Web Activity · API 35)',
        body: 'BellBird for Android (package ID studio.ai.bellbird.social) runs full-screen with Digital Asset Links verification, native notification support, and automatic updates synced with bellbird.ai.studio.',
      },
      {
        heading: 'iPhone & iPad (iOS Safari Web App)',
        body: 'Open bellbird.ai.studio in Safari on iPhone or iPad, tap the Share button, and choose Add to Home Screen for an app-like full-screen experience with fast offline-resilient navigation.',
      },
      {
        heading: 'Desktop web app (Chrome, Edge, Safari, Firefox)',
        body: 'Access the complete BellBird experience directly in your browser with real-time WebSocket updates, keyboard navigation, and optional desktop PWA installation.',
      },
    ],
    relatedLinks: [
      { label: 'Getting Started Guide', path: '/help/getting-started', note: 'Create your account and set up your profile' },
      { label: 'Troubleshooting', path: '/help/troubleshooting', note: 'Help with installing or refreshing the app' },
      { label: 'Privacy & Data Controls', path: '/privacy', note: 'How BellBird handles permissions and data' },
    ],
    ctaLabel: 'Open BellBird Web App',
    ctaPath: '/auth',
    priority: '0.85',
    changefreq: 'weekly',
  },
];

export interface HelpArticle {
  slug: string;
  path: string;
  category: 'Onboarding' | 'Features' | 'Safety & Privacy' | 'Support';
  focusKeyword: string;
  title: string;
  description: string;
  h1: string;
  shortAnswer: string;
  readMinutes: number;
  updatedAt: string;
  reviewer: string;
  steps: Array<{ title: string; body: string }>;
  relatedPaths: string[];
}

export const HELP_ARTICLES: HelpArticle[] = [
  {
    slug: 'what-is-bellbird',
    path: '/help/what-is-bellbird',
    category: 'Onboarding',
    focusKeyword: 'What is BellBird',
    title: 'What Is BellBird? | BellBird Help Center',
    description:
      'Learn what BellBird Social Media is, how public posts, topic hubs, and private accounts work, and how to join safely on web or mobile.',
    h1: 'What is BellBird?',
    shortAnswer:
      'BellBird is a real-time social networking platform where you can publish text, photo, and video posts, follow people and topics, chat privately, and manage your own privacy and feed controls.',
    readMinutes: 3,
    updatedAt: '2026-12-15',
    reviewer: 'BellBird Product Team',
    steps: [
      {
        title: 'Public conversation and creator profiles',
        body: 'Follow people you trust, reply in threaded conversations, share quote posts, and browse curated topic hubs without needing to sift through opaque feeds.',
      },
      {
        title: 'Two clear timelines: For You and Following',
        body: 'Switch between chronological updates from accounts you follow and a discovery feed tailored by transparent signals you can reset anytime.',
      },
      {
        title: 'Privacy and community safety from day one',
        body: 'Switch to a private account with follow-request approvals, mute words temporarily or permanently, block unwanted accounts, and export your data in JSON format.',
      },
    ],
    relatedPaths: ['/help/getting-started', '/features', '/download'],
  },
  {
    slug: 'getting-started',
    path: '/help/getting-started',
    category: 'Onboarding',
    focusKeyword: 'Getting started on BellBird',
    title: 'Getting Started on BellBird | Create Account & Profile',
    description:
      'Step-by-step guide to getting started on BellBird: create your account, claim your @username, customize your profile, and follow topics.',
    h1: 'Getting started on BellBird',
    shortAnswer:
      'Create a BellBird account using your email or Google Sign-In, pick a readable @username, add a short bio and profile picture, and follow creators or topic hubs to populate your feed.',
    readMinutes: 4,
    updatedAt: '2026-12-15',
    reviewer: 'BellBird Onboarding Team',
    steps: [
      {
        title: '1. Create your account',
        body: 'Open the Sign in page and choose Create Account with your display name, unique username, email, and strong password (8+ characters), or sign in directly with Google.',
      },
      {
        title: '2. Complete your profile',
        body: 'Visit your Profile and click Edit Profile to add a bio, location, website link, cover banner, and profile photo. Adding a clear bio helps people recognize you and makes public profiles eligible for discovery.',
      },
      {
        title: '3. Follow people and topics',
        body: 'Open Explore or any curated topic hub to follow creators and discussions that interest you. Your Following timeline updates immediately in real time.',
      },
      {
        title: '4. Review your privacy and accessibility preferences',
        body: 'Open Settings to choose public or private mode, tune notifications, and set reduced-motion, contrast, or font-size preferences.',
      },
    ],
    relatedPaths: ['/help/account-privacy', '/help/publish-a-post', '/features/profiles-and-following'],
  },
  {
    slug: 'account-privacy',
    path: '/help/account-privacy',
    category: 'Safety & Privacy',
    focusKeyword: 'BellBird account privacy',
    title: 'BellBird Account Privacy | Private Accounts & Sessions',
    description:
      'Manage BellBird account privacy: lock your profile, approve follow requests, limit replies and DMs, revoke login sessions, and export data.',
    h1: 'How to manage account privacy on BellBird',
    shortAnswer:
      'Open Settings → Privacy & Safety to switch your account to Private, control who can reply or message you, review active login sessions, or download a JSON archive of your account.',
    readMinutes: 4,
    updatedAt: '2026-12-15',
    reviewer: 'BellBird Trust & Safety',
    steps: [
      {
        title: '1. Turn on Private Account mode',
        body: 'Go to Settings → Privacy & Safety and enable Private Account. Existing followers keep access, new followers must send a follow request for your approval, and your profile and posts are automatically excluded from search indexing.',
      },
      {
        title: '2. Set reply and message request rules',
        body: 'Choose whether everyone, followers only, or mentioned accounts can reply to your posts, and set direct message request permissions to everyone, followers, or nobody.',
      },
      {
        title: '3. Inspect and revoke active sessions',
        body: 'Open Settings → Security & Sessions to view your active devices and sign out any session you no longer recognize.',
      },
      {
        title: '4. Export your data or request deletion',
        body: 'In Settings → Data & Account, download a complete JSON export of your BellBird data or submit an account deactivation or deletion request.',
      },
    ],
    relatedPaths: ['/privacy', '/help/block-mute-and-report', '/safety'],
  },
  {
    slug: 'publish-a-post',
    path: '/help/publish-a-post',
    category: 'Features',
    focusKeyword: 'Publish a post on BellBird',
    title: 'Publish a Post on BellBird | Photos, Video & Alt Text',
    description:
      'Learn how to publish a post on BellBird with up to four photos, descriptive alt text, audience visibility settings, and auto-saved drafts.',
    h1: 'How to publish a post on BellBird',
    shortAnswer:
      'Click the Compose button, write your post (up to 500 characters), optionally attach up to four images with alt text or a short video, pick your audience visibility, and click Post.',
    readMinutes: 3,
    updatedAt: '2026-12-15',
    reviewer: 'BellBird Product Team',
    steps: [
      {
        title: '1. Open the composer and write your post',
        body: 'Use the Post button in the navigation bar to open the composer. Add #hashtags to join topic communities and @mentions to notify specific people.',
      },
      {
        title: '2. Attach media and add descriptive alt text',
        body: 'Upload up to four photos or a short video. Click the Alt label on each photo to write concise descriptive alt text so screen-reader users and search engines understand your visuals.',
      },
      {
        title: '3. Choose your audience visibility',
        body: 'Select Public (visible to everyone), Followers Only (visible only to approved followers), or Mentioned Only before publishing.',
      },
      {
        title: '4. Edit or delete anytime',
        body: 'Open the menu on any of your published posts to edit wording or permanently remove the post from timelines and public search.',
      },
    ],
    relatedPaths: ['/features/posts-and-conversations', '/help/follow-people-and-topics', '/topics/technology'],
  },
  {
    slug: 'follow-people-and-topics',
    path: '/help/follow-people-and-topics',
    category: 'Features',
    focusKeyword: 'Follow people and topics on BellBird',
    title: 'Follow People, Hashtags & Lists on BellBird | Help Guide',
    description:
      'Learn how to follow people and topics on BellBird, explore curated topic hubs, organize custom lists, and reset feed recommendations.',
    h1: 'How to follow people, topics, and curated lists',
    shortAnswer:
      'Click Follow on any profile, explore curated topic pages or search hashtags to find conversations, and group accounts into custom Lists for focused reading.',
    readMinutes: 3,
    updatedAt: '2026-12-15',
    reviewer: 'BellBird Community Team',
    steps: [
      {
        title: '1. Follow profiles and manage follow requests',
        body: 'Click Follow on a member profile. If the account is private, your button displays Requested until the owner approves you in their Notifications tab.',
      },
      {
        title: '2. Explore hashtags and curated topic hubs',
        body: 'Click any #hashtag inside a post or browse BellBird topic hubs to read public discussions grouped around a single theme.',
      },
      {
        title: '3. Organize feeds with custom Lists',
        body: 'Open Lists from the sidebar to create public or private lists (such as Design Peers or Engineering Updates) and view a dedicated chronological feed for those members.',
      },
      {
        title: '4. Fine-tune recommendations',
        body: 'Use Not Interested on any For You post or click Reset recommendations in the feed header to clear prior ranking signals.',
      },
    ],
    relatedPaths: ['/features/discovery', '/features/profiles-and-following', '/topics/webdev'],
  },
  {
    slug: 'block-mute-and-report',
    path: '/help/block-mute-and-report',
    category: 'Safety & Privacy',
    focusKeyword: 'Block mute report BellBird',
    title: 'Block, Mute & Report on BellBird | Safety Guide',
    description:
      'Step-by-step instructions to block accounts, mute users or keywords with expiration timers, and report harmful posts or profiles on BellBird.',
    h1: 'How to block, mute, and report on BellBird',
    shortAnswer:
      'Open the menu on any post or profile to Block, Mute, or Report an account. To hide specific words or hashtags across your feed, add them under Settings → Muted Words.',
    readMinutes: 4,
    updatedAt: '2026-12-15',
    reviewer: 'BellBird Trust & Safety',
    steps: [
      {
        title: '1. Block an account',
        body: 'Visit the profile and choose Block. Blocking removes any follow relationship, prevents the blocked user from viewing your posts or messaging you, and hides their posts from your timeline.',
      },
      {
        title: '2. Mute an account or mute specific keywords',
        body: 'Choose Mute on a profile to quietly hide their posts without unfollowing. For topics or spoilers, go to Settings → Muted Words, enter a phrase, and pick a duration (24 hours, 7 days, 30 days, or forever).',
      },
      {
        title: '3. Report harmful content or accounts',
        body: 'Click Report on any post or profile, select the violation category, and add context. Reports enter the audited BellBird moderation queue for review.',
      },
    ],
    relatedPaths: ['/safety', '/help/community-guidelines', '/help/account-privacy'],
  },
  {
    slug: 'community-guidelines',
    path: '/help/community-guidelines',
    category: 'Safety & Privacy',
    focusKeyword: 'BellBird community guidelines rules',
    title: 'BellBird Community Guidelines | Rules & Moderation',
    description:
      'Read BellBird community guidelines covering respectful conduct, authenticity, spam prevention, content reporting, and moderation enforcement.',
    h1: 'BellBird community guidelines overview',
    shortAnswer:
      'BellBird prohibits harassment, hate speech, impersonation, non-consensual private information sharing, spam, and illegal content. Violations may result in content removal, suspension, or account bans.',
    readMinutes: 3,
    updatedAt: '2026-12-15',
    reviewer: 'BellBird Trust & Safety',
    steps: [
      {
        title: 'Respectful public dialogue',
        body: 'Debate ideas vigorously without targeting individuals with abuse, threats, coordinated harassment, or hate speech.',
      },
      {
        title: 'Authenticity and anti-spam integrity',
        body: 'Do not impersonate people or organizations, operate deceptive automated spam campaigns, or post malicious links.',
      },
      {
        title: 'Privacy and intellectual property',
        body: 'Never share private personal information (doxxing), private direct messages without consent, or content you do not have the right to distribute.',
      },
    ],
    relatedPaths: ['/policies?section=guidelines', '/safety', '/help/block-mute-and-report'],
  },
  {
    slug: 'troubleshooting',
    path: '/help/troubleshooting',
    category: 'Support',
    focusKeyword: 'BellBird troubleshooting',
    title: 'Troubleshooting BellBird | Login, Updates & Notifications',
    description:
      'BellBird troubleshooting guide for sign-in issues, refreshing cached web assets, Android app installation, camera permissions, and notifications.',
    h1: 'Troubleshooting BellBird on web and mobile',
    shortAnswer:
      'If a page looks outdated or fails to sign in, refresh the browser tab so the latest BellBird service worker activates, verify your account credentials or password reset code, and check browser notification permissions.',
    readMinutes: 3,
    updatedAt: '2026-12-15',
    reviewer: 'BellBird Support Team',
    steps: [
      {
        title: '1. Fixing sign-in or password issues',
        body: 'Double-check whether you registered with email/password or Google Sign-In. If you forgot your password, click Forgot password on the Sign in page to request a 6-digit recovery code.',
      },
      {
        title: '2. Refreshing after an app update',
        body: 'BellBird uses a network-first service worker so pages always pull fresh releases. If an older browser tab stays stale, reload once or clear site storage for bellbird.ai.studio.',
      },
      {
        title: '3. Checking camera and media uploads',
        body: 'If avatar camera capture is blocked, click the browser address bar site-settings icon and allow Camera access, or select an image directly from your device gallery.',
      },
    ],
    relatedPaths: ['/download', '/help/getting-started', '/about'],
  },
];

export interface CuratedTopic {
  slug: string;
  tag: string;
  name: string;
  focusKeyword: string;
  title: string;
  description: string;
  summary: string;
  relatedSlugs: string[];
}

export const CURATED_TOPICS: CuratedTopic[] = [
  {
    slug: 'technology',
    tag: 'technology',
    name: 'Technology',
    focusKeyword: 'BellBird technology community',
    title: 'Technology Discussions on BellBird (#technology)',
    description:
      'Read public technology posts, engineering updates, and product discussions from builders and creators in the BellBird #technology community.',
    summary:
      'Conversations on software architecture, open web standards, developer tooling, mobile platforms, and real-world product engineering shared by BellBird members.',
    relatedSlugs: ['webdev', 'designsystems', 'privacy'],
  },
  {
    slug: 'webdev',
    tag: 'webdev',
    name: 'Web Development',
    focusKeyword: 'BellBird web development',
    title: 'Web Development Community on BellBird (#webdev)',
    description:
      'Explore public web development posts covering React, TypeScript, PostgreSQL, performance optimization, and accessible front-end craft on BellBird.',
    summary:
      'Practical tips, architecture notes, and release threads from full-stack developers building fast, resilient web applications.',
    relatedSlugs: ['technology', 'designsystems', 'creators'],
  },
  {
    slug: 'designsystems',
    tag: 'designsystems',
    name: 'Design Systems & Accessibility',
    focusKeyword: 'BellBird design systems',
    title: 'Design Systems & Accessibility on BellBird (#designsystems)',
    description:
      'Follow product designers and accessibility advocates sharing inclusive UI patterns, WCAG guidance, and typography craft on BellBird.',
    summary:
      'Design systems, visual hierarchy, color contrast, keyboard accessibility, and cross-platform component craft.',
    relatedSlugs: ['webdev', 'minimalism', 'technology'],
  },
  {
    slug: 'photography',
    tag: 'photography',
    name: 'Photography',
    focusKeyword: 'BellBird photography community',
    title: 'Photography & Visual Stories on BellBird (#photography)',
    description:
      'Browse public photography posts, urban light studies, and accessible alt-text storytelling shared by photographers on BellBird.',
    summary:
      'Street photography, architectural geometry, natural light studies, and creative camera notes from visual storytellers.',
    relatedSlugs: ['minimalism', 'creators', 'designsystems'],
  },
  {
    slug: 'minimalism',
    tag: 'minimalism',
    name: 'Minimalism',
    focusKeyword: 'BellBird minimalism community',
    title: 'Minimalism & Calm Design on BellBird (#minimalism)',
    description:
      'Discover thoughtful discussions on minimalist photography, calm digital tools, and intentional living on BellBird.',
    summary:
      'Clean visual framing, calm software design, and focused daily workflows without noise.',
    relatedSlugs: ['photography', 'designsystems', 'community'],
  },
  {
    slug: 'privacy',
    tag: 'privacy',
    name: 'Digital Privacy & Safety',
    focusKeyword: 'BellBird digital privacy',
    title: 'Digital Privacy & Online Safety on BellBird (#privacy)',
    description:
      'Join conversations about online privacy, data portability, account security, and user-controlled social networking on BellBird.',
    summary:
      'Discussions on data ownership, transparent moderation, privacy-respecting analytics, and safer online spaces.',
    relatedSlugs: ['technology', 'community', 'webdev'],
  },
  {
    slug: 'community',
    tag: 'community',
    name: 'Community Building',
    focusKeyword: 'BellBird community building',
    title: 'Community Building Discussions on BellBird (#community)',
    description:
      'Connect with organizers, moderators, and creators sharing healthy community practices and public dialogue on BellBird.',
    summary:
      'Ideas and real lessons on fostering constructive public conversations, healthy moderation, and welcoming online groups.',
    relatedSlugs: ['creators', 'privacy', 'minimalism'],
  },
  {
    slug: 'creators',
    tag: 'creators',
    name: 'Creators & Independent Builders',
    focusKeyword: 'BellBird creators community',
    title: 'Creators & Independent Builders on BellBird (#creators)',
    description:
      'Follow writers, engineers, artists, and independent makers sharing work in progress and launches on BellBird.',
    summary:
      'Behind-the-scenes updates, product launches, audience insights, and creative milestones from independent builders.',
    relatedSlugs: ['community', 'webdev', 'photography'],
  },
];

export const PLAY_STORE_ASO = {
  appName: 'BellBird – Social Media',
  shortDescription: 'Connect, share posts, follow people and discover conversations on BellBird.',
  packageName: 'studio.ai.bellbird.social',
  versionName: '1.0.4',
  versionCode: 5,
  minSdk: 24,
  targetSdk: 35,
  downloadPath: '/api/play-bundle/BellBird-release.aab',
};

export type SeoIndexStatus =
  | 'Index, Follow'
  | 'Noindex, Nofollow'
  | 'Conditional (Quality & Privacy Gated)';

export type SeoSectionGroup =
  | 'Core Brand'
  | 'Features'
  | 'Legal & Policies'
  | 'Help Center'
  | 'Topic Hubs'
  | 'Dynamic Public Templates'
  | 'App & Member Utility';

export interface SeoPageRecord {
  /** Normalized route path, e.g. '/', '/features/discovery', '/@:handle' */
  path: string;
  /** 1. Page URL (full canonical URL) */
  pageUrl: string;
  /** 2. URL slug (clean path slug, '/' for root) */
  urlSlug: string;
  /** 3. Parent page (site hierarchy) */
  parentPage: string;
  parentPath: string | null;
  /** 4. Focus keyword */
  focusKeyword: string;
  /** 5. Title tag */
  titleTag: string;
  /** 6. Meta description */
  metaDescription: string;
  /** 7. Indexable */
  indexable: boolean;
  /** 8. Index status */
  indexStatus: SeoIndexStatus;
  sectionGroup: SeoSectionGroup;
  isDynamicTemplate?: boolean;
  isCustomized?: boolean;
  updatedAt?: string;
}

export function buildAllPageSeoRecords(origin: string = OFFICIAL_DOMAIN): SeoPageRecord[] {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const records: SeoPageRecord[] = [];

  // 1. Root Homepage
  records.push({
    path: '/',
    pageUrl: `${cleanOrigin}/`,
    urlSlug: '/',
    parentPage: 'None (Root)',
    parentPath: null,
    focusKeyword: HOME_SEO.focusKeyword,
    titleTag: HOME_SEO.title,
    metaDescription: HOME_SEO.description,
    indexable: true,
    indexStatus: 'Index, Follow',
    sectionGroup: 'Core Brand',
  });

  // 2. Core Static Marketing & Product Pages
  for (const page of STATIC_SEO_PAGES) {
    records.push({
      path: page.path,
      pageUrl: `${cleanOrigin}${page.path}`,
      urlSlug: page.slug,
      parentPage: page.parentPage,
      parentPath: page.parentPath,
      focusKeyword: page.focusKeyword,
      titleTag: page.title,
      metaDescription: page.description,
      indexable: true,
      indexStatus: 'Index, Follow',
      sectionGroup: page.path.startsWith('/features') ? 'Features' : 'Core Brand',
    });
  }

  // 3. Legal & Global Country Regulation Pages
  records.push(
    {
      path: '/policies',
      pageUrl: `${cleanOrigin}/policies`,
      urlSlug: 'policies',
      parentPage: 'Home (/)',
      parentPath: '/',
      focusKeyword: 'BellBird community guidelines',
      titleTag: 'BellBird Community Guidelines, Privacy & Legal Policies',
      metaDescription:
        'Review BellBird community guidelines, privacy protections, content moderation standards, appeals, and global legal policies.',
      indexable: true,
      indexStatus: 'Index, Follow',
      sectionGroup: 'Legal & Policies',
    },
    {
      path: '/terms',
      pageUrl: `${cleanOrigin}/terms`,
      urlSlug: 'terms',
      parentPage: 'Policies (/policies)',
      parentPath: '/policies',
      focusKeyword: 'BellBird terms and conditions',
      titleTag: 'BellBird Terms & Conditions | Global Country Regulations',
      metaDescription:
        'Read BellBird terms and conditions aligned with country government regulations worldwide, including EU DSA, UK Online Safety Act, India IT Rules, and US laws.',
      indexable: true,
      indexStatus: 'Index, Follow',
      sectionGroup: 'Legal & Policies',
    },
    {
      path: '/privacy-policy',
      pageUrl: `${cleanOrigin}/privacy-policy`,
      urlSlug: 'privacy-policy',
      parentPage: 'Policies (/policies)',
      parentPath: '/policies',
      focusKeyword: 'BellBird privacy policy',
      titleTag: 'BellBird Privacy Policy | Global Data Protection Laws',
      metaDescription:
        'Read BellBird privacy policy aligned with global government privacy laws including GDPR, India DPDP Act 2023, CCPA/CPRA, LGPD, APPI, PIPA, PDPA, and POPIA.',
      indexable: true,
      indexStatus: 'Index, Follow',
      sectionGroup: 'Legal & Policies',
    }
  );

  // 4. Help Center Hub & Articles
  records.push({
    path: '/help',
    pageUrl: `${cleanOrigin}/help`,
    urlSlug: 'help',
    parentPage: 'Home (/)',
    parentPath: '/',
    focusKeyword: 'BellBird help center',
    titleTag: 'BellBird Help Center | Guides, Privacy & Troubleshooting',
    metaDescription:
      'Browse the BellBird help center for step-by-step guides on creating an account, publishing posts, managing privacy, safety controls, and troubleshooting.',
    indexable: true,
    indexStatus: 'Index, Follow',
    sectionGroup: 'Help Center',
  });

  for (const article of HELP_ARTICLES) {
    records.push({
      path: article.path,
      pageUrl: `${cleanOrigin}${article.path}`,
      urlSlug: `help/${article.slug}`,
      parentPage: 'Help Center (/help)',
      parentPath: '/help',
      focusKeyword: article.focusKeyword,
      titleTag: article.title,
      metaDescription: article.description,
      indexable: true,
      indexStatus: 'Index, Follow',
      sectionGroup: 'Help Center',
    });
  }

  // 5. Curated Topic Hubs
  for (const topic of CURATED_TOPICS) {
    records.push({
      path: `/topics/${topic.slug}`,
      pageUrl: `${cleanOrigin}/topics/${topic.slug}`,
      urlSlug: `topics/${topic.slug}`,
      parentPage: 'Discovery (/features/discovery)',
      parentPath: '/features/discovery',
      focusKeyword: topic.focusKeyword,
      titleTag: topic.title,
      metaDescription: topic.description,
      indexable: true,
      indexStatus: 'Index, Follow',
      sectionGroup: 'Topic Hubs',
    });
  }

  // 6. Dynamic Public Templates (Server-enforced Quality & Privacy Gated)
  records.push(
    {
      path: '/@:handle',
      pageUrl: `${cleanOrigin}/@:handle`,
      urlSlug: '@:handle',
      parentPage: 'Profiles & Following (/features/profiles-and-following)',
      parentPath: '/features/profiles-and-following',
      focusKeyword: 'BellBird user profile',
      titleTag: '{Name} (@{handle}) – BellBird',
      metaDescription:
        'Follow {Name} (@{handle}) on BellBird for public posts, replies, and community conversations. Private accounts are automatically noindexed.',
      indexable: true,
      indexStatus: 'Conditional (Quality & Privacy Gated)',
      sectionGroup: 'Dynamic Public Templates',
      isDynamicTemplate: true,
    },
    {
      path: '/post/:id',
      pageUrl: `${cleanOrigin}/post/:id`,
      urlSlug: 'post/:id',
      parentPage: 'Posts & Conversations (/features/posts-and-conversations)',
      parentPath: '/features/posts-and-conversations',
      focusKeyword: 'BellBird public post',
      titleTag: '{Author} on BellBird: "{Snippet}"',
      metaDescription:
        '{Author} (@{handle}) on BellBird: {Post excerpt}. Selective indexing applies only to public, non-thin posts from public accounts.',
      indexable: true,
      indexStatus: 'Conditional (Quality & Privacy Gated)',
      sectionGroup: 'Dynamic Public Templates',
      isDynamicTemplate: true,
    }
  );

  // 7. Operational & Private Member Routes (Strictly Noindex, Nofollow)
  const privateRoutes: Array<{
    path: string;
    urlSlug: string;
    parentPage: string;
    parentPath: string;
    focusKeyword: string;
    titleTag: string;
    metaDescription: string;
  }> = [
    {
      path: '/auth',
      urlSlug: 'auth',
      parentPage: 'Home (/)',
      parentPath: '/',
      focusKeyword: 'BellBird sign in',
      titleTag: 'Sign In or Create Account – BellBird',
      metaDescription:
        'Sign in to BellBird or create a free account to publish posts, follow creators, and join real-time conversations.',
    },
    {
      path: '/search',
      urlSlug: 'search',
      parentPage: 'Home (/)',
      parentPath: '/',
      focusKeyword: 'BellBird search',
      titleTag: 'Explore & Search – BellBird',
      metaDescription:
        'Search trending hashtags, creators, and public conversations inside the BellBird app.',
    },
    {
      path: '/bookmarks',
      urlSlug: 'bookmarks',
      parentPage: 'Home (/)',
      parentPath: '/',
      focusKeyword: 'BellBird bookmarks',
      titleTag: 'Saved Bookmarks – BellBird',
      metaDescription:
        'Access your privately saved posts and bookmarked conversation threads on BellBird.',
    },
    {
      path: '/lists',
      urlSlug: 'lists',
      parentPage: 'Home (/)',
      parentPath: '/',
      focusKeyword: 'BellBird lists',
      titleTag: 'Curated Lists – BellBird',
      metaDescription:
        'Organize creators and topics into custom chronological timelines on BellBird.',
    },
    {
      path: '/analytics',
      urlSlug: 'analytics',
      parentPage: 'Home (/)',
      parentPath: '/',
      focusKeyword: 'BellBird creator analytics',
      titleTag: 'Creator Analytics – BellBird',
      metaDescription:
        'Track post impressions, engagement rates, and audience growth on your BellBird account.',
    },
    {
      path: '/profile',
      urlSlug: 'profile',
      parentPage: 'Home (/)',
      parentPath: '/',
      focusKeyword: 'BellBird account profile',
      titleTag: 'Your Profile – BellBird',
      metaDescription:
        'Manage your BellBird profile, bio, avatar, posts, and follower settings.',
    },
    {
      path: '/notifications',
      urlSlug: 'notifications',
      parentPage: 'Home (/)',
      parentPath: '/',
      focusKeyword: 'BellBird notifications',
      titleTag: 'Notifications – BellBird',
      metaDescription:
        'View real-time likes, replies, mentions, reposts, and follow requests on BellBird.',
    },
    {
      path: '/messages',
      urlSlug: 'messages',
      parentPage: 'Home (/)',
      parentPath: '/',
      focusKeyword: 'BellBird direct messages',
      titleTag: 'Direct Messages – BellBird',
      metaDescription:
        'Private one-to-one and community direct messaging inside BellBird.',
    },
    {
      path: '/settings',
      urlSlug: 'settings',
      parentPage: 'Home (/)',
      parentPath: '/',
      focusKeyword: 'BellBird privacy and settings',
      titleTag: 'Privacy & Settings – BellBird',
      metaDescription:
        'Manage BellBird privacy, muted words, notifications, accessibility, sessions, data rights, and SEO settings.',
    },
    {
      path: '/settings/seo',
      urlSlug: 'settings/seo',
      parentPage: 'Privacy & Settings (/settings)',
      parentPath: '/settings',
      focusKeyword: 'BellBird SEO settings',
      titleTag: 'SEO Settings & Page Registry – BellBird',
      metaDescription:
        'Inspect and manage Page URL, URL slug, parent page hierarchy, focus keywords, title tags, meta descriptions, and index status across BellBird.',
    },
    {
      path: '/settings/terms',
      urlSlug: 'settings/terms',
      parentPage: 'Privacy & Settings (/settings)',
      parentPath: '/settings',
      focusKeyword: 'BellBird settings terms',
      titleTag: 'Terms & Conditions (All Countries) – BellBird Settings',
      metaDescription:
        'Review BellBird Terms & Conditions aligned with country government regulations inside Privacy & Settings.',
    },
    {
      path: '/settings/privacy-policy',
      urlSlug: 'settings/privacy-policy',
      parentPage: 'Privacy & Settings (/settings)',
      parentPath: '/settings',
      focusKeyword: 'BellBird settings privacy policy',
      titleTag: 'Privacy Policy (All Countries) – BellBird Settings',
      metaDescription:
        'Review BellBird Privacy Policy aligned with country government data protection laws inside Privacy & Settings.',
    },
    {
      path: '/admin',
      urlSlug: 'admin',
      parentPage: 'Home (/)',
      parentPath: '/',
      focusKeyword: 'BellBird moderation console',
      titleTag: 'Moderation Console – BellBird',
      metaDescription:
        'BellBird moderation queue, verification approvals, and audit logs.',
    },
  ];

  for (const r of privateRoutes) {
    records.push({
      path: r.path,
      pageUrl: `${cleanOrigin}${r.path}`,
      urlSlug: r.urlSlug,
      parentPage: r.parentPage,
      parentPath: r.parentPath,
      focusKeyword: r.focusKeyword,
      titleTag: r.titleTag,
      metaDescription: r.metaDescription,
      indexable: false,
      indexStatus: 'Noindex, Nofollow',
      sectionGroup: 'App & Member Utility',
    });
  }

  return records;
}

export const DEFAULT_PAGE_SEO_RECORDS: SeoPageRecord[] = buildAllPageSeoRecords(OFFICIAL_DOMAIN);

export function findPageSeoRecord(
  pathname: string,
  records: SeoPageRecord[] = DEFAULT_PAGE_SEO_RECORDS
): SeoPageRecord | undefined {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  return records.find((r) => r.path === normalized);
}

export function findStaticSeoPage(pathname: string): SeoStaticPage | undefined {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  return STATIC_SEO_PAGES.find((p) => p.path === normalized);
}

export function findHelpArticle(slug: string): HelpArticle | undefined {
  return HELP_ARTICLES.find((a) => a.slug === slug);
}

export function findCuratedTopic(slug: string): CuratedTopic | undefined {
  const clean = slug.trim().toLowerCase().replace(/^#/, '');
  return CURATED_TOPICS.find((t) => t.slug === clean || t.tag === clean);
}
