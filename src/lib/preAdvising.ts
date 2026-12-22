/**
 * Pure domain logic for the Spring 2027 Pre-Advising Planner.
 * Kept strictly independent from Fall 2026 solver/section datasets.
 */

export type Spring27ExamSlot = 'T1' | 'T2' | 'T3';
export type Spring27ExamType = 'mid' | 'final';
export type Spring27ExamApplicability = 'mid-and-final' | 'final-only' | 'na' | 'unknown';
export type Spring27Program = 'BSCSE' | 'BSDS';

export interface Spring27Appearance {
  group: string;
  category: string;
  major: string | null;
  trimesters: number[];
}

export interface Spring27MajorPrerequisite {
  major: string;
  courses: string[];
}

export interface Spring27Course {
  code: string;
  aliases: string[];
  title: string;
  credits: number | null;
  recommendedTrimester: number | null;
  offeredTrimesters: number[];
  categories: string[];
  majors: string[];
  prerequisiteCourses: string[];
  prerequisitesByMajor?: Spring27MajorPrerequisite[];
  minCredits: number | null;
  prerequisiteRaw: string;
  isLab: boolean;
  isFydp: boolean;
  isRecommendedGed: boolean;
  alternativeTrimester: boolean;
  programs: Spring27Program[];
  prerequisiteCoverage: 'complete' | 'unavailable';
  inOfferingPdf: boolean;
  inExamTemplate: boolean;
  offeringExamDay: number | null;
  offeringExamSlot: Spring27ExamSlot | null;
  examDay: number | null;
  examSlot: Spring27ExamSlot | null;
  examApplicability: Spring27ExamApplicability;
  isHistoricalFallback?: boolean;
  historicalSource?: string;
  examScheduleConfirmed?: boolean;
  discrepancies: string[];
  appearances: Spring27Appearance[];
}

export interface Spring27PlaceholderSlot {
  trimester: number;
  placeholderCode: string;
  title: string;
  credits: number;
  rawPrerequisite: string;
}

export interface Spring27CoursesDataset {
  term: string;
  sources: {
    bscseCourseOffering: string;
    examTemplate: string;
  };
  coverage: {
    bscse: string;
    bsds: string;
  };
  counts: {
    offeringRawRows: number;
    offeringPlaceholderRows: number;
    offeringDeduplicatedCourses: number;
    templateOnlyBscseCourses: number;
    bsdsExamOnlyCourses: number;
    totalCatalogEntries: number;
  };
  placeholderSlots: Spring27PlaceholderSlot[];
  courses: Spring27Course[];
}

export interface Spring27ExamTemplateEntry {
  day: number;
  slot: Spring27ExamSlot;
  courseCode: string;
  aliases: string[];
  programs: Spring27Program[];
  applicability: 'mid-and-final' | 'final-only';
  rawCellText: string;
  programNotes: string | null;
}

export interface Spring27ExamsDataset {
  term: string;
  source: string;
  counts: {
    totalTemplateEntries: number;
    bscseEntries: number;
    bsdsEntries: number;
    finalOnlyEntries: number;
  };
  entries: Spring27ExamTemplateEntry[];
}

export const SPRING27_STORAGE_KEY = 'uiu-rb:spring27-pre-advising:v1';
export const SPRING27_DAYS = [1, 2, 3, 4, 5, 6, 7] as const;
export const SPRING27_SLOTS: Spring27ExamSlot[] = ['T1', 'T2', 'T3'];

export const SLOT_TIMES: Record<
  'regular' | 'friday',
  Record<Spring27ExamSlot, { label: string; timeRange: string; shortRange: string }>
