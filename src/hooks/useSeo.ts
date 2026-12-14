import { useEffect } from 'react';

export interface SeoConfig {
  title: string;
  description: string;
  /** Canonical path starting with / (defaults to current pathname) */
  canonicalPath?: string;
  /** OpenGraph type (website, article, profile) */
  ogType?: 'website' | 'article' | 'profile';
  /** Absolute or root-relative preview image URL */
  image?: string | null;
  imageAlt?: string;
  /** Prevent indexing on private, auth, or admin views to preserve crawl budget */
  noIndex?: boolean;
  /** Optional route-specific Schema.org JSON-LD payload */
  jsonLd?: Record<string, unknown> | Array<Record<string, unknown>> | null;
  /** Disable updates when another page-level hook manages the current route */
  enabled?: boolean;
}

const DEFAULT_OG_IMAGE = '/og-card.jpg';
const SITE_NAME = 'BellBird';
const JSONLD_SCRIPT_ID = 'bellbird-route-jsonld';

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertLink(rel: string, href: string) {
  let el = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

function resolveAbsoluteUrl(raw: string, origin: string): string {
  if (/^https?:\/\//i.test(raw)) return raw;
  const normalized = raw.startsWith('/') ? raw : `/${raw}`;
  return `${origin}${normalized}`;
}

export function useSeo(config: SeoConfig) {
  const {
    title,
    description,
    canonicalPath,
    ogType = 'website',
    image,
    imageAlt,
    noIndex = false,
    jsonLd,
    enabled = true,
  } = config;

  const jsonLdSerialized = jsonLd ? JSON.stringify(jsonLd) : '';

  useEffect(() => {
    if (!enabled || typeof document === 'undefined' || typeof window === 'undefined') return;

    const origin = window.location.origin;
    const path = canonicalPath ?? window.location.pathname;
    const canonicalUrl = `${origin}${path.startsWith('/') ? path : `/${path}`}`;
    const safeImage =
      image && !image.startsWith('data:')
        ? resolveAbsoluteUrl(image, origin)
        : resolveAbsoluteUrl(DEFAULT_OG_IMAGE, origin);
    const resolvedImageAlt = imageAlt || `${SITE_NAME} — ${title}`;

    document.title = title;

    upsertMeta('name', 'description', description);
    upsertMeta(
      'name',
      'robots',
      noIndex
        ? 'noindex, nofollow'
        : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
    );

    upsertLink('canonical', canonicalUrl);

    // OpenGraph
    upsertMeta('property', 'og:site_name', SITE_NAME);
    upsertMeta('property', 'og:type', ogType);
    upsertMeta('property', 'og:title', title);
    upsertMeta('property', 'og:description', description);
    upsertMeta('property', 'og:url', canonicalUrl);
    upsertMeta('property', 'og:image', safeImage);
    upsertMeta('property', 'og:image:alt', resolvedImageAlt);

    // Twitter / X Cards
    upsertMeta('name', 'twitter:card', 'summary_large_image');
    upsertMeta('name', 'twitter:title', title);
    upsertMeta('name', 'twitter:description', description);
    upsertMeta('name', 'twitter:image', safeImage);
    upsertMeta('name', 'twitter:image:alt', resolvedImageAlt);

    // Dynamic Route-Level JSON-LD
    const existingScript = document.getElementById(JSONLD_SCRIPT_ID);
    if (jsonLdSerialized) {
      let scriptEl = existingScript as HTMLScriptElement | null;
      if (!scriptEl) {
        scriptEl = document.createElement('script');
        scriptEl.id = JSONLD_SCRIPT_ID;
        scriptEl.type = 'application/ld+json';
        document.head.appendChild(scriptEl);
      }
      scriptEl.textContent = jsonLdSerialized;
    } else if (existingScript) {
      existingScript.remove();
    }

    return () => {
      if (!enabled) return;
      const el = document.getElementById(JSONLD_SCRIPT_ID);
      if (el) el.remove();
    };
  }, [enabled, title, description, canonicalPath, ogType, image, imageAlt, noIndex, jsonLdSerialized]);
}
