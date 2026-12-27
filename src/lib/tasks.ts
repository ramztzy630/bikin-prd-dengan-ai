import type { WorkflowNode } from './types/api.ts';

export const TASK_STATUSES = ['todo', 'doing', 'done', 'failed'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  todo: 'Belum mulai',
  doing: 'Dikerjakan',
  done: 'Selesai',
  failed: 'Gagal',
};

/** The status lives in the node's `data`, so the canvas and the board share it. */
export function taskStatus(data: Record<string, unknown> | undefined): TaskStatus {
  const status = data?.status;
  return TASK_STATUSES.includes(status as TaskStatus) ? (status as TaskStatus) : 'todo';
}

/** Milestones name the phases; every other node is work to do. */
export function taskNodes(nodes: WorkflowNode[]): WorkflowNode[] {
  return nodes.filter((node) => node.node_type !== 'milestone');
}
