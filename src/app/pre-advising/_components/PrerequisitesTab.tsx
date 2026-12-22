'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  PrerequisiteRelation,
  Spring27Course,
  compareCourseCodes,
  searchSpring27Courses,
} from '../../../lib/preAdvising';
import { AlertTriangle, ArrowRight, Check, GitBranch, Plus, Search, X } from 'lucide-react';

interface PrerequisitesTabProps {
  allCourses: Spring27Course[];
  relations: Map<string, PrerequisiteRelation>;
  focusedCode?: string | null;
  selectedCodes?: string[];
  onAddCourse?: (code: string) => void;
  onRemoveCourse?: (code: string) => void;
}

interface ClickableCourseCardProps {
  code: string;
  title: string | null;
  isWarning?: boolean;
  onNavigate: (code: string) => void;
}

function ClickableCourseCard({
  code,
  title,
  isWarning = false,
  onNavigate,
}: ClickableCourseCardProps) {
  return (
    <button
      type="button"
      onClick={() => onNavigate(code)}
      className={`w-full min-h-[44px] px-3 py-2 rounded-btn border text-left transition-colors flex flex-col justify-center gap-0.5 cursor-pointer group ${
        isWarning
          ? 'bg-amber-50 border-amber-300 hover:bg-amber-100/70'
          : 'bg-surface border-app-border hover:bg-orange-50/70 hover:border-orange-300'
      }`}
      title={title ? `${code} — ${title}` : code}
    >
      <span
        className={`text-xs font-bold leading-tight ${
          isWarning ? 'text-amber-900' : 'text-text-primary group-hover:text-orange-600'
        }`}
      >
        {code}
      </span>
      {title && (
        <span
          className={`text-[11px] font-medium leading-snug break-words ${
            isWarning ? 'text-amber-800' : 'text-text-secondary'
          }`}
        >
          {title}
        </span>
      )}
    </button>
  );
}

