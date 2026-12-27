'use client';

import React from 'react';
import { Panel, useReactFlow, useViewport } from '@xyflow/react';
import { Minus, Plus } from 'lucide-react';

const BUTTON =
  'flex h-11 min-w-[44px] items-center justify-center rounded-full text-neutral-300 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-accent';

export function ZoomPill() {
  const { zoomIn, zoomOut, fitView } = useReactFlow();
  const { zoom } = useViewport();

  return (
    <Panel
      position="bottom-right"
      className="flex items-center rounded-full border border-canvas-border bg-canvas-surface"
    >
      <button type="button" aria-label="Perkecil" onClick={() => void zoomOut()} className={BUTTON}>
        <Minus className="h-4 w-4" />
      </button>
      <button
        type="button"
        aria-label="Tampilkan semua node"
        onClick={() => void fitView({ padding: 0.1, maxZoom: 1 })}
        className={`${BUTTON} w-14 text-sm font-medium tabular-nums`}
      >
        {Math.round(zoom * 100)}%
      </button>
      <button type="button" aria-label="Perbesar" onClick={() => void zoomIn()} className={BUTTON}>
        <Plus className="h-4 w-4" />
      </button>
    </Panel>
  );
}
