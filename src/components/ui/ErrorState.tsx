'use client';

import React from 'react';

interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
}

export function ErrorState({
  title = 'Terjadi kesalahan',
  message = 'Terjadi kesalahan. Coba lagi.',
  onRetry,
}: ErrorStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-20 px-4 text-center">
      <h3 className="text-base font-semibold text-neutral-200">{title}</h3>
      <p className="mt-1.5 text-sm text-neutral-400 max-w-md">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-5 inline-flex items-center space-x-2 px-4 py-2.5 rounded-full text-sm font-medium bg-canvas-card border border-canvas-border text-neutral-200 hover:bg-canvas-surface hover:border-accent/50 transition-colors min-h-[44px]"
        >
          <span>Coba lagi</span>
        </button>
      )}
    </div>
  );
}
