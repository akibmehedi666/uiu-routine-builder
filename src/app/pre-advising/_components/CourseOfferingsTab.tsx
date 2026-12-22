'use client';

import React, { useMemo, useState } from 'react';
import {
  Spring27Course,
  Spring27ExamApplicability,
  Spring27Program,
  compareCourseCodes,
  filterSpring27Courses,
} from '../../../lib/preAdvising';
import { Check, Plus, RotateCcw, Search, X } from 'lucide-react';

interface CourseOfferingsTabProps {
  allCourses: Spring27Course[];
  selectedCodes: string[];
  onAddCourse: (code: string) => void;
  onRemoveCourse: (code: string) => void;
}

function renderApplicabilityBadge(course: Spring27Course) {
  if (course.examScheduleConfirmed === false) {
    return (
      <span className="px-2 py-0.5 rounded-chip bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-semibold whitespace-nowrap">
        Historical (unconfirmed)
      </span>
    );
  }
  switch (course.examApplicability) {
    case 'mid-and-final':
      return (
        <span className="px-2 py-0.5 rounded-chip bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-semibold whitespace-nowrap">
          Mid &amp; Final
        </span>
      );
    case 'final-only':
      return (
        <span className="px-2 py-0.5 rounded-chip bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-semibold whitespace-nowrap">
          Final only
        </span>
      );
    case 'na':
      return (
        <span className="px-2 py-0.5 rounded-chip bg-slate-100 border border-slate-200 text-text-muted text-[11px] font-medium whitespace-nowrap">
          N/A
        </span>
      );
    default:
      return (
        <span className="px-2 py-0.5 rounded-chip bg-slate-100 border border-slate-300 text-text-secondary text-[11px] font-medium whitespace-nowrap">
          Unknown
        </span>
      );
  }
}

