'use client';

import React from 'react';
import { STARTERS, type StarterTemplate } from '@/lib/templates';

export function StarterGrid({ onOpen }: { onOpen: (starter: StarterTemplate) => void }) {
  return (
    <section aria-labelledby="starter-grid-title" className="space-y-4">
      <h2 id="starter-grid-title" className="text-center text-lg font-medium text-white">
        Template siap pakai
      </h2>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {STARTERS.map((starter) => (
          <button
            key={starter.id}
            type="button"
            onClick={() => onOpen(starter)}
            className="flex min-w-0 flex-col rounded-3xl border border-canvas-border bg-canvas-surface p-4 text-left transition-colors hover:border-neutral-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <span className="font-medium text-white">{starter.name}</span>
            <span className="mt-1 text-sm text-neutral-400">{starter.summary}</span>
            <span className="mt-auto pt-4 text-xs text-neutral-500">{starter.stack.join(', ')}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
