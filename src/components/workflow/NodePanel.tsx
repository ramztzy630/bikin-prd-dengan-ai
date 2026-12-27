'use client';

import React, { useEffect, useRef, useState } from 'react';
import type { Edge, Node } from '@xyflow/react';
import { X } from 'lucide-react';
import { NODE_TYPE_LABELS, type WorkflowNodeData } from './WorkflowNodeComponent';
import { canConnect, UNTITLED_NODE } from '@/lib/api/workflow';
import { TASK_STATUS_LABELS, TASK_STATUSES, taskStatus } from '@/lib/tasks';
import type { NodeType } from '@/lib/types/api';

type FlowNode = Node<WorkflowNodeData>;

interface NodePanelProps {
  node: FlowNode;
  nodes: FlowNode[];
  edges: Edge[];
  phases: Map<string, string>;
  onChange: (patch: Partial<WorkflowNodeData>) => void;
  onConnect: (targetId: string) => void;
  onDisconnect: (edgeId: string) => void;
  onDelete: () => void;
  onClose: () => void;
}

const FIELD_CLASS =
  'mt-1.5 w-full rounded-lg border border-canvas-border bg-canvas-card px-3 py-2.5 text-base text-neutral-100 placeholder:text-neutral-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent min-h-[44px]';
const LABEL_CLASS = 'block text-sm font-medium text-neutral-300';

const titleOf = (node: FlowNode | undefined) =>
  node?.data.title.trim() || UNTITLED_NODE;

export function NodePanel({
  node,
  nodes,
  edges,
  phases,
  onChange,
  onConnect,
  onDisconnect,
  onDelete,
  onClose,
}: NodePanelProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeButtonRef.current?.focus();
  }, []);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const byId = new Map(nodes.map((n) => [n.id, n]));
  const connections = edges.filter(
    (e) => e.source === node.id || e.target === node.id
  );
  const targets = nodes.filter((n) => canConnect(edges, node.id, n.id));

  return (
    <aside
      aria-label="Ubah node"
      className="fixed z-50 inset-x-0 bottom-0 max-h-[70dvh] overflow-y-auto overscroll-contain rounded-t-3xl border border-canvas-border bg-canvas-surface p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-lg md:absolute md:z-20 md:inset-y-0 md:left-auto md:right-0 md:max-h-none md:w-[min(360px,35vw)] md:rounded-none md:border-y-0 md:border-r-0 md:border-l md:p-5"
    >
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-base font-semibold text-white">Ubah node</h2>
        <button
          ref={closeButtonRef}
          type="button"
          onClick={onClose}
          aria-label="Tutup"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-neutral-400 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="mt-2 space-y-4">
        <label className={LABEL_CLASS}>
          Judul
          <input
            type="text"
            value={node.data.title}
            maxLength={200}
            placeholder={UNTITLED_NODE}
            onChange={(e) => onChange({ title: e.target.value })}
            className={FIELD_CLASS}
          />
        </label>

        <label className={LABEL_CLASS}>
          Deskripsi
          <textarea
            value={node.data.description ?? ''}
            maxLength={2000}
            rows={4}
            onChange={(e) => onChange({ description: e.target.value || null })}
            className={`${FIELD_CLASS} resize-y`}
          />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className={LABEL_CLASS}>
            Jenis
            <select
              value={node.data.node_type}
              onChange={(e) => onChange({ node_type: e.target.value as NodeType })}
              className={FIELD_CLASS}
            >
              {Object.entries(NODE_TYPE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className={LABEL_CLASS}>
            Fase
            <select
              value={node.data.phase ?? ''}
              onChange={(e) => onChange({ phase: e.target.value || null })}
              className={FIELD_CLASS}
            >
              <option value="">Tanpa fase</option>
              {[...phases].map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {node.data.node_type !== 'milestone' && (
          <label className={LABEL_CLASS}>
            Status
            <select
              value={taskStatus(node.data.extra)}
              onChange={(e) =>
                onChange({ extra: { ...node.data.extra, status: e.target.value } })
              }
              className={FIELD_CLASS}
            >
              {TASK_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {TASK_STATUS_LABELS[status]}
                </option>
              ))}
            </select>
          </label>
        )}

        <section className="space-y-2">
          <h3 className="text-sm font-medium text-neutral-300">Sambungan</h3>
          {connections.length > 0 && (
            <ul>
              {connections.map((edge) => {
                const outgoing = edge.source === node.id;
                const other = titleOf(byId.get(outgoing ? edge.target : edge.source));
                return (
                  <li key={edge.id} className="flex items-center justify-between gap-2">
                    <span className="min-w-0 truncate text-sm text-neutral-200">
                      <span className="text-neutral-500">{outgoing ? 'Ke ' : 'Dari '}</span>
                      {other}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDisconnect(edge.id)}
                      aria-label={`Putus sambungan ${outgoing ? 'ke' : 'dari'} ${other}`}
                      className="shrink-0 px-2 text-sm text-neutral-400 hover:text-white min-h-[44px]"
                    >
                      Putus
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {targets.length > 0 && (
            <select
              value=""
              aria-label="Sambungkan ke node lain"
              onChange={(e) => e.target.value && onConnect(e.target.value)}
              className={FIELD_CLASS}
            >
              <option value="">Sambungkan ke…</option>
              {targets.map((n) => (
                <option key={n.id} value={n.id}>
                  {titleOf(n)}
                </option>
              ))}
            </select>
          )}
        </section>

        {confirmDelete ? (
          <div className="flex items-center justify-between gap-2" role="alert">
            <span className="text-sm text-neutral-200">Hapus node ini?</span>
            <div className="flex gap-2">
              <button
                type="button"
                autoFocus
                onClick={() => setConfirmDelete(false)}
                className="rounded-full border border-canvas-border px-3 text-sm font-medium text-neutral-300 hover:text-white min-h-[44px]"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={onDelete}
                className="rounded-full bg-red-600 px-3 text-sm font-semibold text-white hover:bg-red-700 min-h-[44px]"
              >
                Hapus
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="text-sm font-medium text-red-400 hover:text-red-300 min-h-[44px]"
          >
            Hapus node
          </button>
        )}
      </div>
    </aside>
  );
}
