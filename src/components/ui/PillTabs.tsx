'use client';

import React, { useEffect, useRef } from 'react';

interface PillTabsProps<K extends string> {
  tabs: ReadonlyArray<{ key: K; label: string; icon: React.ElementType }>;
  active: K;
  onSelect: (key: K) => void;
  label: string;
}

/** Rounded tab bar. Scrolls sideways when the tabs do not fit. */
export function PillTabs<K extends string>({
  tabs,
  active,
  onSelect,
  label,
}: PillTabsProps<K>) {
  const activeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [active]);

  return (
    <div
      role="tablist"
      aria-label={label}
      className="flex w-fit max-w-full overflow-x-auto rounded-full border border-canvas-border bg-canvas-muted p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {tabs.map(({ key, label: text, icon: Icon }) => {
        const selected = key === active;
        return (
          <button
            key={key}
            ref={selected ? activeRef : undefined}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onSelect(key)}
            className={`flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-full border px-4 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent ${
              selected
                ? 'border-canvas-border bg-canvas-bg text-white'
                : 'border-transparent text-neutral-400 hover:text-neutral-200'
            }`}
          >
            <Icon aria-hidden className="h-4 w-4" />
            {text}
          </button>
        );
      })}
    </div>
  );
}
