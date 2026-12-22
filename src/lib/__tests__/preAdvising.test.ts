import spring27CoursesJson from '../../../data/spring27-courses.json';
import spring27ExamsJson from '../../../data/spring27-exams.json';
import {
  SLOT_TIMES,
  Spring27CoursesDataset,
  Spring27ExamsDataset,
  buildExamTimetableMatrix,
  buildPrerequisiteRelations,
  detectPreAdvisingClashes,
  filterSpring27Courses,
  resolveCourseByCodeOrAlias,
  searchSpring27Courses,
  sumSelectedCredits,
} from '../preAdvising';

const coursesDataset = spring27CoursesJson as unknown as Spring27CoursesDataset;
const examsDataset = spring27ExamsJson as unknown as Spring27ExamsDataset;
const courses = coursesDataset.courses;

describe('Spring 2027 Extraction Data Integrity', () => {
  it('contains deduplicated canonical courses with unique course codes', () => {
    const codes = courses.map((c) => c.code);
    expect(new Set(codes).size).toBe(codes.length);
    expect(coursesDataset.counts.offeringDeduplicatedCourses).toBe(73);
    expect(coursesDataset.placeholderSlots.length).toBe(8);
  });

  it('merges duplicate multi-major / core+elective courses while preserving associations', () => {
    const ml = courses.find((c) => c.code === 'CSE 4889');
    expect(ml).toBeDefined();
    expect(ml?.categories).toEqual(expect.arrayContaining(['Core', 'Elective']));
    expect(ml?.majors).toContain('AI and Data Science');
    expect(ml?.offeredTrimesters).toEqual(expect.arrayContaining([8, 10, 11, 12]));

    const dl = courses.find((c) => c.code === 'CSE 4813');
    expect(dl?.majors).toEqual(
      expect.arrayContaining(['Embedded System, Robotics, and AI', 'AI and Data Science'])
    );
    expect(dl?.alternativeTrimester).toBe(true);
    expect(dl?.discrepancies).toContain('alternative-trimester-present-on-exam-template');
  });

  it('marks all 10 BSCSE Final-only courses from the Revised Exam Template', () => {
    const expectedFinalOnly = [
      'GED 1005',
      'CSE 4125',
      'CSE 4451',
      'TEC 2499',
      'CSE 4811',
      'EEE 4261',
      'CSE 4587',
      'CSE 4531',
      'CSE 4181',
      'CSE 4495',
    ];
    for (const code of expectedFinalOnly) {
      const course = courses.find((c) => c.code === code);
      expect(course?.examApplicability).toBe('final-only');
      expect(course?.discrepancies).toContain('final-only-omitted-in-offering-pdf');
    }
  });

  it('flags suspicious source entries and incomplete BSDS prerequisite coverage without inventing data', () => {
    const vlsi = courses.find((c) => c.code === 'CSE 4327');
    expect(vlsi?.prerequisiteCourses).toContain('CSE 4327');
    expect(vlsi?.discrepancies).toContain('self-prerequisite-in-pdf');

    const bsdsOnly = courses.filter((c) => !c.programs.includes('BSCSE'));
    expect(bsdsOnly.length).toBeGreaterThan(0);
    for (const c of bsdsOnly) {
      expect(c.prerequisiteCoverage).toBe('unavailable');
      expect(c.credits).toBeNull();
    }

    expect(examsDataset.counts.totalTemplateEntries).toBe(84);
  });
});

describe('Spring 2027 Search & Alias Resolution', () => {
  it('resolves legacy and current course codes case- and space-insensitively', () => {
    expect(resolveCourseByCodeOrAlias(courses, 'CSI 309')?.code).toBe('CSE 4509');
    expect(resolveCourseByCodeOrAlias(courses, 'csi309')?.code).toBe('CSE 4509');
    expect(resolveCourseByCodeOrAlias(courses, 'ENG 101')?.code).toBe('ENG 1011');
    expect(resolveCourseByCodeOrAlias(courses, 'BDS 1202')?.code).toBe('BDS 1201');
    expect(resolveCourseByCodeOrAlias(courses, 'cse465')?.code).toBe('CSE 4165');
  });

  it('flags alias matches when searching', () => {
    const matches = searchSpring27Courses(courses, 'CSI 309');
    expect(matches[0].course.code).toBe('CSE 4509');
    expect(matches[0].matchedBy).toBe('alias');
    expect(matches[0].matchedAlias).toBe('CSI 309');
  });

  it('filters deduplicated courses across majors cleanly', () => {
    const filtered = filterSpring27Courses(courses, {
      major: 'Business System Engineering',
    });
    const codes = filtered.map((f) => f.course.code);
    expect(codes).toEqual(expect.arrayContaining(['CSE 4817', 'CSE 4133', 'CSE 4949']));
  });
});

