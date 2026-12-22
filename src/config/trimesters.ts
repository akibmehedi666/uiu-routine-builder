/**
 * Modular Trimester Registry for the UIU Routine Builder transition.
 * Add or update trimesters here when new official class routines become available.
 */

export type BuilderTrimesterId = 'spring-2027' | 'fall-2026';

export interface BuilderTrimesterConfig {
  id: BuilderTrimesterId;
  label: string;
  status: 'upcoming' | 'previous' | 'active';
  statusBadge: string;
  routineAvailable: boolean;
  preAdvisingHref?: string;
}

export const BUILDER_TRIMESTERS: BuilderTrimesterConfig[] = [
  {
    id: 'spring-2027',
    label: 'Spring 2027',
    status: 'upcoming',
    statusBadge: 'Coming soon',
    routineAvailable: false,
    preAdvisingHref: '/pre-advising',
  },
  {
    id: 'fall-2026',
    label: 'Fall 2026',
    status: 'previous',
    statusBadge: 'Previous trimester',
    routineAvailable: true,
  },
];

export const DEFAULT_BUILDER_TRIMESTER: BuilderTrimesterId = 'spring-2027';

export const PREVIOUS_TRIMESTER_LABEL = 'Fall 2026 — Previous trimester';
export const FALL_2026_BUILDER_NOTICE =
  'Fall 2026 — Previous trimester data. Spring 2027 routine coming soon.';

export function parseBuilderTrimesterParam(
  raw: string | null | undefined
): BuilderTrimesterId | null {
  if (raw === 'spring-2027' || raw === 'fall-2026') return raw;
  return null;
}
