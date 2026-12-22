'use client';

import React, { useMemo, useState } from 'react';
import {
  SPRING27_DAYS,
  SPRING27_SLOTS,
  SLOT_TIMES,
  ClashDetectionResult,
  Spring27Course,
  Spring27ExamType,
  Spring27Program,
  buildExamTimetableMatrix,
  compareCourseCodes,
  filterSpring27Courses,
  formatCourseExamLabel,
  formatPreAdvisingCopyText,
  sumSelectedCredits,
} from '../../../lib/preAdvising';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  HelpCircle,
  Info,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';

interface CoursePlannerTabProps {
  allCourses: Spring27Course[];
  selectedCodes: string[];
  onAddCourse: (code: string) => void;
  onRemoveCourse: (code: string) => void;
  onClearAll: () => void;
  examType: Spring27ExamType;
  onExamTypeChange: (type: Spring27ExamType) => void;
  useFridaySchedule: boolean;
  onToggleFridaySchedule: (friday: boolean) => void;
  clashResult: ClashDetectionResult;
  onSelectCourseForPrereqs?: (code: string) => void;
}

export function CoursePlannerTab({
  allCourses,
  selectedCodes,
  onAddCourse,
  onRemoveCourse,
  onClearAll,
  examType,
  onExamTypeChange,
  useFridaySchedule,
  onToggleFridaySchedule,
  clashResult,
  onSelectCourseForPrereqs,
}: CoursePlannerTabProps) {
  const [query, setQuery] = useState('');
  const [trimester, setTrimester] = useState<number | 'all'>('all');
  const [category, setCategory] = useState<string>('all');
  const [major, setMajor] = useState<string>('all');
  const [program, setProgram] = useState<Spring27Program | 'all'>('all');
  const [copied, setCopied] = useState(false);

  const selectedSet = useMemo(() => new Set(selectedCodes), [selectedCodes]);

  const selectedCourses = useMemo(() => {
    const byCode = new Map(allCourses.map((c) => [c.code, c]));
    return selectedCodes
      .map((code) => byCode.get(code))
      .filter((c): c is Spring27Course => Boolean(c));
  }, [allCourses, selectedCodes]);

  const trimesters = useMemo(() => {
    const set = new Set<number>();
    for (const c of allCourses) {
      for (const t of c.offeredTrimesters) set.add(t);
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [allCourses]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const c of allCourses) {
      for (const cat of c.categories) set.add(cat);
    }
    return Array.from(set);
  }, [allCourses]);

  const majors = useMemo(() => {
    const set = new Set<string>();
    for (const c of allCourses) {
      for (const m of c.majors) set.add(m);
    }
    return Array.from(set).sort();
  }, [allCourses]);

  const filteredMatches = useMemo(() => {
    const res = filterSpring27Courses(allCourses, {
      query,
      trimester,
      category,
      major,
      program,
    });
    if (!query.trim()) {
      return [...res].sort((a, b) => {
        const aInMain = a.course.inOfferingPdf || Boolean(a.course.isHistoricalFallback);
        const bInMain = b.course.inOfferingPdf || Boolean(b.course.isHistoricalFallback);
        if (aInMain !== bInMain) {
          return aInMain ? -1 : 1;
        }
        return compareCourseCodes(a.course.code, b.course.code);
      });
    }
    return res;
  }, [allCourses, query, trimester, category, major, program]);

  const { knownCredits, unknownCreditCount } = useMemo(
    () => sumSelectedCredits(selectedCourses),
    [selectedCourses]
  );

  const timetableMatrix = useMemo(
    () => buildExamTimetableMatrix(selectedCourses, examType),
    [selectedCourses, examType]
  );

  const dayHasSameDayWarning = useMemo(() => {
    const map = new Set<number>();
    for (const pair of clashResult.sameDayPairs) {
      map.add(pair.day);
    }
    return map;
  }, [clashResult.sameDayPairs]);

  const dayHasActualClash = useMemo(() => {
    const map = new Set<number>();
    for (const pair of clashResult.actualClashes) {
      map.add(pair.day);
    }
    return map;
  }, [clashResult.actualClashes]);

  const dayHasPotentialClash = useMemo(() => {
    const map = new Set<number>();
    for (const pair of clashResult.potentialClashes) {
      map.add(pair.day);
    }
    return map;
  }, [clashResult.potentialClashes]);

  const handleCopy = async () => {
    const text = formatPreAdvisingCopyText(selectedCourses, clashResult, useFridaySchedule);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored cleanly
    }
  };

  const resetFilters = () => {
    setQuery('');
    setTrimester('all');
    setCategory('all');
    setMajor('all');
    setProgram('all');
  };

  const hasActiveFilters =
    query.trim() !== '' ||
    trimester !== 'all' ||
    category !== 'all' ||
    major !== 'all' ||
    program !== 'all';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(320px,400px)_1fr] gap-6 items-start">
      {/* LEFT: Course Picker + Filters */}
      <section className="rounded-card bg-surface border border-app-border shadow-2xs p-4 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-text-primary tracking-tight">Select Courses</h2>
            <p className="text-xs text-text-muted">
              Search by code, title, or legacy alias (e.g. CSI 309)
            </p>
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs font-medium text-orange-600 hover:text-orange-700 inline-flex items-center gap-1 min-h-[32px] px-2 rounded-btn hover:bg-orange-50"
            >
              <RotateCcw className="w-3 h-3" />
              Reset
            </button>
          )}
        </div>

        {/* Search input */}
        <div className="relative">
          <Search className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search CSE 4509, CSI 309, Operating Systems..."
            className="w-full min-h-[44px] pl-9 pr-9 py-2 rounded-btn bg-page border border-app-border text-base sm:text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-400"
            aria-label="Search Spring 2027 courses"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear course search"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-text-muted hover:text-text-primary"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Filter Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label htmlFor="planner-trimester" className="block text-xs font-medium text-text-secondary mb-1">
              Trimester
            </label>
            <select
              id="planner-trimester"
              value={trimester === 'all' ? 'all' : String(trimester)}
              onChange={(e) =>
                setTrimester(e.target.value === 'all' ? 'all' : Number(e.target.value))
              }
              className="w-full min-h-[40px] px-2.5 py-1.5 rounded-btn bg-page border border-app-border text-base sm:text-xs font-medium text-text-primary"
            >
              <option value="all">All trimesters</option>
              {trimesters.map((t) => (
                <option key={t} value={t}>
                  Trimester {t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="planner-category" className="block text-xs font-medium text-text-secondary mb-1">
              Category
            </label>
            <select
              id="planner-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full min-h-[40px] px-2.5 py-1.5 rounded-btn bg-page border border-app-border text-base sm:text-xs font-medium text-text-primary"
            >
              <option value="all">All categories</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="planner-major" className="block text-xs font-medium text-text-secondary mb-1">
              Elective Major
            </label>
            <select
              id="planner-major"
              value={major}
              onChange={(e) => setMajor(e.target.value)}
              className="w-full min-h-[40px] px-2.5 py-1.5 rounded-btn bg-page border border-app-border text-base sm:text-xs font-medium text-text-primary"
            >
              <option value="all">All majors</option>
              {majors.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="planner-program" className="block text-xs font-medium text-text-secondary mb-1">
              Program Tag
            </label>
            <select
              id="planner-program"
              value={program}
              onChange={(e) => setProgram(e.target.value as Spring27Program | 'all')}
              className="w-full min-h-[40px] px-2.5 py-1.5 rounded-btn bg-page border border-app-border text-base sm:text-xs font-medium text-text-primary"
            >
              <option value="all">All (BSCSE + BSDS)</option>
              <option value="BSCSE">BSCSE</option>
              <option value="BSDS">BSDS (Exam Template)</option>
            </select>
          </div>
        </div>

        {/* Result count */}
        <div className="flex items-center justify-between text-xs text-text-muted border-t border-app-border pt-2.5 tabular-nums">
          <span>
            Showing <strong className="font-semibold text-text-primary">{filteredMatches.length}</strong> of{' '}
            {allCourses.length} courses
          </span>
        </div>

        {/* Course list */}
        <div className="max-h-[520px] overflow-y-auto pr-1 space-y-2">
          {filteredMatches.length === 0 ? (
            <div className="p-6 text-center rounded-card bg-page border border-app-border text-sm text-text-muted">
              No courses match your search/filters.
            </div>
          ) : (
            filteredMatches.map(({ course, matchedBy, matchedAlias }) => {
              const isSelected = selectedSet.has(course.code);
              return (
                <div
                  key={course.code}
                  className={`p-3 rounded-card border transition-colors ${
                    isSelected
                      ? 'bg-orange-50/70 border-orange-300'
                      : 'bg-page/60 hover:bg-subtle/60 border-app-border'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-semibold text-text-primary">
                          {course.code}
                        </span>
                        {course.credits !== null && (
                          <span className="px-1.5 py-0.5 rounded bg-surface border border-app-border text-[11px] font-medium text-text-secondary tabular-nums">
                            {course.credits} cr
                          </span>
                        )}
                        {course.examApplicability === 'final-only' && (
                          <span className="px-1.5 py-0.5 rounded-chip bg-amber-50 border border-amber-200 text-[11px] font-semibold text-amber-800">
                            Final only
                          </span>
                        )}
                        {course.examApplicability === 'na' && (
                          <span className="px-1.5 py-0.5 rounded-chip bg-slate-100 border border-slate-200 text-[11px] font-medium text-text-muted">
                            No exam
                          </span>
                        )}
                        {course.examApplicability === 'unknown' && (
                          <span className="px-1.5 py-0.5 rounded-chip bg-slate-100 border border-slate-300 text-[11px] font-medium text-text-secondary">
                            Exam unknown
                          </span>
                        )}
                      </div>

                      <p className="text-sm text-text-secondary mt-0.5 leading-snug">
                        {course.title}
                      </p>

                      {matchedBy === 'alias' && matchedAlias && (
                        <p className="text-xs font-semibold text-orange-600 mt-0.5">
                          Matches alias: {matchedAlias}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-1.5 mt-1.5 text-xs text-text-muted tabular-nums">
                        <span>{formatCourseExamLabel(course, examType, useFridaySchedule)}</span>
                        {course.isHistoricalFallback ? (
                          <span className="px-1.5 py-0.5 rounded-chip bg-amber-50 border border-amber-200 text-[11px] font-semibold text-amber-800">
                            Not officially offered yet — based on Fall 2026 data
                          </span>
                        ) : !course.inOfferingPdf ? (
                          <span className="px-1.5 py-0.5 rounded bg-surface border border-app-border text-[11px] text-text-secondary">
                            {course.programs.includes('BSCSE')
                              ? 'Not in Offering PDF'
                              : 'BSDS Exam Only · No prereq data'}
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        isSelected ? onRemoveCourse(course.code) : onAddCourse(course.code)
                      }
                      className={`min-h-[44px] min-w-[44px] px-3 rounded-btn text-xs font-semibold inline-flex items-center justify-center gap-1 shrink-0 transition-colors ${
                        isSelected
                          ? 'bg-orange-500 hover:bg-orange-600 text-white'
                          : 'bg-surface hover:bg-orange-50 text-orange-600 border border-orange-200 hover:border-orange-300'
                      }`}
                      aria-label={
                        isSelected ? `Remove ${course.code}` : `Add ${course.code}`
                      }
                    >
                      {isSelected ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Added</span>
                        </>
                      ) : (
                        <>
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* RIGHT: Selected Courses, Clash Detection, Timetable */}
      <div className="space-y-5 min-w-0">
        {/* Top Summary & Selected Courses */}
        <section className="rounded-card bg-surface border border-app-border shadow-2xs p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-app-border">
            <div>
              <h2 className="text-lg font-semibold text-text-primary tracking-tight">
                My Spring 2027 Plan
              </h2>
              <p className="text-xs text-text-muted mt-0.5 tabular-nums">
                <strong className="font-semibold text-text-primary">{selectedCourses.length}</strong> course
                {selectedCourses.length === 1 ? '' : 's'} ·{' '}
                <strong className="font-semibold text-text-primary">{knownCredits}</strong> credits
                {unknownCreditCount > 0 &&
                  ` (+${unknownCreditCount} course${unknownCreditCount === 1 ? '' : 's'} without credit data)`}{' '}
                · Saved in this browser
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                disabled={selectedCourses.length === 0}
                className="min-h-[44px] px-3.5 py-2 rounded-btn bg-orange-500 hover:bg-orange-600 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied!' : 'Copy course list'}</span>
              </button>

              {selectedCourses.length > 0 && (
                <button
                  type="button"
                  onClick={onClearAll}
                  className="min-h-[44px] px-3 py-2 rounded-btn bg-surface hover:bg-red-50 text-text-secondary hover:text-red-700 border border-app-border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear</span>
                </button>
              )}
            </div>
          </div>

          {selectedCourses.length === 0 ? (
            <div className="py-8 text-center space-y-2 rounded-lg bg-page border border-dashed border-app-border">
              <p className="text-sm font-semibold text-text-primary">
                No Spring 2027 courses selected yet
              </p>
              <p className="text-xs text-text-muted max-w-md mx-auto">
                Add courses from the left panel (or from the Course Offerings tab) to check
                prerequisites and preview Mid &amp; Final exam clashes.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {selectedCourses.map((course) => {
                const isClashing = clashResult.clashingCodes.has(course.code);
                const isPotentialClash = !isClashing && clashResult.potentialClashingCodes.has(course.code);
                const isSameDay = !isClashing && !isPotentialClash && clashResult.sameDayCodes.has(course.code);
                return (
                  <div
                    key={course.code}
                    className={`p-3 rounded-card border space-y-2 ${
                      isClashing
                        ? 'bg-red-50/70 border-red-300'
                        : isPotentialClash || isSameDay
                          ? 'bg-amber-50/70 border-amber-300'
                          : 'bg-page border-app-border'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-semibold text-text-primary">
                            {course.code}
                          </span>
                          {course.aliases.length > 0 && (
                            <span className="text-xs text-text-muted">
                              ({course.aliases.join('/')})
                            </span>
                          )}
                          <span className="px-1.5 py-0.5 rounded bg-surface border border-app-border text-[11px] font-medium text-text-secondary tabular-nums">
                            {course.credits !== null ? `${course.credits} cr` : '? cr'}
                          </span>
                        </div>
                        <p className="text-sm text-text-secondary leading-snug mt-0.5">
                          {course.title}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => onRemoveCourse(course.code)}
                        aria-label={`Remove ${course.code}`}
                        className="min-h-[36px] min-w-[36px] p-1.5 rounded-btn text-text-muted hover:text-red-700 hover:bg-red-50 transition-colors shrink-0"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="text-xs text-text-secondary flex items-center gap-1.5 tabular-nums">
                      <Clock className="w-3.5 h-3.5 text-text-muted shrink-0" />
                      <span>{formatCourseExamLabel(course, examType, useFridaySchedule)}</span>
                    </div>

                    {/* Prerequisite & Discrepancy Flags */}
                    <div className="pt-1.5 border-t border-app-border/70 text-xs space-y-1">
                      {course.isHistoricalFallback && (
                        <p className="inline-block px-1.5 py-0.5 rounded-chip bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-semibold">
                          Not officially offered yet — based on Fall 2026 data
                        </p>
                      )}
                      {course.prerequisiteCoverage === 'unavailable' ? (
                        <p className="text-text-muted">
                          Prerequisites: Unavailable (not covered in BSCSE Offering PDF)
                        </p>
                      ) : course.prerequisitesByMajor && course.prerequisitesByMajor.length > 0 ? (
                        <div className="space-y-1">
                          {course.prerequisitesByMajor.map((entry) => (
                            <div key={entry.major} className="flex flex-wrap items-center gap-1">
                              <span className="text-text-muted">{entry.major}:</span>
                              {entry.courses.map((prereq) => (
                                <button
                                  key={prereq}
                                  type="button"
                                  onClick={() => onSelectCourseForPrereqs?.(prereq)}
                                  className="px-1.5 py-0.5 rounded bg-surface border border-app-border hover:border-orange-300 text-text-primary text-[11px] font-semibold"
                                >
                                  {prereq}
                                </button>
                              ))}
                            </div>
                          ))}
                          {course.isHistoricalFallback && (
                            <p className="text-[11px] text-amber-800 font-medium">
                              Historical prerequisites (based on Fall 2026 data)
                            </p>
                          )}
                        </div>
                      ) : course.minCredits !== null ? (
                        <p className="text-text-secondary font-medium tabular-nums">
                          Prereq: Minimum {course.minCredits} completed credits
                        </p>
                      ) : course.prerequisiteCourses.length > 0 ? (
                        <div className="flex flex-wrap items-center gap-1">
                          <span className="text-text-muted">Prereq:</span>
                          {course.prerequisiteCourses.map((prereq) => (
                            <button
                              key={prereq}
                              type="button"
                              onClick={() => onSelectCourseForPrereqs?.(prereq)}
                              className="px-1.5 py-0.5 rounded bg-surface border border-app-border hover:border-orange-300 text-text-primary text-[11px] font-semibold"
                            >
                              {prereq}
                            </button>
                          ))}
                        </div>
                      ) : (
                        <p className="text-text-muted">Prereq: None</p>
                      )}

                      {course.discrepancies.includes('self-prerequisite-in-pdf') && (
                        <p className="text-amber-800 font-medium">
                          Source notice: PDF lists {course.code} as its own prerequisite.
                        </p>
                      )}
                      {course.alternativeTrimester && (
                        <p className="text-amber-800 font-medium">
                          Source note: Marked &ldquo;Alternative Trimester&rdquo; in Offering PDF, yet scheduled on Exam Template.
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Exam Mode Switch + Clash Detection Banner + Timetable */}
        <section className="rounded-card bg-surface border border-app-border shadow-2xs p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <div
                role="group"
                aria-label="Exam schedule mode"
                className="inline-flex rounded-card bg-page p-1 border border-app-border"
              >
                <button
                  type="button"
                  onClick={() => onExamTypeChange('mid')}
                  className={`min-h-[40px] px-4 rounded-btn text-xs font-semibold transition-colors ${
                    examType === 'mid'
                      ? 'bg-orange-500 text-white shadow-2xs'
                      : 'text-text-secondary hover:text-text-primary'
                  }`}
                >
                  Mid Exam
                </button>
                <button
                  type="button"
                  onClick={() => onExamTypeChange('final')}
                  className={`min-h-[40px] px-4 rounded-btn text-xs font-semibold transition-colors ${
                    examType === 'final'
                      ? 'bg-orange-500 text-white shadow-2xs'
                      : 'text-text-secondary hover:text-text-primary'
                  }`}
                >
                  Final Exam
                </button>
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-medium text-text-secondary cursor-pointer min-h-[40px]">
              <input
                type="checkbox"
                checked={useFridaySchedule}
                onChange={(e) => onToggleFridaySchedule(e.target.checked)}
                className="w-4 h-4 accent-orange-500 rounded"
              />
              <span>Show Friday timings (T1 8:30–10:30, T2 11:00–1:00)</span>
            </label>
          </div>

          {/* Clash Banner */}
          {clashResult.status === 'clash' && (
            <div
              role="alert"
              className="p-3.5 rounded-lg bg-red-50 border border-red-300 text-red-900 space-y-1.5"
            >
              <div className="flex items-center gap-2 font-bold text-sm">
                <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                <span>
                  {clashResult.actualClashes.length}{' '}
                  {examType === 'mid' ? 'Mid' : 'Final'} Exam Clash
                  {clashResult.actualClashes.length === 1 ? '' : 'es'} Detected
                </span>
              </div>
              <ul className="text-xs space-y-1 pl-6 list-disc">
                {clashResult.actualClashes.map((pair) => (
                  <li key={`${pair.a.code}-${pair.b.code}-${pair.day}-${pair.slot}`}>
                    <strong>{pair.a.code}</strong> and <strong>{pair.b.code}</strong> both fall on{' '}
                    <strong>Day {pair.day}</strong> ({pair.slot}:{' '}
                    {SLOT_TIMES[useFridaySchedule ? 'friday' : 'regular'][pair.slot].timeRange})
                  </li>
                ))}
              </ul>
            </div>
          )}

          {clashResult.potentialClashes.length > 0 && (
            <div
              role="status"
              className="p-3.5 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 space-y-1.5"
            >
              <div className="flex items-center gap-2 font-bold text-sm">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  {clashResult.potentialClashes.length} Potential{' '}
                  {examType === 'mid' ? 'Mid' : 'Final'} Exam Clash
                  {clashResult.potentialClashes.length === 1 ? '' : 'es'} (Unconfirmed Slot)
                </span>
              </div>
              <ul className="text-xs space-y-1 pl-6 list-disc">
                {clashResult.potentialClashes.map((pair) => (
                  <li key={`pot-${pair.a.code}-${pair.b.code}-${pair.day}-${pair.slot}`}>
                    <strong>{pair.a.code}</strong> and <strong>{pair.b.code}</strong> both map to{' '}
                    <strong>Day {pair.day}</strong> ({pair.slot}:{' '}
                    {SLOT_TIMES[useFridaySchedule ? 'friday' : 'regular'][pair.slot].timeRange}) — exam timing includes historical Fall 2026 data not officially confirmed for Spring 2027.
                  </li>
                ))}
              </ul>
            </div>
          )}

          {clashResult.status === 'same-day' && (
            <div
              role="status"
              className="p-3.5 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 space-y-1.5"
            >
              <div className="flex items-center gap-2 font-bold text-sm">
                <Info className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Multiple Exams on the Same Day (Non-Overlapping Slots)</span>
              </div>
              <ul className="text-xs space-y-1 pl-6 list-disc">
                {clashResult.sameDayPairs.map((pair) => (
                  <li key={`${pair.a.code}-${pair.b.code}-${pair.day}`}>
                    <strong>Day {pair.day}</strong>: {pair.a.code} ({pair.slots[0]}) &amp;{' '}
                    {pair.b.code} ({pair.slots[1]})
                  </li>
                ))}
              </ul>
            </div>
          )}

          {clashResult.status === 'clear' && (
            <div
              role="status"
              className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-300 text-emerald-900 space-y-1"
            >
              <div className="flex items-center gap-2 font-bold text-sm">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  {clashResult.isGuaranteedClashFree
                    ? `No ${examType === 'mid' ? 'Mid' : 'Final'} exam clashes detected`
                    : `No clashes detected among known ${examType === 'mid' ? 'Mid' : 'Final'} exam slots`}
                </span>
              </div>
              {!clashResult.isGuaranteedClashFree && (
                <p className="text-xs text-emerald-800 pl-6">
                  Note: One or more selected courses have unknown or unconfirmed historical exam slots below, so this schedule cannot be treated as guaranteed clash-free.
                </p>
              )}
            </div>
          )}

          {/* Separate Unknown / Unconfirmed / Excluded Exam Disclosures */}
          {(clashResult.unknownExamCourses.length > 0 ||
            clashResult.unconfirmedExamCourses.length > 0 ||
            clashResult.finalOnlyExcluded.length > 0 ||
            clashResult.noExamCourses.length > 0) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {clashResult.unconfirmedExamCourses.length > 0 && (
                <div className="p-3 rounded-card bg-amber-50/70 border border-amber-200 text-xs space-y-1">
                  <p className="font-semibold text-amber-900 flex items-center gap-1.5">
                    <HelpCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    Unconfirmed Historical Exam Slot (Not Officially Offered Yet)
                  </p>
                  <p className="text-amber-800">
                    {clashResult.unconfirmedExamCourses.map((c) => c.code).join(', ')} — based on Fall 2026 schedule; overlaps are treated as potential clashes only.
                  </p>
                </div>
              )}

              {clashResult.unknownExamCourses.length > 0 && (
                <div className="p-3 rounded-lg bg-amber-50/70 border border-amber-200 text-xs space-y-1">
                  <p className="font-bold text-amber-900 flex items-center gap-1.5">
                    <HelpCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    Unknown Exam Schedule (Excluded from Clash Guarantee)
                  </p>
                  <p className="text-amber-800">
                    {clashResult.unknownExamCourses.map((c) => c.code).join(', ')} — verify on official notice before registration.
                  </p>
                </div>
              )}

              {clashResult.finalOnlyExcluded.length > 0 && (
                <div className="p-3 rounded-lg bg-page border border-app-border text-xs space-y-1">
                  <p className="font-bold text-text-primary">
                    Final-Only Courses (Excluded from Mid Exam)
                  </p>
                  <p className="text-text-secondary">
                    {clashResult.finalOnlyExcluded.map((c) => c.code).join(', ')}
                  </p>
                </div>
              )}

              {clashResult.noExamCourses.length > 0 && (
                <div className="p-3 rounded-lg bg-page border border-app-border text-xs space-y-1">
                  <p className="font-bold text-text-primary">
                    No Written Exam (N/A — Labs / FYDP)
                  </p>
                  <p className="text-text-secondary">
                    {clashResult.noExamCourses.map((c) => c.code).join(', ')}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* 7-Day x 3-Slot Exam Timetable */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-text-primary tracking-tight">
                7-Day Exam Template ({examType === 'mid' ? 'Mid Exam' : 'Final Exam'})
              </h3>
              <span className="text-xs text-text-muted">
                Day 1–Day 7 only · Official calendar dates &amp; weekdays not yet assigned
              </span>
            </div>

            <div className="overflow-x-auto border border-app-border rounded-card">
              <table className="w-full min-w-[740px] border-collapse text-left">
                <thead>
                  <tr className="bg-subtle border-b border-app-border">
                    <th className="p-2.5 text-xs font-semibold uppercase tracking-wider text-text-muted w-[140px]">
                      Slot ({useFridaySchedule ? 'Friday' : 'Regular'})
                    </th>
                    {SPRING27_DAYS.map((day) => {
                      const hasClash = dayHasActualClash.has(day);
                      const hasPotential = !hasClash && dayHasPotentialClash.has(day);
                      const hasSameDay = !hasClash && !hasPotential && dayHasSameDayWarning.has(day);
                      return (
                        <th
                          key={day}
                          className={`p-2.5 text-xs font-semibold text-center border-l border-app-border tabular-nums ${
                            hasClash
                              ? 'bg-red-50 text-red-800'
                              : hasPotential || hasSameDay
                                ? 'bg-amber-50 text-amber-800'
                                : 'text-text-primary'
                          }`}
                        >
                          <div>Day {day}</div>
                          {hasClash && (
                            <div className="text-[11px] font-semibold text-red-600">Clash</div>
                          )}
                          {hasPotential && (
                            <div className="text-[11px] font-semibold text-amber-700">
                              Potential clash
                            </div>
                          )}
                          {hasSameDay && (
                            <div className="text-[11px] font-semibold text-amber-700">
                              Same-day
                            </div>
                          )}
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {SPRING27_SLOTS.map((slot) => {
                    const slotMeta =
                      SLOT_TIMES[useFridaySchedule ? 'friday' : 'regular'][slot];
                    return (
                      <tr key={slot} className="border-b last:border-b-0 border-app-border">
                        <td className="p-2.5 bg-page/70 align-top">
                          <div className="text-xs font-semibold text-text-primary">
                            {slotMeta.label}
                          </div>
                          <div className="text-[11px] text-text-muted tabular-nums">
                            {slotMeta.timeRange}
                          </div>
                          {slot === 'T3' && useFridaySchedule && (
                            <div className="text-[11px] text-text-muted">(Unchanged)</div>
                          )}
                        </td>
                        {SPRING27_DAYS.map((day) => {
                          const cellCourses = timetableMatrix[day][slot];
                          const confirmedCount = cellCourses.filter(
                            (c) => c.examScheduleConfirmed !== false
                          ).length;
                          const isConfirmedCellClash = cellCourses.length >= 2 && confirmedCount === cellCourses.length;
                          const isPotentialCellClash = cellCourses.length >= 2 && !isConfirmedCellClash;
                          return (
                            <td
                              key={`${day}-${slot}`}
                              className={`p-2 border-l border-app-border align-top min-w-[92px] ${
                                isConfirmedCellClash
                                  ? 'bg-red-50/80'
                                  : isPotentialCellClash
                                    ? 'bg-amber-50/80'
                                    : 'bg-surface'
                              }`}
                            >
                              {cellCourses.length === 0 ? (
                                <span className="text-[11px] text-text-muted/50 block text-center py-2">
                                  —
                                </span>
                              ) : (
                                <div className="space-y-1.5">
                                  {cellCourses.map((c) => (
                                    <div
                                      key={c.code}
                                      className={`px-2 py-1.5 rounded-btn border text-[11px] ${
                                        isConfirmedCellClash
                                          ? 'bg-red-100 border-red-300 text-red-900'
                                          : isPotentialCellClash || c.examScheduleConfirmed === false
                                            ? 'bg-amber-50 border-amber-300 border-dashed text-amber-900'
                                            : 'bg-orange-50 border-orange-200 text-orange-900'
                                      }`}
                                    >
                                      <div className="font-semibold leading-tight">
                                        {c.code}
                                      </div>
                                      <div className="text-[11px] leading-tight line-clamp-2 opacity-90">
                                        {c.title}
                                      </div>
                                      {c.examScheduleConfirmed === false && (
                                        <div className="text-[11px] leading-tight font-medium text-amber-800 mt-0.5">
                                          Fall 2026 (unconfirmed)
                                        </div>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