export function PrerequisitesTab({
  allCourses,
  relations,
  focusedCode,
  selectedCodes = [],
  onAddCourse,
  onRemoveCourse,
}: PrerequisitesTabProps) {
  const [query, setQuery] = useState(focusedCode || '');
  const sectionTopRef = useRef<HTMLElement | null>(null);
  const selectedSet = useMemo(() => new Set(selectedCodes), [selectedCodes]);

  const courseTitleByCode = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of allCourses) {
      map.set(c.code, c.title);
    }
    return map;
  }, [allCourses]);

  useEffect(() => {
    if (focusedCode) {
      setQuery(focusedCode);
    }
  }, [focusedCode]);

  const handleNavigateToCourse = (code: string) => {
    setQuery(code);
    sectionTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const directoryCourses = useMemo(() => {
    // Only courses covered in BSCSE offering PDF have prerequisite definitions;
    // keep offering courses first and search cleanly.
    const matches = searchSpring27Courses(allCourses, query).map((m) => m.course);
    if (!query.trim()) {
      return matches
        .filter((c) => c.inOfferingPdf || c.isHistoricalFallback)
        .sort((a, b) => compareCourseCodes(a.code, b.code));
    }
    return matches;
  }, [allCourses, query]);

  return (
    <section ref={sectionTopRef} className="space-y-4">
      <div className="rounded-card bg-surface border border-app-border shadow-2xs p-4 sm:p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-text-primary tracking-tight flex items-center gap-2">
              <GitBranch className="w-4 h-4 text-orange-500" />
              <span>Spring 2027 Prerequisite Directory</span>
            </h2>
            <p className="text-xs text-text-muted mt-0.5">
              Covers BSCSE courses from the Spring 2027 Offering PDF. BSDS prerequisites are not included in the source documents.
            </p>
          </div>
          <span className="text-xs text-text-muted shrink-0 tabular-nums">
            Showing <strong className="font-semibold text-text-primary">{directoryCourses.length}</strong> courses
          </span>
        </div>

        <div className="relative max-w-xl">
          <Search className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search course code, alias, or title to view prerequisites & unlocks..."
            className="w-full min-h-[44px] pl-9 pr-9 py-2 rounded-btn bg-page border border-app-border text-base sm:text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-orange-500/30"
            aria-label="Search prerequisite directory"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear prerequisite search"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-text-muted hover:text-text-primary"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {directoryCourses.length === 0 ? (
        <div className="rounded-card bg-surface border border-app-border p-8 text-center text-sm text-text-muted">
          No courses found for &ldquo;{query}&rdquo;.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {directoryCourses.map((course) => {
            const rel = relations.get(course.code);
            if (!rel) return null;

            return (
              <article
                key={course.code}
                className="rounded-card bg-surface border border-app-border shadow-2xs p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm sm:text-base font-bold text-text-primary">
                      {course.code}
                    </span>
                    <span className="text-sm font-medium text-text-secondary">
                      {course.title}
                    </span>
                    {course.credits !== null && (
                      <span className="px-2 py-0.5 rounded-chip bg-page border border-app-border text-xs font-medium text-text-secondary tabular-nums">
                        {course.credits} cr
                      </span>
                    )}
                    {course.recommendedTrimester && (
                      <span className="px-2 py-0.5 rounded-chip bg-orange-50 border border-orange-200 text-orange-600 text-xs font-semibold tabular-nums">
                        Trim {course.recommendedTrimester}
                      </span>
                    )}
                    {course.isHistoricalFallback && (
                      <span className="px-2 py-0.5 rounded-chip bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-semibold">
                        Not officially offered yet — based on Fall 2026 data
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {rel.hasSelfPrerequisite && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-chip bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-semibold">
                        <AlertTriangle className="w-3 h-3" />
                        Source PDF lists {course.code} as own prereq
                      </span>
                    )}

                    {onAddCourse && onRemoveCourse && (
                      <button
                        type="button"
                        onClick={() =>
                          selectedSet.has(course.code)
                            ? onRemoveCourse(course.code)
                            : onAddCourse(course.code)
                        }
                        className={`min-h-[36px] px-3 rounded-btn text-xs font-semibold inline-flex items-center gap-1 transition-colors ${
                          selectedSet.has(course.code)
                            ? 'bg-orange-500 hover:bg-orange-600 text-white'
                            : 'bg-surface hover:bg-orange-50 text-orange-600 border border-orange-200 hover:border-orange-300'
                        }`}
                      >
                        {selectedSet.has(course.code) ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>Added</span>
                          </>
                        ) : (
                          <>
                            <Plus className="w-3.5 h-3.5" />
                            <span>Add to plan</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>

                {course.prerequisiteCoverage === 'unavailable' ? (
                  <p className="text-xs text-text-muted bg-page px-3 py-2 rounded-btn border border-app-border">
                    Prerequisite data unavailable (course appears only on the Exam Template / BSDS track).
                  </p>
                ) : (
                  /* Three-column visual prerequisite relationship */
                  <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_auto_minmax(180px,220px)_auto_minmax(0,1fr)] items-center gap-2.5">
                    {/* Required Prerequisites */}
                    <div className="p-3 rounded-btn bg-page border border-app-border h-full flex flex-col justify-center">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-text-muted mb-2">
                        Requires
                      </div>
                      {rel.minCredits !== null ? (
                        <span className="inline-flex w-fit px-2.5 py-1 rounded-btn bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold tabular-nums">
                          Minimum {rel.minCredits} credits
                        </span>
                      ) : course.prerequisitesByMajor && course.prerequisitesByMajor.length > 0 ? (
                        <div className="space-y-2.5">
                          {course.prerequisitesByMajor.map((entry) => (
                            <div key={entry.major} className="space-y-1">
                              <div className="text-xs font-medium text-text-muted">
                                {entry.major}:
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-2">
                                {entry.courses.map((reqCode) => (
                                  <ClickableCourseCard
                                    key={reqCode}
                                    code={reqCode}
                                    title={courseTitleByCode.get(reqCode) ?? null}
                                    onNavigate={handleNavigateToCourse}
                                  />
                                ))}
                              </div>
                            </div>
                          ))}
                          {course.isHistoricalFallback && (
                            <p className="text-[11px] text-amber-800 font-medium">
                              Historical information (based on Fall 2026 data)
                            </p>
                          )}
                        </div>
                      ) : rel.requiredCourses.length === 0 ? (
                        <span className="text-xs text-text-muted">No prerequisite</span>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-2">
                          {rel.requiredCourses.map((req) => (
                            <ClickableCourseCard
                              key={req.code}
                              code={req.code}
                              title={req.course?.title ?? courseTitleByCode.get(req.code) ?? null}
                              isWarning={req.isSelfReference}
                              onNavigate={handleNavigateToCourse}
                            />
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="hidden lg:flex justify-center text-orange-500">
                      <ArrowRight className="w-4 h-4" />
                    </div>

                    {/* Current Course Node */}
                    <div className="p-3 rounded-btn bg-orange-50/70 border border-orange-300 text-center">
                      <div className="text-sm font-bold text-orange-600">
                        {course.code}
                      </div>
                      <div className="text-xs font-medium text-text-primary mt-0.5 break-words">
                        {course.title}
                      </div>
                    </div>

                    <div className="hidden lg:flex justify-center text-orange-500">
                      <ArrowRight className="w-4 h-4" />
                    </div>

                    {/* Direct Dependents (Unlocks) */}
                    <div className="p-3 rounded-btn bg-page border border-app-border h-full flex flex-col justify-center">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-text-muted mb-2 tabular-nums">
                        Directly Unlocks ({rel.directDependents.length})
                      </div>
                      {rel.directDependents.length === 0 ? (
                        <span className="text-xs text-text-muted">None listed</span>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-2">
                          {rel.directDependents.map((dep) => (
                            <ClickableCourseCard
                              key={dep.code}
                              code={dep.code}
                              title={courseTitleByCode.get(dep.code) ?? dep.title}
                              onNavigate={handleNavigateToCourse}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
