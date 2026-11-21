'use client';

import React, { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import {
  Lightbulb,
  HelpCircle,
  CheckSquare,
  FileText,
  Flag
} from 'lucide-react';
import type { NodeType } from '@/lib/types/api';

export interface WorkflowNodeData {
  title: string;
  description: string | null;
  phase: string | null;
  node_type: NodeType;
  node_key: string;
  [key: string]: unknown;
}

const PHASE_LABELS: Record<string, string> = {
  foundation: 'Fondasi',
  marketplace: 'Lokapasar',
  payments: 'Pembayaran',
};

const TYPE_CONFIG: Record<
  NodeType,
  { label: string; icon: React.ElementType; badgeClass: string; borderClass: string }
> = {
  milestone: {
    label: 'Tonggak',
    icon: Flag,
    badgeClass: 'bg-brand-orange-muted text-brand-orange border-brand-orange/40',
    borderClass: 'border-brand-orange/40',
  },
  task: {
    label: 'Tugas',
    icon: CheckSquare,
    badgeClass: 'bg-sky-500/15 text-sky-400 border-sky-500/30',
    borderClass: 'border-canvas-border',
  },
  decision: {
    label: 'Keputusan',
    icon: HelpCircle,
    badgeClass: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    borderClass: 'border-amber-500/30',
  },
  idea: {
    label: 'Ide',
    icon: Lightbulb,
    badgeClass: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    borderClass: 'border-emerald-500/30',
  },
  document: {
    label: 'Dokumen',
    icon: FileText,
    badgeClass: 'bg-purple-500/15 text-purple-400 border-purple-500/30',
    borderClass: 'border-purple-500/30',
  },
};

export const WorkflowNodeComponent = memo(function WorkflowNodeComponent(
  props: NodeProps
) {
  const data = props.data as unknown as WorkflowNodeData;
  const config = TYPE_CONFIG[data.node_type] ?? TYPE_CONFIG.task;
  const Icon = config.icon;

  return (
    <div
      className={`min-w-[220px] max-w-[280px] rounded-lg bg-canvas-card border ${config.borderClass} p-3.5 shadow-lg shadow-black/40 text-left transition-shadow hover:shadow-xl focus:outline-none`}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!w-3 !h-3 !bg-slate-500 !border-2 !border-canvas-card hover:!bg-brand-orange transition-colors"
      />

      {/* Header: phase & type badge */}
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center space-x-1.5 min-w-0">
          <Icon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider truncate">
            {config.label}
          </span>
        </div>
        {data.phase && (
          <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-brand-orange border border-slate-700 shrink-0">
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
        <p className="text-[11px] text-slate-400 leading-normal line-clamp-3">
          {data.description}
        </p>
      )}

      {/* Key footer */}
      <div className="mt-2 pt-2 border-t border-canvas-border/60 flex items-center justify-between text-[9px] font-mono text-slate-500">
        <span className="truncate">{data.node_key}</span>
      </div>

      <Handle
        type="source"
        position={Position.Bottom}
        className="!w-3 !h-3 !bg-brand-orange !border-2 !border-canvas-card hover:!brightness-110 transition-colors"
      />
    </div>
  );
});