> = {
  regular: {
    T1: { label: 'T1', timeRange: '9:00 AM – 11:00 AM', shortRange: '9:00–11:00' },
    T2: { label: 'T2', timeRange: '11:45 AM – 1:45 PM', shortRange: '11:45–1:45' },
    T3: { label: 'T3', timeRange: '2:30 PM – 4:30 PM', shortRange: '2:30–4:30' },
  },
  friday: {
    T1: { label: 'T1', timeRange: '8:30 AM – 10:30 AM', shortRange: '8:30–10:30' },
    T2: { label: 'T2', timeRange: '11:00 AM – 1:00 PM', shortRange: '11:00–1:00' },
    T3: { label: 'T3', timeRange: '2:30 PM – 4:30 PM', shortRange: '2:30–4:30' },
  },
};

export interface ExamClashPair {
  a: Spring27Course;
  b: Spring27Course;
  day: number;
  slot: Spring27ExamSlot;
}

export interface SameDayExamPair {
  a: Spring27Course;
  b: Spring27Course;
  day: number;
  slots: [Spring27ExamSlot, Spring27ExamSlot];
}

export interface ClashDetectionResult {
  examType: Spring27ExamType;
  scheduledCourses: Spring27Course[];
  finalOnlyExcluded: Spring27Course[];
  noExamCourses: Spring27Course[];
  unknownExamCourses: Spring27Course[];
  unconfirmedExamCourses: Spring27Course[];
  actualClashes: ExamClashPair[];
  potentialClashes: ExamClashPair[];
  sameDayPairs: SameDayExamPair[];
  clashingCodes: Set<string>;
  potentialClashingCodes: Set<string>;
  sameDayCodes: Set<string>;
  /** True only when there are zero confirmed/potential clashes AND zero unknown/unconfirmed selected courses. */
  isGuaranteedClashFree: boolean;
  /** High-level banner status */
  status: 'empty' | 'clash' | 'potential-clash' | 'same-day' | 'clear';
}

export interface CourseMatchResult {
  course: Spring27Course;
  matchedBy: 'code' | 'alias' | 'title' | 'category';
  matchedAlias?: string;
}

export interface PrerequisiteRelation {
  course: Spring27Course;
  requiredCourses: Array<{
    code: string;
    course: Spring27Course | null;
    isSelfReference: boolean;
  }>;
  minCredits: number | null;
  directDependents: Spring27Course[];
  hasSelfPrerequisite: boolean;
}

export interface PreAdvisingSavedState {
  selectedCodes: string[];
  examType: Spring27ExamType;
  useFridaySchedule: boolean;
}

