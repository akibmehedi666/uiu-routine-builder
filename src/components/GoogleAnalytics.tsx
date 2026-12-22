'use client';

import React, { useEffect, useRef, useState } from 'react';
import Script from 'next/script';
import { usePathname } from 'next/navigation';
import {
  AnalyticsConsentState,
  GA_OPEN_PREFERENCES_EVENT,
  buildSanitizedPageLocation,
  isGaProductionEnabled,
  loadAnalyticsConsent,
  normalizeGaMeasurementId,
  saveAnalyticsConsent,
  shouldTrackRouteChange,
} from '../lib/analytics';
import { ShieldCheck, X } from 'lucide-react';

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

interface GoogleAnalyticsProps {
  gaId?: string;
}

export function GoogleAnalytics({ gaId }: GoogleAnalyticsProps) {
  const pathname = usePathname();
  const measurementId = normalizeGaMeasurementId(gaId ?? process.env.NEXT_PUBLIC_GA_ID);
  const enabledInEnv = isGaProductionEnabled(measurementId, process.env.NODE_ENV);

  const [consent, setConsent] = useState<AnalyticsConsentState>('unset');
  const [hydrated, setHydrated] = useState(false);
  const [scriptLoaded, setScriptLoaded] = useState(false);
  const [preferencesOpen, setPreferencesOpen] = useState(false);

  const lastTrackedPathRef = useRef<string | null>(null);

  useEffect(() => {
    setConsent(loadAnalyticsConsent());
    setHydrated(true);

    const handleOpenPreferences = () => {
      setPreferencesOpen(true);
    };

    window.addEventListener(GA_OPEN_PREFERENCES_EVENT, handleOpenPreferences);
    return () => {
      window.removeEventListener(GA_OPEN_PREFERENCES_EVENT, handleOpenPreferences);
    };
  }, []);

  // Configure gtag once script loads and consent is granted
  const initGtag = () => {
    if (!measurementId || typeof window === 'undefined') return;
    window.dataLayer = window.dataLayer || [];
    if (typeof window.gtag !== 'function') {
      window.gtag = function gtag(...args: unknown[]) {
        window.dataLayer?.push(args);
      };
    }

    window.gtag('js', new Date());
    window.gtag('consent', 'default', {
      analytics_storage: 'granted',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
    });
    window.gtag('config', measurementId, {
      send_page_view: false,
      anonymize_ip: true,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
    });
    setScriptLoaded(true);
  };

  // Track initial + client-side route navigation without duplicate page views
  useEffect(() => {
    if (!enabledInEnv || !measurementId || consent !== 'granted' || !scriptLoaded) {
      return;
    }
    if (typeof window === 'undefined' || typeof window.gtag !== 'function') {
      return;
    }

    const { shouldTrack, sanitizedPath } = shouldTrackRouteChange(
      lastTrackedPathRef.current,
      pathname
    );
    if (!shouldTrack) return;

    lastTrackedPathRef.current = sanitizedPath;

    window.gtag('event', 'page_view', {
      page_path: sanitizedPath,
      page_location: buildSanitizedPageLocation(window.location.origin, sanitizedPath),
      page_title: typeof document !== 'undefined' ? document.title : undefined,
    });
  }, [enabledInEnv, measurementId, consent, scriptLoaded, pathname]);

  const handleAccept = () => {
    saveAnalyticsConsent('granted');
    setConsent('granted');
    setPreferencesOpen(false);
    if (typeof window !== 'undefined' && typeof window.gtag === 'function') {
      window.gtag('consent', 'update', {
        analytics_storage: 'granted',
      });
    }
  };

  const handleDecline = () => {
    saveAnalyticsConsent('denied');
    setConsent('denied');
    setPreferencesOpen(false);
    lastTrackedPathRef.current = null;
    if (typeof window !== 'undefined' && typeof window.gtag === 'function') {
      window.gtag('consent', 'update', {
        analytics_storage: 'denied',
      });
    }
  };

  if (!enabledInEnv || !measurementId) {
    return null;
  }

  const showBanner = hydrated && (consent === 'unset' || preferencesOpen);

  return (
    <>
      {hydrated && consent === 'granted' && (
        <Script
          id="ga4-gtag-loader"
          src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`}
          strategy="afterInteractive"
          onLoad={initGtag}
        />
      )}

      {showBanner && (
        <aside
          role="dialog"
          aria-label="Analytics privacy notice"
          className="fixed bottom-[calc(56px+env(safe-area-inset-bottom,0px)+12px)] md:bottom-4 left-4 right-4 md:left-auto md:right-4 md:max-w-md z-40 rounded-card bg-surface border border-app-border shadow-warm p-3.5 sm:p-4 text-xs text-text-secondary space-y-2.5"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-1.5 font-semibold text-text-primary">
              <ShieldCheck className="w-4 h-4 text-orange-500 shrink-0" />
              <span>Analytics Privacy Notice</span>
            </div>
            {preferencesOpen && (
              <button
                type="button"
                onClick={() => setPreferencesOpen(false)}
                aria-label="Close analytics privacy notice"
                className="min-w-[44px] min-h-[44px] sm:min-w-[32px] sm:min-h-[32px] flex items-center justify-center text-text-muted hover:text-text-primary rounded-btn"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <p className="leading-relaxed">
            Allow privacy-preserving Google Analytics to count aggregate page visits?
            Student IDs, saved routines, course selections, and URL parameters are never collected.
          </p>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={handleDecline}
              className="min-h-[44px] sm:min-h-[40px] px-3 py-1.5 rounded-btn bg-page hover:bg-subtle border border-app-border text-text-secondary font-semibold transition-colors"
            >
              Decline
            </button>
            <button
              type="button"
              onClick={handleAccept}
              className="min-h-[44px] sm:min-h-[40px] px-3.5 py-1.5 rounded-btn bg-orange-500 hover:bg-orange-600 text-white font-semibold transition-colors"
            >
              Accept analytics
            </button>
          </div>
        </aside>
      )}
    </>
  );
}

/** Footer control allowing users to revisit or withdraw GA4 analytics consent anytime in production. */
export function AnalyticsPrivacyButton({ gaId }: GoogleAnalyticsProps) {
  const measurementId = normalizeGaMeasurementId(gaId ?? process.env.NEXT_PUBLIC_GA_ID);
  if (!isGaProductionEnabled(measurementId, process.env.NODE_ENV)) {
    return null;
  }

  return (
    <>
      <span className="text-text-muted/60" aria-hidden="true">•</span>
      <button
        type="button"
        onClick={() => {
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent(GA_OPEN_PREFERENCES_EVENT));
          }
        }}
        className="hover:text-orange-600 transition-colors inline-flex items-center gap-1 cursor-pointer"
      >
        <ShieldCheck className="w-3 h-3 text-orange-500" />
        <span>Analytics privacy</span>
      </button>
    </>
  );
}
