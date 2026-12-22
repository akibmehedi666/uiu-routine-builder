'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import spring27CoursesJson from '../../../data/spring27-courses.json';
import { PAGE_MAX_W } from '../../config/layout';
import { SiteFooter } from '../../components/SiteFooter';
import {
  Spring27CoursesDataset,
  Spring27ExamType,
  buildPrerequisiteRelations,
  detectPreAdvisingClashes,
  loadPreAdvisingState,
  savePreAdvisingState,
} from '../../lib/preAdvising';
import { CoursePlannerTab } from './_components/CoursePlannerTab';
import { CourseOfferingsTab } from './_components/CourseOfferingsTab';
import { PrerequisitesTab } from './_components/PrerequisitesTab';
import { ArrowRight, BookOpen, Calendar, GitBranch, Info } from 'lucide-react';

type ActiveTab = 'planner' | 'offerings' | 'prerequisites';

const dataset = spring27CoursesJson as unknown as Spring27CoursesDataset;
const allCourses = dataset.courses;

export default function PreAdvisingPage() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('planner');
  const [selectedCodes, setSelectedCodes] = useState<string[]>([]);
  const [examType, setExamType] = useState<Spring27ExamType>('mid');
  const [useFridaySchedule, setUseFridaySchedule] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [focusedPrereqCode, setFocusedPrereqCode] = useState<string | null>(null);

  useEffect(() => {
    const saved = loadPreAdvisingState();
    const validSet = new Set(allCourses.map((c) => c.code));
    setSelectedCodes(saved.selectedCodes.filter((code) => validSet.has(code)));
    setExamType(saved.examType);
    setUseFridaySchedule(saved.useFridaySchedule);
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    savePreAdvisingState({
      selectedCodes,
      examType,
      useFridaySchedule,
    });
  }, [hydrated, selectedCodes, examType, useFridaySchedule]);

  const selectedCourses = useMemo(() => {
    const byCode = new Map(allCourses.map((c) => [c.code, c]));
    return selectedCodes
      .map((code) => byCode.get(code))
      .filter((c): c is NonNullable<typeof c> => Boolean(c));
  }, [selectedCodes]);

  const clashResult = useMemo(
    () => detectPreAdvisingClashes(selectedCourses, examType),
    [selectedCourses, examType]
  );

  const prerequisiteRelations = useMemo(
    () => buildPrerequisiteRelations(allCourses),
    []
  );

  const handleAddCourse = (code: string) => {
    setSelectedCodes((prev) => (prev.includes(code) ? prev : [...prev, code]));
  };

  const handleRemoveCourse = (code: string) => {
    setSelectedCodes((prev) => prev.filter((c) => c !== code));
  };

  const handleClearAll = () => {
    setSelectedCodes([]);
  };

  const handleInspectPrereq = (code: string) => {
    setFocusedPrereqCode(code);
    setActiveTab('prerequisites');
  };

  return (
    <div className="min-h-[100dvh] flex flex-col bg-page text-text-primary">
      {/* Page Sub-Header matching /exams & /faculty */}
      <div className="border-b border-app-border bg-surface">
        <div className={`${PAGE_MAX_W} mx-auto px-4 sm:px-6 py-4 space-y-1.5`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-[28px] font-bold text-text-primary tracking-tight">
                Spring 2027 Pre-Advising Planner
              </h1>
              <span className="px-2.5 py-0.5 rounded-chip bg-orange-50 text-orange-600 border border-orange-200 text-xs font-bold tabular-nums">
                {dataset.counts.offeringDeduplicatedCourses} BSCSE · {dataset.counts.bsdsExamOnlyCourses} BSDS
              </span>
            </div>

            <Link
              href="/builder"
              className="text-xs font-semibold text-orange-600 hover:text-orange-600/80 inline-flex items-center gap-1 transition-colors"
            >
              <span>Fall 2026 Routine Builder</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <p className="text-sm text-text-secondary max-w-3xl">
            Select courses before registration, verify prerequisites, and check Mid &amp; Final exam slots for clashes.
          </p>
          <p className="text-xs text-text-muted">
            Course offerings and prerequisites cover <strong className="font-semibold text-text-secondary">BSCSE</strong> from the Offering PDF; exam slots cover <strong className="font-semibold text-text-secondary">BSCSE &amp; BSDS</strong> from the Revised Exam Template. Calendar dates are omitted until published.
          </p>
        </div>
      </div>

      <main className={`${PAGE_MAX_W} mx-auto w-full px-4 sm:px-6 py-5 flex-1 space-y-5`}>
        {/* Notice Banner */}
        <div className="px-3.5 py-2.5 rounded-card bg-orange-50/70 border border-orange-200 text-xs text-text-secondary flex items-start gap-2.5">
          <Info className="w-4 h-4 text-orange-500 shrink-0 mt-0.5" />
          <p>
            <strong className="font-semibold text-text-primary">Temporary Pre-Advising Scope:</strong> BSDS course offerings and prerequisites are not covered in the source documents. No login or student ID is required.
          </p>
        </div>

        {/* Tab Navigation */}
        <div
          role="tablist"
          aria-label="Spring 2027 Pre-Advising sections"
          className="inline-flex flex-wrap items-center p-1 rounded-card bg-surface border border-app-border shadow-2xs gap-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'planner'}
            onClick={() => setActiveTab('planner')}
            className={`min-h-[44px] sm:min-h-[38px] px-4 py-1.5 rounded-btn text-sm font-semibold inline-flex items-center gap-2 transition-colors ${
              activeTab === 'planner'
                ? 'bg-orange-500 text-white shadow-xs'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            <Calendar className="w-4 h-4" />
            <span>Course Planner</span>
            {selectedCodes.length > 0 && (
              <span
                className={`px-2 py-0.5 rounded-chip text-xs font-bold tabular-nums ${
                  activeTab === 'planner'
                    ? 'bg-white/25 text-white'
                    : 'bg-orange-50 text-orange-600 border border-orange-200'
                }`}
              >
                {selectedCodes.length}
              </span>
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'offerings'}
            onClick={() => setActiveTab('offerings')}
            className={`min-h-[44px] sm:min-h-[38px] px-4 py-1.5 rounded-btn text-sm font-semibold inline-flex items-center gap-2 transition-colors ${
              activeTab === 'offerings'
                ? 'bg-orange-500 text-white shadow-xs'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>Course Offerings</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'prerequisites'}
            onClick={() => setActiveTab('prerequisites')}
            className={`min-h-[44px] sm:min-h-[38px] px-4 py-1.5 rounded-btn text-sm font-semibold inline-flex items-center gap-2 transition-colors ${
              activeTab === 'prerequisites'
                ? 'bg-orange-500 text-white shadow-xs'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            <GitBranch className="w-4 h-4" />
            <span>Prerequisites</span>
          </button>
        </div>

        {/* Active Tab View */}
        {activeTab === 'planner' && (
          <CoursePlannerTab
            allCourses={allCourses}
            selectedCodes={selectedCodes}
            onAddCourse={handleAddCourse}
            onRemoveCourse={handleRemoveCourse}
            onClearAll={handleClearAll}
            examType={examType}
            onExamTypeChange={setExamType}
            useFridaySchedule={useFridaySchedule}
            onToggleFridaySchedule={setUseFridaySchedule}
            clashResult={clashResult}
            onSelectCourseForPrereqs={handleInspectPrereq}
          />
        )}

        {activeTab === 'offerings' && (
          <CourseOfferingsTab
            allCourses={allCourses}
            selectedCodes={selectedCodes}
            onAddCourse={handleAddCourse}
            onRemoveCourse={handleRemoveCourse}
          />
        )}

        {activeTab === 'prerequisites' && (
          <PrerequisitesTab
            allCourses={allCourses}
            relations={prerequisiteRelations}
            focusedCode={focusedPrereqCode}
            selectedCodes={selectedCodes}
            onAddCourse={handleAddCourse}
            onRemoveCourse={handleRemoveCourse}
          />
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
