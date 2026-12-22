'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, Calendar, Clock } from 'lucide-react';

interface Spring2027ComingSoonProps {
  onSwitchToFall2026: () => void;
}

export function Spring2027ComingSoon({
  onSwitchToFall2026,
}: Spring2027ComingSoonProps) {
  return (
    <div className="max-w-2xl mx-auto py-8 sm:py-12">
      <section className="rounded-card bg-surface border border-app-border shadow-warm p-6 sm:p-8 text-center space-y-5">
        <div className="w-12 h-12 mx-auto rounded-xl bg-orange-50 border border-orange-200 flex items-center justify-center text-orange-500 shadow-2xs">
          <Calendar className="w-6 h-6" />
        </div>

        <div className="space-y-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-chip bg-orange-50 text-orange-600 border border-orange-200 text-xs font-semibold">
            <Clock className="w-3.5 h-3.5" />
            <span>Spring 2027 · Coming soon</span>
          </span>

          <h2 className="text-[24px] sm:text-[28px] font-bold text-text-primary tracking-tight">
            Spring 2027 routine coming soon
          </h2>

          <p className="text-sm text-text-secondary max-w-lg mx-auto leading-relaxed">
            The official Spring 2027 class routine and section timings have not been published by UIU yet, so routine generation is not available for Spring 2027 yet.
          </p>
          <p className="text-xs text-text-muted max-w-md mx-auto">
            You can prepare your course list, check prerequisites, and inspect Mid &amp; Final exam clashes right now using Pre-Advising.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-1">
          <Link
            href="/pre-advising"
            className="min-h-[44px] px-5 py-2.5 rounded-btn bg-orange-500 hover:bg-orange-600 text-white font-semibold text-sm shadow-xs inline-flex items-center justify-center gap-2 transition-colors"
          >
            <span>Go to Pre-Advising</span>
            <ArrowRight className="w-4 h-4" />
          </Link>

          <button
            type="button"
            onClick={onSwitchToFall2026}
            className="min-h-[44px] px-4 py-2.5 rounded-btn bg-page hover:bg-subtle text-text-secondary hover:text-text-primary border border-app-border font-semibold text-sm inline-flex items-center justify-center transition-colors cursor-pointer"
          >
            View Fall 2026 Builder (Previous trimester)
          </button>
        </div>
      </section>
    </div>
  );
}
