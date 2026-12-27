'use client';

import React from 'react';
import Link from 'next/link';

interface NotFoundStateProps {
  title?: string;
  message?: string;
  backHref?: string;
  backLabel?: string;
}

export function NotFoundState({
  title = 'Tidak ditemukan',
  message = 'Halaman yang kamu cari tidak ada atau kamu tidak punya akses.',
  backHref = '/dashboard',
  backLabel = 'Kembali ke dashboard',
}: NotFoundStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-20 px-4 text-center">
      <h3 className="text-base font-semibold text-neutral-200">{title}</h3>
      <p className="mt-1.5 text-sm text-neutral-400 max-w-md">{message}</p>
      <Link
        href={backHref}
        className="mt-5 inline-flex items-center space-x-2 px-4 py-2.5 rounded-full text-sm font-medium bg-canvas-card border border-canvas-border text-neutral-200 hover:bg-canvas-surface hover:border-accent/50 transition-colors min-h-[44px]"
      >
        <span>{backLabel}</span>
      </Link>
    </div>
  );
}
