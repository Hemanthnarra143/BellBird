export interface AccessibilityPrefs {
  reducedMotion: boolean;
  highContrast: boolean;
  fontScale: 'default' | 'large';
}

const STORAGE_KEY = 'bellbird_a11y_prefs';

export function applyAccessibilityPrefs(prefs: Partial<AccessibilityPrefs>) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (typeof prefs.reducedMotion === 'boolean') {
    root.classList.toggle('reduce-motion', prefs.reducedMotion);
  }
  if (typeof prefs.highContrast === 'boolean') {
    root.classList.toggle('high-contrast', prefs.highContrast);
  }
  if (prefs.fontScale === 'large' || prefs.fontScale === 'default') {
    root.classList.toggle('font-scale-large', prefs.fontScale === 'large');
  }

  try {
    const existing = loadCachedAccessibilityPrefs();
    const merged: AccessibilityPrefs = {
      reducedMotion: prefs.reducedMotion ?? existing.reducedMotion,
      highContrast: prefs.highContrast ?? existing.highContrast,
      fontScale: prefs.fontScale ?? existing.fontScale,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
  } catch {
    // ignore storage quota errors
  }
}

export function loadCachedAccessibilityPrefs(): AccessibilityPrefs {
  const fallback: AccessibilityPrefs = {
    reducedMotion: false,
    highContrast: false,
    fontScale: 'default',
  };
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return {
      reducedMotion: Boolean(parsed.reducedMotion),
      highContrast: Boolean(parsed.highContrast),
      fontScale: parsed.fontScale === 'large' ? 'large' : 'default',
    };
  } catch {
    return fallback;
  }
}
