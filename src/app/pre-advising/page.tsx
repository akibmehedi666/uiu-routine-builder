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
    <div className="min-h-screen bg-page text-text-primary flex flex-col">
      <main className={`${PAGE_MAX_W} mx-auto w-full px-4 sm:px-6 py-6 sm:py-8 flex-1 space-y-6`}>
        {/* Header */}
        <header className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-1 rounded-chip bg-orange-50 text-orange-700 border border-orange-200 text-xs font-semibold">
                Spring 2027 · Temporary Pre-Advising
              </span>
              <span className="px-2.5 py-1 rounded-chip bg-surface text-text-secondary border border-app-border text-xs font-medium">
                {dataset.counts.offeringDeduplicatedCourses} BSCSE offerings ·{' '}
                {dataset.counts.bsdsExamOnlyCourses} BSDS template-only
              </span>
            </div>

            <Link
              href="/builder"
              className="text-xs font-semibold text-orange-600 hover:text-orange-700 inline-flex items-center gap-1"
            >
              <span>Looking for Fall 2026 Routine Builder?</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div>
            <h1 className="text-[28px] font-bold text-text-primary tracking-tight">
              Spring 2027 Pre-Advising Planner
            </h1>
            <p className="text-sm text-text-secondary mt-1 max-w-3xl">
              Select courses before registration, verify prerequisites, and check Mid &amp; Final exam slots for clashes using the Spring 2027 BSCSE Course Offering and Revised Exam Template.
            </p>
          </div>

          {/* Scope & Data Coverage Disclaimer */}
          <div className="p-3 rounded-lg bg-orange-50/70 border border-orange-200 text-xs text-text-secondary flex items-start gap-2.5">
            <Info className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p>
                <strong className="text-text-primary">Data scope:</strong> Course offerings and prerequisites come from the{' '}
                <strong className="text-text-primary">BSCSE</strong> offering PDF; exam slots &amp; applicability follow the{' '}
                <strong className="text-text-primary">Revised Exam Template</strong> (BSCSE + BSDS). BSDS offerings and prerequisites are not covered in the source documents.
              </p>
              <p className="text-[11px] text-text-muted">
                No login or student ID is required. Calendar dates/weekdays are intentionally omitted until the official dated Spring 2027 exam notice is released.
              </p>
            </div>
          </div>
        </header>

        {/* Tab Navigation */}
        <div
          role="tablist"
          aria-label="Spring 2027 Pre-Advising sections"
          className="flex flex-wrap items-center gap-2 border-b border-app-border pb-3"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'planner'}
            onClick={() => setActiveTab('planner')}
            className={`min-h-[44px] px-4 py-2 rounded-btn text-sm font-semibold inline-flex items-center gap-2 transition-colors ${
              activeTab === 'planner'
                ? 'bg-orange-500 text-white shadow-2xs'
                : 'bg-surface text-text-secondary hover:text-text-primary border border-app-border hover:border-orange-300'
            }`}
          >
            <Calendar className="w-4 h-4" />
            <span>Course Planner</span>
            {selectedCodes.length > 0 && (
              <span
                className={`px-1.5 py-0.5 rounded-full text-[11px] font-bold font-mono ${
                  activeTab === 'planner'
                    ? 'bg-white/20 text-white'
                    : 'bg-orange-50 text-orange-700 border border-orange-200'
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
            className={`min-h-[44px] px-4 py-2 rounded-btn text-sm font-semibold inline-flex items-center gap-2 transition-colors ${
              activeTab === 'offerings'
                ? 'bg-orange-500 text-white shadow-2xs'
                : 'bg-surface text-text-secondary hover:text-text-primary border border-app-border hover:border-orange-300'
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
            className={`min-h-[44px] px-4 py-2 rounded-btn text-sm font-semibold inline-flex items-center gap-2 transition-colors ${
              activeTab === 'prerequisites'
                ? 'bg-orange-500 text-white shadow-2xs'
                : 'bg-surface text-text-secondary hover:text-text-primary border border-app-border hover:border-orange-300'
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
          />
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