describe('Spring 2027 Exam Clash Detection & Final-Only Rules', () => {
  const byCode = (code: string) => {
    const c = courses.find((x) => x.code === code);
    if (!c) throw new Error(`Missing test fixture course ${code}`);
    return c;
  };

  it('detects red actual clashes when two courses share day and slot', () => {
    const result = detectPreAdvisingClashes([byCode('ENG 1011'), byCode('IPE 3401')], 'mid');
    expect(result.status).toBe('clash');
    expect(result.actualClashes).toHaveLength(1);
    expect(result.actualClashes[0].day).toBe(1);
    expect(result.actualClashes[0].slot).toBe('T1');
    expect(result.isGuaranteedClashFree).toBe(false);
  });

  it('detects amber same-day pairs when slots differ on the same day', () => {
    const result = detectPreAdvisingClashes([byCode('ENG 1011'), byCode('ENG 1013')], 'mid');
    expect(result.status).toBe('same-day');
    expect(result.actualClashes).toHaveLength(0);
    expect(result.sameDayPairs).toHaveLength(1);
    expect(result.sameDayPairs[0].day).toBe(1);
    expect(result.sameDayPairs[0].slots).toEqual(['T1', 'T2']);
  });

  it('marks complete clash-free schedules as green and guaranteed clash-free', () => {
    const result = detectPreAdvisingClashes([byCode('ENG 1011'), byCode('MATH 1151')], 'mid');
    expect(result.status).toBe('clear');
    expect(result.actualClashes).toHaveLength(0);
    expect(result.unknownExamCourses).toHaveLength(0);
    expect(result.isGuaranteedClashFree).toBe(true);
  });

  it('excludes Final-only courses from Mid Exam clashes but includes them in Final Exam clashes', () => {
    // CSE 4531 is Final-only on Day 6 T3; CSE 4133 is Mid & Final on Day 6 T3
    const pair = [byCode('CSE 4531'), byCode('CSE 4133')];

    const mid = detectPreAdvisingClashes(pair, 'mid');
    expect(mid.actualClashes).toHaveLength(0);
    expect(mid.finalOnlyExcluded.map((c) => c.code)).toEqual(['CSE 4531']);
    expect(mid.status).toBe('clear');

    const finalRes = detectPreAdvisingClashes(pair, 'final');
    expect(finalRes.actualClashes).toHaveLength(1);
    expect(finalRes.actualClashes[0].day).toBe(6);
    expect(finalRes.actualClashes[0].slot).toBe('T3');
    expect(finalRes.status).toBe('clash');
  });

  it('ignores N/A courses and prevents incomplete unknown schedules from reporting guaranteed clash-free', () => {
    const syntheticUnknown = {
      ...byCode('ENG 1011'),
      code: 'CSE 9999',
      examDay: null,
      examSlot: null,
      examApplicability: 'unknown' as const,
    };

    const res = detectPreAdvisingClashes(
      [byCode('ENG 1011'), byCode('CSE 1112'), syntheticUnknown],
      'mid'
    );
    expect(res.actualClashes).toHaveLength(0);
    expect(res.noExamCourses.map((c) => c.code)).toEqual(['CSE 1112']);
    expect(res.unknownExamCourses.map((c) => c.code)).toEqual(['CSE 9999']);
    expect(res.isGuaranteedClashFree).toBe(false);
  });

  it('builds 7-day x 3-slot timetable matrix and distinguishes Friday slot timings', () => {
    const matrix = buildExamTimetableMatrix([byCode('ENG 1011'), byCode('CSE 4531')], 'mid');
    expect(matrix[1].T1.map((c) => c.code)).toEqual(['ENG 1011']);
    // CSE 4531 excluded in Mid mode
    expect(matrix[6].T3).toHaveLength(0);

    const finalMatrix = buildExamTimetableMatrix([byCode('ENG 1011'), byCode('CSE 4531')], 'final');
    expect(finalMatrix[6].T3.map((c) => c.code)).toEqual(['CSE 4531']);

    expect(SLOT_TIMES.regular.T1.timeRange).toBe('9:00 AM – 11:00 AM');
    expect(SLOT_TIMES.friday.T1.timeRange).toBe('8:30 AM – 10:30 AM');
    expect(SLOT_TIMES.friday.T2.timeRange).toBe('11:00 AM – 1:00 PM');
    expect(SLOT_TIMES.friday.T3.timeRange).toBe(SLOT_TIMES.regular.T3.timeRange);
  });
});

describe('Spring 2027 Prerequisite Relations & Credits', () => {
  it('computes direct prerequisites, minimum credits, and direct dependents cleanly', () => {
    const relations = buildPrerequisiteRelations(courses);

    const mlRel = relations.get('CSE 4889');
    expect(mlRel?.requiredCourses.map((r) => r.code)).toEqual(['CSE 3811', 'CSE 3812']);
    expect(mlRel?.directDependents.map((d) => d.code)).toEqual(
      expect.arrayContaining(['CSE 4811', 'CSE 4813', 'CSE 4815', 'CSE 4817', 'CSE 4883'])
    );

    const hciRel = relations.get('CSE 4451');
    expect(hciRel?.minCredits).toBe(70);

    const fydpRel = relations.get('CSE 4000 A');
    expect(fydpRel?.minCredits).toBe(85);

    const vlsiRel = relations.get('CSE 4327');
    expect(vlsiRel?.hasSelfPrerequisite).toBe(true);
    expect(vlsiRel?.directDependents.map((d) => d.code)).not.toContain('CSE 4327');
  });

  it('sums credits while tracking unknown-credit courses separately', () => {
    const eng = courses.find((c) => c.code === 'ENG 1011')!;
    const lab = courses.find((c) => c.code === 'CSE 1112')!;
    const bds = courses.find((c) => c.code === 'BDS 1201')!;
    expect(sumSelectedCredits([eng, lab, bds])).toEqual({
      knownCredits: 4,
      unknownCreditCount: 1,
    });
  });
});