/** Normalize a course code for whitespace- and case-insensitive comparisons. */
export function normalizeCodeKey(input: string): string {
  return input.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

/** Natural course code comparator (letters first, then numeric part, then suffix). */
export function compareCourseCodes(a: string, b: string): number {
  const pa = a.trim().toUpperCase().match(/^([A-Z]+)\s*(\d+)(.*)$/);
  const pb = b.trim().toUpperCase().match(/^([A-Z]+)\s*(\d+)(.*)$/);
  if (!pa || !pb) return a.localeCompare(b);
  if (pa[1] !== pb[1]) return pa[1].localeCompare(pb[1]);
  const na = parseInt(pa[2], 10);
  const nb = parseInt(pb[2], 10);
  if (na !== nb) return na - nb;
  return (pa[3] || '').localeCompare(pb[3] || '');
}

/** Find a course by exact code or supported legacy alias (case/space insensitive). */
export function resolveCourseByCodeOrAlias(
  courses: Spring27Course[],
  queryCode: string
): Spring27Course | null {
  const target = normalizeCodeKey(queryCode);
  if (!target) return null;

  for (const c of courses) {
    if (normalizeCodeKey(c.code) === target) return c;
  }
  for (const c of courses) {
    if (c.aliases.some((alias) => normalizeCodeKey(alias) === target)) {
      return c;
    }
  }
  return null;
}

/** Search courses by code, legacy alias, title, category, or major. */
export function searchSpring27Courses(
  courses: Spring27Course[],
  query: string
): CourseMatchResult[] {
  const trimmed = query.trim();
  if (!trimmed) {
    return courses.map((course) => ({ course, matchedBy: 'code' }));
  }

  const normQuery = normalizeCodeKey(trimmed);
  const lowerQuery = trimmed.toLowerCase();
  const terms = lowerQuery.split(/\s+/).filter(Boolean);

  const ranked: Array<{ score: number; result: CourseMatchResult }> = [];

  for (const course of courses) {
    const normCode = normalizeCodeKey(course.code);
    if (normQuery && normCode === normQuery) {
      ranked.push({ score: 100, result: { course, matchedBy: 'code' } });
      continue;
    }

    const exactAlias = course.aliases.find((a) => normalizeCodeKey(a) === normQuery);
    if (exactAlias) {
      ranked.push({
        score: 95,
        result: { course, matchedBy: 'alias', matchedAlias: exactAlias },
      });
      continue;
    }

    if (normQuery && normCode.startsWith(normQuery)) {
      ranked.push({ score: 85, result: { course, matchedBy: 'code' } });
      continue;
    }

    const prefixAlias = course.aliases.find((a) =>
      normalizeCodeKey(a).startsWith(normQuery)
    );
    if (normQuery && prefixAlias) {
      ranked.push({
        score: 80,
        result: { course, matchedBy: 'alias', matchedAlias: prefixAlias },
      });
      continue;
    }

    if (normQuery && normCode.includes(normQuery)) {
      ranked.push({ score: 70, result: { course, matchedBy: 'code' } });
      continue;
    }

    const containsAlias = course.aliases.find((a) =>
      normalizeCodeKey(a).includes(normQuery)
    );
    if (normQuery && containsAlias) {
      ranked.push({
        score: 65,
        result: { course, matchedBy: 'alias', matchedAlias: containsAlias },
      });
      continue;
    }

    const titleLower = course.title.toLowerCase();
    if (titleLower.includes(lowerQuery)) {
      ranked.push({ score: 60, result: { course, matchedBy: 'title' } });
      continue;
    }

    const searchable = [
      course.code,
      course.title,
      ...course.aliases,
      ...course.categories,
      ...course.majors,
    ]
      .join(' ')
      .toLowerCase();

    if (terms.every((t) => searchable.includes(t))) {
      const matchedAlias = course.aliases.find((a) =>
        terms.some((t) => a.toLowerCase().includes(t))
      );
      ranked.push({
        score: matchedAlias ? 50 : 40,
        result: {
          course,
          matchedBy: matchedAlias ? 'alias' : 'category',
          matchedAlias,
        },
      });
    }
  }

  ranked.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return compareCourseCodes(a.result.course.code, b.result.course.code);
  });

  return ranked.map((r) => r.result);
}

export interface CourseFilterCriteria {
  query?: string;
  trimester?: number | 'all';
  category?: string | 'all';
  major?: string | 'all';
  program?: Spring27Program | 'all';
}

export function filterSpring27Courses(
  courses: Spring27Course[],
  criteria: CourseFilterCriteria
): CourseMatchResult[] {
  const searched = searchSpring27Courses(courses, criteria.query || '');

  return searched.filter(({ course }) => {
    if (criteria.program && criteria.program !== 'all') {
      if (!course.programs.includes(criteria.program)) return false;
    }

    if (criteria.trimester && criteria.trimester !== 'all') {
      if (!course.offeredTrimesters.includes(criteria.trimester)) return false;
    }

    if (criteria.category && criteria.category !== 'all') {
      if (!course.categories.includes(criteria.category)) return false;
    }

    if (criteria.major && criteria.major !== 'all') {
      if (!course.majors.includes(criteria.major)) return false;
    }

    return true;
  });
}

/** Determine whether a course has an active scheduled exam for Mid or Final mode. */
export function isExamApplicableForType(
  course: Spring27Course,
  examType: Spring27ExamType
): boolean {
  if (course.examDay === null || course.examSlot === null) return false;
  if (course.examApplicability === 'mid-and-final') return true;
  if (course.examApplicability === 'final-only') return examType === 'final';
  return false;
}

