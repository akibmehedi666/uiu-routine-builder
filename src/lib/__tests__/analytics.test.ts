import {
  buildSanitizedPageLocation,
  isGaProductionEnabled,
  isValidGaMeasurementId,
  normalizeGaMeasurementId,
  parseConsentState,
  sanitizeGaPagePath,
  shouldTrackRouteChange,
} from '../analytics';

describe('Google Analytics 4 Helpers & Privacy Sanitization', () => {
  it('validates and normalizes GA4 Measurement IDs', () => {
    expect(isValidGaMeasurementId('G-CFGHH6W511')).toBe(true);
    expect(isValidGaMeasurementId(' g-cfghh6w511 ')).toBe(true);
    expect(normalizeGaMeasurementId(' g-cfghh6w511 ')).toBe('G-CFGHH6W511');

    expect(isValidGaMeasurementId('')).toBe(false);
    expect(isValidGaMeasurementId(undefined)).toBe(false);
    expect(isValidGaMeasurementId('UA-123456-1')).toBe(false);
    expect(isValidGaMeasurementId('G-123')).toBe(false);
  });

  it('enables tracking strictly in production with a valid Measurement ID', () => {
    expect(isGaProductionEnabled('G-CFGHH6W511', 'production')).toBe(true);
    expect(isGaProductionEnabled('G-CFGHH6W511', 'development')).toBe(false);
    expect(isGaProductionEnabled('G-CFGHH6W511', 'test')).toBe(false);
    expect(isGaProductionEnabled(undefined, 'production')).toBe(false);
    expect(isGaProductionEnabled('', 'production')).toBe(false);
  });

  it('strips query parameters and hash fragments so saved routines, IDs, and search terms are never sent', () => {
    expect(
      sanitizeGaPagePath('/builder?courses=CSE4509,CSE3811&shared=eyJhIjoxfQ&studentId=0112230001')
    ).toBe('/builder');
    expect(sanitizeGaPagePath('/exams?q=CSE+4509&mode=mine#top')).toBe('/exams');
    expect(sanitizeGaPagePath('/faculty-directory/john-doe?f=john-doe')).toBe(
      '/faculty-directory/john-doe'
    );
    expect(sanitizeGaPagePath('/pre-advising/')).toBe('/pre-advising');
    expect(sanitizeGaPagePath('')).toBe('/');

    expect(
      buildSanitizedPageLocation(
        'https://uiu-routine-builder.vercel.app/',
        '/builder?saved=true&courses=CSE1111'
      )
    ).toBe('https://uiu-routine-builder.vercel.app/builder');
  });

  it('prevents duplicate page views for identical sanitized paths', () => {
    const first = shouldTrackRouteChange(null, '/builder');
    expect(first).toEqual({ shouldTrack: true, sanitizedPath: '/builder' });

    const sameWithQuery = shouldTrackRouteChange('/builder', '/builder?courses=CSE1111');
    expect(sameWithQuery).toEqual({ shouldTrack: false, sanitizedPath: '/builder' });

    const nextRoute = shouldTrackRouteChange('/builder', '/pre-advising');
    expect(nextRoute).toEqual({ shouldTrack: true, sanitizedPath: '/pre-advising' });
  });

  it('parses consent states cleanly with unset fallback', () => {
    expect(parseConsentState('granted')).toBe('granted');
    expect(parseConsentState('denied')).toBe('denied');
    expect(parseConsentState(null)).toBe('unset');
    expect(parseConsentState('unknown')).toBe('unset');
  });
});
