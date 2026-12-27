import React from 'react';

/** Folder-style tab that merges into the card right below it. */
export function FolderTab({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative z-10 -mb-px flex min-h-[44px] items-center gap-2 rounded-t-2xl border border-b-0 border-canvas-border bg-canvas-surface px-5 text-sm font-medium text-white">
      {children}
      {/* Curved join between the tab and the top edge of the card */}
      <span aria-hidden className="absolute bottom-0 left-full h-4 w-4 overflow-hidden">
        <span className="absolute inset-0 rounded-bl-2xl border-b border-l border-canvas-border shadow-[0_0_0_16px_#181817]" />
      </span>
    </div>
  );
}
