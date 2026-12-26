'use client';

import React, { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { PHASE_LABELS } from '@/lib/phases';
import type { NodeType } from '@/lib/types/api';

export interface WorkflowNodeData {
  title: string;
  description: string | null;
  phase: string | null;
  node_type: NodeType;
  node_key: string;
  [key: string]: unknown;
}

const TYPE_CONFIG: Record<
  NodeType,
  { label: string; borderClass: string }
> = {
  milestone: {
    label: 'Tonggak',
    borderClass: 'border-canvas-border',
  },
  task: {
    label: 'Tugas',
    borderClass: 'border-canvas-border',
  },
  decision: {
    label: 'Keputusan',
    borderClass: 'border-canvas-border',
  },
  idea: {
    label: 'Ide',
    borderClass: 'border-canvas-border',
  },
  document: {
    label: 'Dokumen',
    borderClass: 'border-canvas-border',
  },
};

export const WorkflowNodeComponent = memo(function WorkflowNodeComponent(
  props: NodeProps
) {
  const data = props.data as unknown as WorkflowNodeData;
  const config = TYPE_CONFIG[data.node_type] ?? TYPE_CONFIG.task;

  return (
    <div
      className={`min-w-[220px] max-w-[280px] rounded-lg bg-canvas-card border ${config.borderClass} p-3.5 shadow-lg shadow-black/40 text-left transition-shadow hover:shadow-xl focus:outline-none`}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!w-3 !h-3 !bg-neutral-500 !border-2 !border-canvas-card hover:!bg-accent transition-colors"
      />

      {/* Header: phase & type badge */}
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center space-x-1.5 min-w-0">
          <span className="text-[10px] text-neutral-400 truncate">
            {config.label}
          </span>
        </div>
        {data.phase && (
          <span className="text-[9px] px-1.5 py-0.5 rounded bg-neutral-800 text-accent border border-neutral-700 shrink-0">
            {PHASE_LABELS[data.phase] ?? data.phase}
          </span>
        )}
      </div>

      {/* Title */}
      <h4 className="text-xs font-bold text-white leading-snug mb-1">
        {data.title}
      </h4>

      {/* Description */}
      {data.description && (
        <p className="text-[11px] text-neutral-400 leading-normal line-clamp-3">
          {data.description}
        </p>
      )}

      <Handle
        type="source"
        position={Position.Bottom}
        className="!w-3 !h-3 !bg-accent !border-2 !border-canvas-card hover:!brightness-110 transition-colors"
      />
    </div>
  );
});