/**
 * Detect Spring 2027 exam clashes and same-day pairs for a set of selected courses.
 * - Excludes Final-only courses in Mid Exam mode.
 * - Excludes N/A and unknown exam courses from clash generation so they never trigger false positives.
 * - Sets isGuaranteedClashFree to false whenever unknown exam courses are present.
 */
export function detectPreAdvisingClashes(
  selectedCourses: Spring27Course[],
  examType: Spring27ExamType
): ClashDetectionResult {
  // Deduplicate by course code in case callers pass duplicates
  const uniqueMap = new Map<string, Spring27Course>();
  for (const c of selectedCourses) {
    uniqueMap.set(c.code, c);
  }
  const uniqueCourses = Array.from(uniqueMap.values());

  const scheduledCourses: Spring27Course[] = [];
  const finalOnlyExcluded: Spring27Course[] = [];
  const noExamCourses: Spring27Course[] = [];
  const unknownExamCourses: Spring27Course[] = [];
  const unconfirmedExamCourses: Spring27Course[] = [];

  for (const course of uniqueCourses) {
    if (course.examApplicability === 'na') {
      noExamCourses.push(course);
      continue;
    }

    if (course.examApplicability === 'final-only' && examType === 'mid') {
      finalOnlyExcluded.push(course);
      continue;
    }

    if (
      course.examApplicability === 'unknown' ||
      course.examDay === null ||
      course.examSlot === null
    ) {
      unknownExamCourses.push(course);
      continue;
    }

    if (course.examScheduleConfirmed === false) {
      unconfirmedExamCourses.push(course);
    }

    scheduledCourses.push(course);
  }

  const actualClashes: ExamClashPair[] = [];
  const potentialClashes: ExamClashPair[] = [];
  const sameDayPairs: SameDayExamPair[] = [];
  const clashingCodes = new Set<string>();
  const potentialClashingCodes = new Set<string>();
  const sameDayCodes = new Set<string>();

  for (let i = 0; i < scheduledCourses.length; i++) {
    for (let j = i + 1; j < scheduledCourses.length; j++) {
      const a = scheduledCourses[i];
      const b = scheduledCourses[j];
      if (a.examDay === null || b.examDay === null || a.examSlot === null || b.examSlot === null) {
        continue;
      }
      if (a.examDay === b.examDay) {
        if (a.examSlot === b.examSlot) {
          const isUnconfirmed =
            a.examScheduleConfirmed === false || b.examScheduleConfirmed === false;
          if (isUnconfirmed) {
            potentialClashes.push({ a, b, day: a.examDay, slot: a.examSlot });
            potentialClashingCodes.add(a.code);
            potentialClashingCodes.add(b.code);
          } else {
            actualClashes.push({ a, b, day: a.examDay, slot: a.examSlot });
            clashingCodes.add(a.code);
            clashingCodes.add(b.code);
          }
        } else {
          sameDayPairs.push({ a, b, day: a.examDay, slots: [a.examSlot, b.examSlot] });
          sameDayCodes.add(a.code);
          sameDayCodes.add(b.code);
        }
      }
    }
  }

  actualClashes.sort((x, y) => {
    if (x.day !== y.day) return x.day - y.day;
    return x.slot.localeCompare(y.slot);
  });

  potentialClashes.sort((x, y) => {
    if (x.day !== y.day) return x.day - y.day;
    return x.slot.localeCompare(y.slot);
  });

  sameDayPairs.sort((x, y) => x.day - y.day);

  let status: ClashDetectionResult['status'] = 'empty';
  if (uniqueCourses.length > 0) {
    if (actualClashes.length > 0) {
      status = 'clash';
    } else if (potentialClashes.length > 0) {
      status = 'potential-clash';
    } else if (sameDayPairs.length > 0) {
      status = 'same-day';
    } else {
      status = 'clear';
    }
  }

  return {
    examType,
    scheduledCourses,
    finalOnlyExcluded,
    noExamCourses,
    unknownExamCourses,
    unconfirmedExamCourses,
    actualClashes,
    potentialClashes,
    sameDayPairs,
    clashingCodes,
    potentialClashingCodes,
    sameDayCodes,
    isGuaranteedClashFree:
      uniqueCourses.length > 0 &&
      actualClashes.length === 0 &&
      potentialClashes.length === 0 &&
      unknownExamCourses.length === 0 &&
      unconfirmedExamCourses.length === 0,
    status,
  };
}