describe('Fall 2026 Historical Supplement: CSE 4891 (Data Mining)', () => {
  it('contains CSE 4891 with Fall 2026 historical metadata and major-specific prerequisites', () => {
    const dm = courses.find((c) => c.code === 'CSE 4891');
    expect(dm).toBeDefined();
    expect(dm?.title).toBe('Data Mining');
    expect(dm?.credits).toBe(3);
    expect(dm?.categories).toEqual(['Elective']);
    expect(dm?.majors).toEqual(['AI and Data Science', 'Business System Engineering']);
    expect(dm?.prerequisitesByMajor).toEqual([
      { major: 'AI and Data Science', courses: ['CSE 4889'] },
      { major: 'Business System Engineering', courses: ['CSE 3811'] },
    ]);
    expect(dm?.examDay).toBe(7);
    expect(dm?.examSlot).toBe('T1');
    expect(dm?.isHistoricalFallback).toBe(true);
    expect(dm?.examScheduleConfirmed).toBe(false);
    expect(coursesDataset.counts.offeringDeduplicatedCourses).toBe(73);
  });

  it('is searchable and filterable by code, title, category, and both majors', () => {
    expect(searchSpring27Courses(courses, 'Data Mining')[0].course.code).toBe('CSE 4891');
    expect(searchSpring27Courses(courses, 'CSE 4891')[0].course.code).toBe('CSE 4891');

    const aiMatches = filterSpring27Courses(courses, { major: 'AI and Data Science' }).map(
      (r) => r.course.code
    );
    expect(aiMatches).toContain('CSE 4891');

    const bizMatches = filterSpring27Courses(courses, {
      major: 'Business System Engineering',
    }).map((r) => r.course.code);
    expect(bizMatches).toContain('CSE 4891');
  });

  it('treats exam collisions involving CSE 4891 as potential clashes rather than confirmed clashes', () => {
    const dm = courses.find((c) => c.code === 'CSE 4891')!;
    const web = courses.find((c) => c.code === 'CSE 4165')!; // Confirmed Day 7 T1
    const eng1 = courses.find((c) => c.code === 'ENG 1011')!; // Confirmed Day 1 T1

    const clashRes = detectPreAdvisingClashes([dm, web], 'mid');
    expect(clashRes.status).toBe('potential-clash');
    expect(clashRes.actualClashes).toHaveLength(0);
    expect(clashRes.potentialClashes).toHaveLength(1);
    expect(clashRes.potentialClashes[0].day).toBe(7);
    expect(clashRes.potentialClashes[0].slot).toBe('T1');
    expect(clashRes.potentialClashingCodes.has('CSE 4891')).toBe(true);
    expect(clashRes.isGuaranteedClashFree).toBe(false);

    const nonClashRes = detectPreAdvisingClashes([dm, eng1], 'final');
    expect(nonClashRes.status).toBe('clear');
    expect(nonClashRes.actualClashes).toHaveLength(0);
    expect(nonClashRes.potentialClashes).toHaveLength(0);
    expect(nonClashRes.unconfirmedExamCourses.map((c) => c.code)).toEqual(['CSE 4891']);
    expect(nonClashRes.isGuaranteedClashFree).toBe(false);
  });

  it('links CSE 4889 and CSE 3811 as directly unlocking CSE 4891', () => {
    const relations = buildPrerequisiteRelations(courses);
    expect(relations.get('CSE 4889')?.directDependents.map((d) => d.code)).toContain('CSE 4891');
    expect(relations.get('CSE 3811')?.directDependents.map((d) => d.code)).toContain('CSE 4891');
  });

  it('uses the full title "AI Literacy and Prompt Engineering" for GED 1005 while preserving code, credits, prereqs, and exam slot', () => {
    const ged = courses.find((c) => c.code === 'GED 1005');
    expect(ged?.title).toBe('AI Literacy and Prompt Engineering');
    expect(ged?.credits).toBe(3);
    expect(ged?.prerequisiteCourses).toEqual([]);
    expect(ged?.examDay).toBe(1);
    expect(ged?.examSlot).toBe('T1');
    expect(ged?.examApplicability).toBe('final-only');
    expect(searchSpring27Courses(courses, 'Prompt Engineering').map((r) => r.course.code)).toContain('GED 1005');
  });
});
