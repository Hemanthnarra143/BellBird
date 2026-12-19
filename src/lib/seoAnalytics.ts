// Privacy-Conscious SEO & Funnel Event Instrumentation
// Strictly whitelisted event names — NEVER sends post text, DMs, emails, credentials, or PII.

export type SeoAnalyticsEventName =
  | 'organic_landing_view'
  | 'signup_started'
  | 'signup_completed'
  | 'app_store_click'
  | 'activation_event';

interface TrackSeoOptions {
  source?: string;
  target?: string;
}

function getSafePath(): string {
  if (typeof window === 'undefined') return '/';
  // Strip query parameters and hash fragments to guarantee zero PII leakage
  return window.location.pathname.replace(/\/+$/, '') || '/';
}

function getReferrerDomain(): string {
  if (typeof document === 'undefined' || !document.referrer) return 'direct';
  try {
    const parsed = new URL(document.referrer);
    if (typeof window !== 'undefined' && parsed.hostname === window.location.hostname) {
      return 'internal';
    }
    return parsed.hostname.slice(0, 80);
  } catch {
    return 'unknown';
  }
}

export function trackSeoEvent(event: SeoAnalyticsEventName, options: TrackSeoOptions = {}): void {
  if (typeof window === 'undefined') return;

  const payload = {
    event,
    path: getSafePath(),
    referrerDomain: getReferrerDomain(),
    ...(options.source ? { source: options.source.slice(0, 48) } : {}),
    ...(options.target ? { target: options.target.slice(0, 48) } : {}),
  };

  try {
    const body = JSON.stringify(payload);
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([body], { type: 'application/json' });
      navigator.sendBeacon('/api/analytics/seo-event', blob);
      return;
    }
    fetch('/api/analytics/seo-event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Analytics must never interrupt UX
  }
}