/** Build the 7-day × 3-slot (T1/T2/T3) matrix for scheduled courses. */
export function buildExamTimetableMatrix(
  selectedCourses: Spring27Course[],
  examType: Spring27ExamType
): Record<number, Record<Spring27ExamSlot, Spring27Course[]>> {
  const matrix: Record<number, Record<Spring27ExamSlot, Spring27Course[]>> = {};
  for (const day of SPRING27_DAYS) {
    matrix[day] = { T1: [], T2: [], T3: [] };
  }

  const seen = new Set<string>();
  for (const course of selectedCourses) {
    if (seen.has(course.code)) continue;
    seen.add(course.code);
    if (!isExamApplicableForType(course, examType)) continue;
    if (course.examDay && course.examSlot && matrix[course.examDay]) {
      matrix[course.examDay][course.examSlot].push(course);
    }
  }

  return matrix;
}

/** Build prerequisite & reverse-dependent ("unlocks") relations across the catalog. */
export function buildPrerequisiteRelations(
  courses: Spring27Course[]
): Map<string, PrerequisiteRelation> {
  const byCode = new Map<string, Spring27Course>();
  for (const c of courses) {
    byCode.set(c.code, c);
  }

  const dependentsMap = new Map<string, Spring27Course[]>();
  for (const c of courses) {
    dependentsMap.set(c.code, []);
  }

  for (const c of courses) {
    for (const prereqCode of c.prerequisiteCourses) {
      // Avoid listing a suspicious self-prerequisite as unlocking itself
      if (prereqCode === c.code) continue;
      const list = dependentsMap.get(prereqCode);
      if (list) {
        list.push(c);
      }
    }
  }

  const result = new Map<string, PrerequisiteRelation>();
  for (const c of courses) {
    const requiredCourses = c.prerequisiteCourses.map((prereqCode) => ({
      code: prereqCode,
      course: byCode.get(prereqCode) || null,
      isSelfReference: prereqCode === c.code,
    }));
    const directDependents = (dependentsMap.get(c.code) || [])
      .slice()
      .sort((a, b) => compareCourseCodes(a.code, b.code));

    result.set(c.code, {
      course: c,
      requiredCourses,
      minCredits: c.minCredits,
      directDependents,
      hasSelfPrerequisite: c.prerequisiteCourses.includes(c.code),
    });
  }

  return result;
}

/** Calculate total known credits across selected courses. */
export function sumSelectedCredits(courses: Spring27Course[]): {
  knownCredits: number;
  unknownCreditCount: number;
} {
  let knownCredits = 0;
  let unknownCreditCount = 0;
  const seen = new Set<string>();

  for (const c of courses) {
    if (seen.has(c.code)) continue;
    seen.add(c.code);
    if (typeof c.credits === 'number') {
      knownCredits += c.credits;
    } else {
      unknownCreditCount += 1;
    }
  }

  return { knownCredits, unknownCreditCount };
}

/** Format human-readable exam badge/label for a course under a given exam type. */
export function formatCourseExamLabel(
  course: Spring27Course,
  examType: Spring27ExamType,
  useFridaySchedule = false
): string {
  if (course.examApplicability === 'na') return 'No written exam (N/A)';
  if (course.examApplicability === 'final-only' && examType === 'mid') {
    return 'Final Exam only (excluded from Mid)';
  }
  if (course.examApplicability === 'unknown' || course.examDay === null || course.examSlot === null) {
    return 'Exam schedule unknown';
  }
  const slotInfo = SLOT_TIMES[useFridaySchedule ? 'friday' : 'regular'][course.examSlot];
  if (course.examScheduleConfirmed === false) {
    return `Day ${course.examDay} · ${course.examSlot} (${slotInfo.timeRange}) · Fall 2026 unconfirmed`;
  }
  return `Day ${course.examDay} · ${course.examSlot} (${slotInfo.timeRange})`;
}

