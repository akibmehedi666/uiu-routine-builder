/**
 * Pure Google Analytics 4 (GA4) helpers:
 * - Measurement ID validation
 * - Production-only gating
 * - Strict URL / query-parameter sanitization (never sends student IDs, saved routines, or personal data)
 * - Client-side route deduplication
 * - Safe opt-in consent storage
 */

export type AnalyticsConsentState = 'unset' | 'granted' | 'denied';

export const GA_CONSENT_STORAGE_KEY = 'uiu-rb:analytics-consent:v1';
export const GA_OPEN_PREFERENCES_EVENT = 'analytics:open-consent';

const GA4_ID_PATTERN = /^G-[A-Z0-9]{6,20}$/i;

/** Validate a Google Analytics 4 Measurement ID (e.g. G-CFGHH6W511). */
export function isValidGaMeasurementId(id: string | null | undefined): id is string {
  if (!id || typeof id !== 'string') return false;
  return GA4_ID_PATTERN.test(id.trim());
}

/** Normalize a valid Measurement ID to trimmed uppercase. */
export function normalizeGaMeasurementId(id: string | null | undefined): string | null {
  if (!isValidGaMeasurementId(id)) return null;
  return id.trim().toUpperCase();
}

/** Enable GA4 tracking strictly in production with a valid Measurement ID. */
export function isGaProductionEnabled(
  gaId: string | null | undefined,
  nodeEnv: string | undefined = process.env.NODE_ENV
): boolean {
  return nodeEnv === 'production' && isValidGaMeasurementId(gaId);
}

/**
 * Sanitize a pathname for GA4 reporting:
 * Strips query parameters (?courses=, ?shared=, ?q=, etc.) and URL fragments (#...),
 * ensuring saved routines, course selections, search terms, or personal params never leave the browser.
 */
export function sanitizeGaPagePath(pathname: string | null | undefined): string {
  if (!pathname || typeof pathname !== 'string') return '/';
  const withoutQueryOrHash = pathname.split(/[?#]/)[0]?.trim() || '';
  if (!withoutQueryOrHash) return '/';
  const withLeadingSlash = withoutQueryOrHash.startsWith('/')
    ? withoutQueryOrHash
    : `/${withoutQueryOrHash}`;
  const collapsed = withLeadingSlash.replace(/\/{2,}/g, '/');
  if (collapsed.length > 1 && collapsed.endsWith('/')) {
    return collapsed.slice(0, -1);
  }
  return collapsed;
}

/** Build a sanitized full URL (origin + sanitized pathname, zero query/hash). */
export function buildSanitizedPageLocation(
  origin: string,
  pathname: string | null | undefined
): string {
  const cleanOrigin = (origin || '').replace(/\/+$/, '');
  return `${cleanOrigin}${sanitizeGaPagePath(pathname)}`;
}

/**
 * Deduplicate client-side route navigation page views.
 * Ignores consecutive updates that keep the same sanitized pathname (e.g. query string edits).
 */
export function shouldTrackRouteChange(
  lastTrackedPath: string | null,
  nextPathname: string | null | undefined
): { shouldTrack: boolean; sanitizedPath: string } {
  const sanitizedPath = sanitizeGaPagePath(nextPathname);
  if (lastTrackedPath === sanitizedPath) {
    return { shouldTrack: false, sanitizedPath };
  }
  return { shouldTrack: true, sanitizedPath };
}

export function parseConsentState(raw: string | null | undefined): AnalyticsConsentState {
  if (raw === 'granted') return 'granted';
  if (raw === 'denied') return 'denied';
  return 'unset';
}

export function loadAnalyticsConsent(): AnalyticsConsentState {
  if (typeof window === 'undefined') return 'unset';
  try {
    return parseConsentState(window.localStorage.getItem(GA_CONSENT_STORAGE_KEY));
  } catch {
    return 'unset';
  }
}

export function saveAnalyticsConsent(state: Exclude<AnalyticsConsentState, 'unset'>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(GA_CONSENT_STORAGE_KEY, state);
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}
