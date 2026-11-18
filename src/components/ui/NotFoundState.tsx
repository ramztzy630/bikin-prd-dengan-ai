'use client';

import React from 'react';
import Link from 'next/link';
import { FileQuestion, ArrowLeft } from 'lucide-react';

interface NotFoundStateProps {
  title?: string;
  message?: string;
  backHref?: string;
  backLabel?: string;
}

export function NotFoundState({
  title = 'Not found',
  message = 'The resource you are looking for does not exist or you do not have access.',
  backHref = '/dashboard',
  backLabel = 'Back to dashboard',
}: NotFoundStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-20 px-4 text-center">
      <div className="w-14 h-14 rounded-xl bg-slate-800 border border-canvas-border flex items-center justify-center mb-4">
        <FileQuestion className="w-7 h-7 text-slate-500" />
      </div>
      <h3 className="text-base font-semibold text-slate-200">{title}</h3>
      <p className="mt-1.5 text-sm text-slate-400 max-w-md">{message}</p>
      <Link
        href={backHref}
        className="mt-5 inline-flex items-center space-x-2 px-4 py-2.5 rounded-lg text-sm font-medium bg-canvas-card border border-canvas-border text-slate-200 hover:bg-canvas-surface hover:border-brand-orange/50 transition-colors min-h-[44px]"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>{backLabel}</span>
      </Link>
    </div>
  );
}