/** Format plain-text summary for copying selected Spring 2027 pre-advising plan. */
export function formatPreAdvisingCopyText(
  selectedCourses: Spring27Course[],
  clashResult: ClashDetectionResult,
  useFridaySchedule: boolean
): string {
  const { knownCredits, unknownCreditCount } = sumSelectedCredits(selectedCourses);
  const examLabel = clashResult.examType === 'mid' ? 'Mid Exam' : 'Final Exam';
  const lines: string[] = [
    `Spring 2027 Pre-Advising Plan (${examLabel})`,
    `Selected: ${selectedCourses.length} course${selectedCourses.length === 1 ? '' : 's'} · ${knownCredits} credits${
      unknownCreditCount > 0 ? ` (+${unknownCreditCount} with unknown credits)` : ''
    }`,
    '',
  ];

  for (const c of selectedCourses) {
    const crText = c.credits !== null ? `${c.credits} cr` : '? cr';
    const examText = formatCourseExamLabel(c, clashResult.examType, useFridaySchedule);
    const prereqText =
      c.minCredits !== null
        ? `Min ${c.minCredits} credits`
        : c.prerequisiteCourses.length > 0
          ? `Prereq: ${c.prerequisiteCourses.join(', ')}`
          : 'No prereq';
    lines.push(`- ${c.code} — ${c.title} (${crText}) | ${examText} | ${prereqText}`);
  }

  lines.push('');
  if (clashResult.actualClashes.length > 0) {
    lines.push(`CLASHES DETECTED (${clashResult.actualClashes.length}):`);
    for (const pair of clashResult.actualClashes) {
      lines.push(`  ! ${pair.a.code} & ${pair.b.code} — Day ${pair.day} ${pair.slot}`);
    }
  }
  if (clashResult.potentialClashes.length > 0) {
    lines.push(`POTENTIAL CLASHES — UNCONFIRMED HISTORICAL EXAM SLOT (${clashResult.potentialClashes.length}):`);
    for (const pair of clashResult.potentialClashes) {
      lines.push(`  ? ${pair.a.code} & ${pair.b.code} — Day ${pair.day} ${pair.slot} (unconfirmed)`);
    }
  }
  if (clashResult.actualClashes.length === 0 && clashResult.potentialClashes.length === 0) {
    if (clashResult.unknownExamCourses.length > 0 || clashResult.unconfirmedExamCourses.length > 0) {
      lines.push(
        `No clashes detected among confirmed slots, but incomplete/unconfirmed exam timings remain (not guaranteed clash-free).`
      );
    } else if (clashResult.sameDayPairs.length > 0) {
      lines.push(
        `No overlapping clashes (${clashResult.sameDayPairs.length} same-day non-overlapping pair(s)).`
      );
    } else if (selectedCourses.length > 0) {
      lines.push('No exam clashes detected among scheduled courses.');
    }
  }

  return lines.join('\n');
}

export function loadPreAdvisingState(): PreAdvisingSavedState {
  const fallback: PreAdvisingSavedState = {
    selectedCodes: [],
    examType: 'mid',
    useFridaySchedule: false,
  };
  if (typeof window === 'undefined') return fallback;

  try {
    const raw = window.localStorage.getItem(SPRING27_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PreAdvisingSavedState>;
    return {
      selectedCodes: Array.isArray(parsed.selectedCodes)
        ? parsed.selectedCodes.filter((x): x is string => typeof x === 'string')
        : [],
      examType: parsed.examType === 'final' ? 'final' : 'mid',
      useFridaySchedule: Boolean(parsed.useFridaySchedule),
    };
  } catch {
    return fallback;
  }
}

export function savePreAdvisingState(state: PreAdvisingSavedState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SPRING27_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}
