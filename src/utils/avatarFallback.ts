export function buildInitialsSvg(name = 'BellBird'): string {
  const initials = (name || 'B')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() || 'B')
    .join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160"><rect width="160" height="160" fill="#1769FF"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#ffffff" font-family="system-ui,sans-serif" font-size="56" font-weight="700">${initials}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

/**
 * Guarantees a non-empty image `src` (never `""`) so React never warns
 * or triggers an unintended self-request in the browser.
 */
export function safeAvatarSrc(url?: string | null, name?: string): string {
  if (typeof url === 'string' && url.trim().length > 0) {
    return url.trim();
  }
  return buildInitialsSvg(name);
}
