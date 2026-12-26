import { createContext } from 'react';
import { PHASE_LABELS } from '@/lib/phases';
import type { CanvasNode } from '@/lib/api/workflow';

/** Phase key -> readable name. A phase is named by its milestone node. */
export function phaseNames(nodes: Array<Pick<CanvasNode, 'data'>>): Map<string, string> {
  const names = new Map<string, string>();
  for (const { data } of nodes) {
    if (!data.phase) continue;
    const milestoneTitle = data.node_type === 'milestone' ? data.title.trim() : '';
    if (milestoneTitle || !names.has(data.phase)) {
      names.set(data.phase, PHASE_LABELS[data.phase] ?? (milestoneTitle || data.phase));
    }
  }
  return names;
}

export const PhaseNamesContext = createContext<Map<string, string>>(new Map());