export function CourseOfferingsTab({
  allCourses,
  selectedCodes,
  onAddCourse,
  onRemoveCourse,
}: CourseOfferingsTabProps) {
  const [query, setQuery] = useState('');
  const [trimester, setTrimester] = useState<number | 'all'>('all');
  const [category, setCategory] = useState<string>('all');
  const [major, setMajor] = useState<string>('all');
  const [program, setProgram] = useState<Spring27Program | 'all'>('all');
  const [applicability, setApplicability] = useState<Spring27ExamApplicability | 'all'>('all');

  const selectedSet = useMemo(() => new Set(selectedCodes), [selectedCodes]);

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

  const rows = useMemo(() => {
    const filtered = filterSpring27Courses(allCourses, {
      query,
      trimester,
      category,
      major,
      program,
    }).filter(({ course }) =>
      applicability === 'all' ? true : course.examApplicability === applicability
    );

    if (!query.trim()) {
      return [...filtered].sort((a, b) => {
        if (a.course.inOfferingPdf !== b.course.inOfferingPdf) {
          return a.course.inOfferingPdf ? -1 : 1;
        }
        return compareCourseCodes(a.course.code, b.course.code);
      });
    }
    return filtered;
  }, [allCourses, query, trimester, category, major, program, applicability]);

  const resetFilters = () => {
    setQuery('');
    setTrimester('all');
    setCategory('all');
    setMajor('all');
    setProgram('all');
    setApplicability('all');
  };

  return (
    <section className="rounded-card bg-surface border border-app-border shadow-2xs p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-text-primary tracking-tight">
            Spring 2027 Course Offerings
          </h2>
          <p className="text-xs text-text-muted">
            Deduplicated across elective majors while preserving all major &amp; category tags. Exam Day/Slot reflects the Revised Exam Template.
          </p>
        </div>
        <button
          type="button"
          onClick={resetFilters}
          className="self-start sm:self-auto text-xs font-medium text-orange-600 hover:text-orange-700 inline-flex items-center gap-1 min-h-[36px] px-2.5 rounded-btn hover:bg-orange-50"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset filters
        </button>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
        <div className="sm:col-span-2 relative">
          <Search className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by code, alias (e.g. CSI 309), or title..."
            className="w-full min-h-[44px] pl-9 pr-9 py-2 rounded-btn bg-page border border-app-border text-base sm:text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-orange-500/30"
            aria-label="Search course offerings"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear offerings search"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-text-muted hover:text-text-primary"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <select
          value={trimester === 'all' ? 'all' : String(trimester)}
          onChange={(e) =>
            setTrimester(e.target.value === 'all' ? 'all' : Number(e.target.value))
          }
          aria-label="Filter by trimester"
          className="min-h-[44px] px-2.5 py-1.5 rounded-btn bg-page border border-app-border text-base sm:text-xs font-medium text-text-primary"
        >
          <option value="all">All Trimesters</option>
          {trimesters.map((t) => (
            <option key={t} value={t}>
              Trimester {t}
            </option>
          ))}
        </select>

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          aria-label="Filter by category"
          className="min-h-[44px] px-2.5 py-1.5 rounded-btn bg-page border border-app-border text-base sm:text-xs font-medium text-text-primary"
        >
          <option value="all">All Categories</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        <select
          value={major}
          onChange={(e) => setMajor(e.target.value)}
          aria-label="Filter by major"
          className="min-h-[44px] px-2.5 py-1.5 rounded-btn bg-page border border-app-border text-base sm:text-xs font-medium text-text-primary"
        >
          <option value="all">All Majors</option>
          {majors.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>

        <div className="grid grid-cols-2 gap-2">
          <select
            value={program}
            onChange={(e) => setProgram(e.target.value as Spring27Program | 'all')}
            aria-label="Filter by program"
            className="min-h-[44px] px-2 py-1.5 rounded-btn bg-page border border-app-border text-base sm:text-xs font-medium text-text-primary"
          >
            <option value="all">All Prog</option>
            <option value="BSCSE">BSCSE</option>
            <option value="BSDS">BSDS</option>
          </select>

          <select
            value={applicability}
            onChange={(e) =>
              setApplicability(e.target.value as Spring27ExamApplicability | 'all')
            }
            aria-label="Filter by exam applicability"
            className="min-h-[44px] px-2 py-1.5 rounded-btn bg-page border border-app-border text-base sm:text-xs font-medium text-text-primary"
          >
            <option value="all">All Exam</option>
            <option value="mid-and-final">Mid &amp; Final</option>
            <option value="final-only">Final only</option>
            <option value="na">N/A</option>
            <option value="unknown">Unknown</option>
          </select>
        </div>
      </div>

      <p className="text-xs text-text-muted tabular-nums">
        Showing <strong className="font-semibold text-text-primary">{rows.length}</strong> deduplicated course entries
      </p>

      {/* Offerings Table (matches /exams List View typography) */}
      <div className="overflow-x-auto border border-app-border rounded-card">
        <table className="w-full min-w-[920px] border-collapse text-left text-sm">
          <thead>
            <tr className="bg-subtle border-b border-app-border text-xs uppercase tracking-wider text-text-muted">
              <th className="py-3 px-3.5 font-semibold whitespace-nowrap">Course Code</th>
              <th className="py-3 px-3.5 font-semibold">Title</th>
              <th className="py-3 px-3.5 font-semibold whitespace-nowrap">Cr</th>
              <th className="py-3 px-3.5 font-semibold whitespace-nowrap">Trimester</th>
              <th className="py-3 px-3.5 font-semibold whitespace-nowrap">Category / Major</th>
              <th className="py-3 px-3.5 font-semibold whitespace-nowrap">Prerequisites</th>
              <th className="py-3 px-3.5 font-semibold whitespace-nowrap">Exam Day</th>
              <th className="py-3 px-3.5 font-semibold whitespace-nowrap">Exam Slot</th>
              <th className="py-3 px-3.5 font-semibold whitespace-nowrap">Applicability</th>
              <th className="py-3 px-3.5 font-semibold text-right whitespace-nowrap">Planner</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-app-border text-[13px]">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={10} className="p-8 text-center text-text-muted text-sm">
                  No courses match your filters.
                </td>
              </tr>
            ) : (
              rows.map(({ course }) => {
                const isSelected = selectedSet.has(course.code);
                return (
                  <tr
                    key={course.code}
                    className={`hover:bg-subtle/50 transition-colors ${
                      isSelected ? 'bg-orange-50/40' : ''
                    }`}
                  >
                    <td className="py-3 px-3.5 align-top whitespace-nowrap">
                      <div className="font-semibold text-text-primary">
                        {course.code}
                      </div>
                      {course.aliases.length > 0 && (
                        <div className="text-xs text-text-muted">
                          Alias: {course.aliases.join(', ')}
                        </div>
                      )}
                      <div className="text-[11px] text-text-muted">
                        {course.programs.join(' / ')}
                      </div>
                    </td>

                    <td className="py-3 px-3.5 align-top min-w-[180px]">
                      <div className="font-medium text-text-primary">{course.title}</div>
                      {course.isHistoricalFallback && (
                        <span className="inline-block mt-1 px-1.5 py-0.5 rounded-chip bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-semibold">
                          Not officially offered yet — based on Fall 2026 data
                        </span>
                      )}
                      {course.isRecommendedGed && (
                        <span className="inline-block mt-1 px-1.5 py-0.5 rounded-chip bg-orange-50 border border-orange-200 text-orange-600 text-[11px] font-semibold">
                          CSE Recommended GED
                        </span>
                      )}
                      {course.alternativeTrimester && (
                        <span className="inline-block mt-1 px-1.5 py-0.5 rounded-chip bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-semibold">
                          Alternative Trimester note
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-3.5 align-top whitespace-nowrap font-medium text-text-primary tabular-nums">
                      {course.credits !== null ? course.credits : '—'}
                    </td>

                    <td className="py-3 px-3.5 align-top whitespace-nowrap text-text-secondary tabular-nums">
                      {course.offeredTrimesters.length === 0
                        ? '—'
                        : course.offeredTrimesters.length === 1
                          ? `Trim ${course.offeredTrimesters[0]}`
                          : `Trim ${course.offeredTrimesters[0]}–${course.offeredTrimesters[course.offeredTrimesters.length - 1]}`}
                    </td>

                    <td className="py-3 px-3.5 align-top min-w-[160px] space-y-1">
                      <div className="flex flex-wrap gap-1">
                        {course.categories.map((cat) => (
                          <span
                            key={cat}
                            className="px-1.5 py-0.5 rounded bg-page border border-app-border text-[11px] font-medium text-text-primary"
                          >
                            {cat}
                          </span>
                        ))}
                      </div>
                      {course.majors.length > 0 && (
                        <div className="text-xs text-text-muted leading-snug">
                          {course.majors.join(' · ')}
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-3.5 align-top min-w-[150px]">
                      {course.prerequisiteCoverage === 'unavailable' ? (
                        <span className="text-xs text-text-muted">
                          Unavailable (no offering PDF coverage)
                        </span>
                      ) : course.prerequisitesByMajor && course.prerequisitesByMajor.length > 0 ? (
                        <div className="space-y-1">
                          {course.prerequisitesByMajor.map((entry) => (
                            <div key={entry.major} className="text-xs">
                              <span className="text-text-muted">{entry.major}: </span>
                              <span className="font-medium text-text-primary">
                                {entry.courses.join(', ')}
                              </span>
                            </div>
                          ))}
                          {course.isHistoricalFallback && (
                            <div className="text-[11px] text-amber-800 font-medium">
                              Historical prerequisites (Fall 2026)
                            </div>
                          )}
                        </div>
                      ) : course.minCredits !== null ? (
                        <span className="font-medium text-text-primary tabular-nums">
                          Min {course.minCredits} credits
                        </span>
                      ) : course.prerequisiteCourses.length > 0 ? (
                        <div className="space-y-0.5">
                          <span className="font-medium text-text-primary">
                            {course.prerequisiteCourses.join(', ')}
                          </span>
                          {course.discrepancies.includes('self-prerequisite-in-pdf') && (
                            <div className="text-[11px] text-amber-800 font-medium">
                              Self-prereq in PDF
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-text-muted">None</span>
                      )}
                    </td>

                    <td className="py-3 px-3.5 align-top whitespace-nowrap font-medium text-text-primary tabular-nums">
                      {course.examDay ? `Day ${course.examDay}` : course.examApplicability === 'na' ? 'N/A' : '—'}
                    </td>

                    <td className="py-3 px-3.5 align-top whitespace-nowrap font-medium text-text-primary tabular-nums">
                      {course.examSlot || (course.examApplicability === 'na' ? 'N/A' : '—')}
                    </td>

                    <td className="py-3 px-3.5 align-top">
                      {renderApplicabilityBadge(course)}
                    </td>

                    <td className="py-3 px-3.5 align-top text-right">
                      <button
                        type="button"
                        onClick={() =>
                          isSelected ? onRemoveCourse(course.code) : onAddCourse(course.code)
                        }
                        className={`min-h-[36px] px-3 rounded-btn text-xs font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap ${
                          isSelected
                            ? 'bg-orange-500 hover:bg-orange-600 text-white'
                            : 'bg-surface hover:bg-orange-50 text-orange-600 border border-orange-200 hover:border-orange-300'
                        }`}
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
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
