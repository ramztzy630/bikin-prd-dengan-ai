'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Columns3, List } from 'lucide-react';
import { ErrorState, LoadingState } from '@/components/ui';
import { phaseNames } from '@/components/workflow/phase-names';
import { ApiClientError } from '@/lib/api/client';
import { getWorkflow, updateTaskStatus } from '@/lib/api/workflow';
import {
  TASK_STATUS_LABELS,
  TASK_STATUSES,
  taskNodes,
  taskStatus,
  type TaskStatus,
} from '@/lib/tasks';
import { trackWorkflowWrite, workflowWritesSettled } from '@/lib/workflowWrites';
import type { WorkflowNode } from '@/lib/types/api';

const DOTS: Record<TaskStatus, string> = {
  todo: 'bg-neutral-500',
  doing: 'bg-amber-400',
  done: 'bg-emerald-400',
  failed: 'bg-red-400',
};

const VIEWS = [
  { key: 'board', label: 'Papan', icon: Columns3 },
  { key: 'list', label: 'Daftar', icon: List },
] as const;

interface TaskBoardProps {
  projectId: string;
  onGoToWorkflow: () => void;
  onNotFound: () => void;
}

export function TaskBoard({ projectId, onGoToWorkflow, onNotFound }: TaskBoardProps) {
  const [nodes, setNodes] = useState<WorkflowNode[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [saving, setSaving] = useState<ReadonlySet<string>>(new Set());
  const [phase, setPhase] = useState('');
  const [view, setView] = useState<'board' | 'list'>('board');
  const [dragged, setDragged] = useState<string | null>(null);

  const load = useCallback(async () => {
    setFailed(false);
    setNodes(null);
    try {
      await workflowWritesSettled(projectId);
      setNodes((await getWorkflow(projectId)).nodes);
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'NOT_FOUND') onNotFound();
      else setFailed(true);
    }
  }, [projectId, onNotFound]);

  useEffect(() => {
    void load();
  }, [load]);

  const phases = useMemo(() => phaseNames((nodes ?? []).map((n) => ({ data: { ...n, extra: n.data } }))), [nodes]);

  if (failed) return <ErrorState title="Gagal memuat task" onRetry={load} />;
  if (!nodes) return <LoadingState message="Memuat task…" />;

  const all = taskNodes(nodes);
  if (all.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="text-sm text-neutral-400">Belum ada task. Task diambil dari alur kerja.</p>
        <button
          type="button"
          onClick={onGoToWorkflow}
          className="min-h-[44px] rounded-full bg-accent px-5 text-sm font-semibold text-neutral-950 hover:bg-accent-hover"
        >
          Buka Alur Kerja
        </button>
      </div>
    );
  }

  function replaceData(key: string, data: Record<string, unknown>) {
    setNodes((current) => current?.map((n) => (n.node_key === key ? { ...n, data } : n)) ?? null);
  }

  async function move(node: WorkflowNode, status: TaskStatus) {
    if (taskStatus(node.data) === status || saving.has(node.node_key)) return;
    setSaveError(false);
    setSaving((current) => new Set(current).add(node.node_key));
    replaceData(node.node_key, { ...node.data, status });
    try {
      const saved = await trackWorkflowWrite(
        projectId,
        updateTaskStatus(projectId, node.node_key, status)
      );
      replaceData(node.node_key, saved.node.data);
    } catch {
      replaceData(node.node_key, node.data);
      setSaveError(true);
    } finally {
      setSaving((current) => {
        const next = new Set(current);
        next.delete(node.node_key);
        return next;
      });
    }
  }

  const visible = phase ? all.filter((n) => n.phase === phase) : all;
  const done = visible.filter((n) => taskStatus(n.data) === 'done').length;
  const usedPhases = [...phases].filter(([key]) => all.some((n) => n.phase === key));
  const board = view === 'board';

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="shrink-0 space-y-3 p-3 sm:p-4">
        {usedPhases.length > 1 && (
          <div
            role="group"
            aria-label="Saring fase"
            className="-mx-3 flex gap-1 overflow-x-auto px-3 [scrollbar-width:none] sm:-mx-4 sm:px-4 [&::-webkit-scrollbar]:hidden"
          >
            {[['', 'Semua fase'], ...usedPhases].map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={phase === key}
                onClick={() => setPhase(key)}
                className={`min-h-[44px] shrink-0 rounded-full px-4 text-sm ${
                  phase === key ? 'bg-canvas-muted text-white' : 'text-neutral-400 hover:text-neutral-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        <div className="flex items-center gap-3">
          <progress
            value={done}
            max={Math.max(visible.length, 1)}
            aria-label="Task selesai"
            className="h-1.5 min-w-0 flex-1 appearance-none overflow-hidden rounded-full bg-canvas-muted [&::-moz-progress-bar]:bg-emerald-400 [&::-webkit-progress-bar]:bg-canvas-muted [&::-webkit-progress-value]:bg-emerald-400"
          />
          <span className="text-sm tabular-nums text-neutral-400">
            {done}/{visible.length} selesai
          </span>
          <div role="group" aria-label="Tampilan" className="flex rounded-full border border-canvas-border">
            {VIEWS.map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                type="button"
                aria-label={label}
                aria-pressed={view === key}
                onClick={() => setView(key)}
                className={`flex h-11 w-11 items-center justify-center rounded-full ${
                  view === key ? 'bg-canvas-muted text-white' : 'text-neutral-500 hover:text-neutral-200'
                }`}
              >
                <Icon aria-hidden className="h-4 w-4" />
              </button>
            ))}
          </div>
        </div>
        {saveError && (
          <p role="alert" className="text-sm text-red-300">
            Status gagal disimpan. Coba lagi.
          </p>
        )}
      </div>

      <div
        className={
          board
            ? 'flex min-h-0 flex-1 snap-x snap-mandatory scroll-px-3 gap-3 overflow-x-auto px-3 pb-3 sm:scroll-px-4 sm:px-4 sm:pb-4'
            : 'min-h-0 flex-1 space-y-3 overflow-y-auto px-3 pb-3 sm:px-4 sm:pb-4'
        }
      >
        {TASK_STATUSES.map((status) => {
          const items = visible.filter((n) => taskStatus(n.data) === status);
          if (!board && items.length === 0) return null;
          return (
            <section
              key={status}
              aria-label={TASK_STATUS_LABELS[status]}
              onDragOver={(event) => dragged && event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault();
                const node = all.find((n) => n.node_key === dragged);
                setDragged(null);
                if (node) void move(node, status);
              }}
              className={`flex flex-col rounded-2xl border border-canvas-border bg-canvas-bg ${
                board ? 'w-[78%] shrink-0 snap-start sm:w-64 xl:w-auto xl:min-w-[13rem] xl:flex-1' : ''
              }`}
            >
              <h3 className="flex shrink-0 items-center gap-2 px-4 py-3 text-sm font-medium text-white">
                <span aria-hidden className={`h-2 w-2 rounded-full ${DOTS[status]}`} />
                {TASK_STATUS_LABELS[status]}
                <span className="ml-auto text-neutral-500">{items.length}</span>
              </h3>
              <ul className={`space-y-2 px-2 pb-2 ${board ? 'min-h-0 flex-1 overflow-y-auto' : ''}`}>
                {items.length === 0 && (
                  <li className="py-6 text-center text-sm text-neutral-500">Kosong</li>
                )}
                {items.map((node) => (
                  <li
                    key={node.node_key}
                    draggable={board}
                    onDragStart={(event) => {
                      event.dataTransfer.setData('text/plain', node.title);
                      setDragged(node.node_key);
                    }}
                    onDragEnd={() => setDragged(null)}
                    className="rounded-xl border border-canvas-border bg-canvas-card p-3"
                  >
                    <p className="break-words text-sm font-medium text-neutral-100">{node.title}</p>
                    {node.phase && (
                      <p className="mt-0.5 truncate text-xs text-neutral-500">
                        {phases.get(node.phase) ?? node.phase}
                      </p>
                    )}
                    <select
                      value={status}
                      disabled={saving.has(node.node_key)}
                      aria-label={`Status ${node.title}`}
                      onChange={(event) => void move(node, event.target.value as TaskStatus)}
                      className="mt-2 min-h-[44px] w-full rounded-full border border-canvas-border bg-canvas-bg px-3 text-sm text-neutral-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-60"
                    >
                      {TASK_STATUSES.map((option) => (
                        <option key={option} value={option}>
                          {TASK_STATUS_LABELS[option]}
                        </option>
                      ))}
                    </select>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
