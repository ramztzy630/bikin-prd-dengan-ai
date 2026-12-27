'use client';

import React, { memo, useContext } from 'react';
import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import { PhaseNamesContext } from './phase-names';
import { UNTITLED_NODE, type CanvasNode } from '@/lib/api/workflow';
import { TASK_STATUS_LABELS, taskStatus } from '@/lib/tasks';
import type { NodeType } from '@/lib/types/api';

export type WorkflowNodeData = CanvasNode['data'];

export const NODE_TYPE_LABELS: Record<NodeType, string> = {
  milestone: 'Tonggak',
  task: 'Tugas',
  decision: 'Keputusan',
  idea: 'Ide',
  document: 'Dokumen',
};

// Visible dot stays small; the pseudo-element widens the touch target.
const HANDLE_CLASS =
  "!w-3.5 !h-3.5 !border-2 !border-canvas-card after:absolute after:-inset-3 after:content-['']";

export const WorkflowNodeComponent = memo(function WorkflowNodeComponent(
  { data, selected }: NodeProps<Node<WorkflowNodeData>>
) {
  const phases = useContext(PhaseNamesContext);

  const status = taskStatus(data.extra);

  const phaseNumber =
    data.node_type === 'milestone' && data.phase
      ? [...phases.keys()].indexOf(data.phase) + 1
      : 0;

  return (
    <div
      className={`min-w-[220px] max-w-[280px] rounded-2xl bg-canvas-card border ${selected ? 'border-accent' : 'border-canvas-border'} p-3.5 shadow-lg shadow-black/40 text-left transition-shadow hover:shadow-xl focus:outline-none`}
    >
      <Handle
        type="target"
        position={Position.Top}
        className={`${HANDLE_CLASS} !bg-neutral-500`}
      />

      {/* Header: phase & type badge */}
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center space-x-1.5 min-w-0">
          {phaseNumber > 0 && (
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent text-[11px] font-medium text-neutral-950">
              {phaseNumber}
            </span>
          )}
          <span className="text-[10px] text-neutral-400 truncate">
            {NODE_TYPE_LABELS[data.node_type]}
            {data.node_type !== 'milestone' && status !== 'todo' && `, ${TASK_STATUS_LABELS[status].toLowerCase()}`}
          </span>
        </div>
        {data.phase && data.node_type !== 'milestone' && (
          <span className="text-[9px] px-2 py-0.5 rounded-full bg-neutral-800 text-accent border border-neutral-700 truncate max-w-[150px]">
            {phases.get(data.phase) ?? data.phase}
          </span>
        )}
      </div>

      {/* Title */}
      <h4 className="text-xs font-bold text-white leading-snug mb-1">
        {data.title.trim() || UNTITLED_NODE}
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
        className={`${HANDLE_CLASS} !bg-accent`}
      />
    </div>
  );
});
