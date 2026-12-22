import {
  BUILDER_TRIMESTERS,
  DEFAULT_BUILDER_TRIMESTER,
  FALL_2026_BUILDER_NOTICE,
  PREVIOUS_TRIMESTER_LABEL,
  parseBuilderTrimesterParam,
} from '../../config/trimesters';
import {
  FALL_2026_RESOURCE_ITEMS,
  PRE_ADVISING_NAV_ITEM,
  PRIMARY_NAV_ITEMS,
} from '../../config/nav';

describe('Spring 2027 Trimester Transition Configuration', () => {
  it('defaults Routine Builder to Spring 2027 with routine generation disabled until published', () => {
    expect(DEFAULT_BUILDER_TRIMESTER).toBe('spring-2027');
    const spring = BUILDER_TRIMESTERS.find((t) => t.id === 'spring-2027');
    const fall = BUILDER_TRIMESTERS.find((t) => t.id === 'fall-2026');

    expect(spring).toBeDefined();
    expect(spring?.routineAvailable).toBe(false);
    expect(spring?.preAdvisingHref).toBe('/pre-advising');

    expect(fall).toBeDefined();
    expect(fall?.routineAvailable).toBe(true);
    expect(PREVIOUS_TRIMESTER_LABEL).toBe('Fall 2026 — Previous trimester');
    expect(FALL_2026_BUILDER_NOTICE).toBe(
      'Fall 2026 — Previous trimester data. Spring 2027 routine coming soon.'
    );
  });

  it('parses valid trimester query parameters and rejects unknown values', () => {
    expect(parseBuilderTrimesterParam('spring-2027')).toBe('spring-2027');
    expect(parseBuilderTrimesterParam('fall-2026')).toBe('fall-2026');
    expect(parseBuilderTrimesterParam('summer-2027')).toBeNull();
    expect(parseBuilderTrimesterParam(null)).toBeNull();
  });

  it('groups Fall 2026 directories and exams under nav resources while highlighting Spring 2027 Pre-Advising', () => {
    expect(PRIMARY_NAV_ITEMS.map((i) => i.label)).toEqual(['Home', 'Builder']);
    expect(FALL_2026_RESOURCE_ITEMS.map((i) => i.label)).toEqual([
      'Course Directory',
      'Faculty Directory',
      'Exams',
    ]);
    expect(PRE_ADVISING_NAV_ITEM.label).toBe('Pre-Advising');
    expect(PRE_ADVISING_NAV_ITEM.badge).toBe('Spring 2027');
  });
});
