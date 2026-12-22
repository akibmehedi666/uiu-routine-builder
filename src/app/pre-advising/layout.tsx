import type { Metadata } from 'next';
import React from 'react';

export const metadata: Metadata = {
  title: 'Spring 2027 Pre-Advising',
  description:
    'Temporary Spring 2027 Pre-Advising Planner for UIU: plan courses, inspect prerequisites, and check Mid & Final exam slot clashes.',
};

export default function PreAdvisingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
