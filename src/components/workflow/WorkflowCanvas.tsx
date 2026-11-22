'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  type Edge,
  type Node,
  BackgroundVariant,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';

import { WorkflowNodeComponent } from './WorkflowNodeComponent';
import { LoadingState, ErrorState, EmptyState } from '@/components/ui';
import { ApiClientError } from '@/lib/api/client';
import {
  getWorkflow,
  createWorkflowFromPlan,
  workflowErrorMessage,
  createOverwriteConfirmation,
} from '@/lib/api/workflow';
import { listPlans } from '@/lib/api/plans';
import type {
  GetWorkflowResponse,
  WorkflowNode,
  WorkflowEdge,
  PlanSummary,
} from '@/lib/types/api';
import { X } from 'lucide-react';

const nodeTypes = {
  custom: WorkflowNodeComponent,
};

const NODE_TYPE_LABELS: Record<WorkflowNode['node_type'], string> = {
  milestone: 'Tonggak',
  task: 'Tugas',
  decision: 'Keputusan',
  idea: 'Ide',
  document: 'Dokumen',
};

const PHASE_LABELS: Record<string, string> = {
  foundation: 'Fondasi',
  marketplace: 'Lokapasar',
  payments: 'Pembayaran',
};

const CANVAS_HEIGHT =
  'h-[calc(100dvh-17rem)] min-h-[420px] md:h-[calc(100dvh-14rem)]';

function mapWorkflowToReactFlow(
  rawNodes: WorkflowNode[],
  rawEdges: WorkflowEdge[]
): { initialNodes: Node[]; initialEdges: Edge[] } {
  const initialNodes: Node[] = rawNodes.map((n) => ({
    id: n.node_key,
    type: 'custom',
    position: { x: n.position.x, y: n.position.y },
    data: {
      title: n.title,
      description: n.description,
      phase: n.phase,
      node_type: n.node_type,
      node_key: n.node_key,
    },
  }));

  const initialEdges: Edge[] = rawEdges.map((e) => ({
    id: e.edge_key,
    source: e.source_node_key,
    target: e.target_node_key,
    animated: e.edge_key.includes('active') || false,
    style: { stroke: '#475569', strokeWidth: 2 },
  }));

  return { initialNodes, initialEdges };
}

interface CanvasError {
  code: string;
  requestId: string;
}

interface WorkflowCanvasProps {
  projectId: string;
  onGoToPlan: () => void;
  onNotFound: () => void;
}

export function WorkflowCanvas({
  projectId,
  onGoToPlan,
  onNotFound,
}: WorkflowCanvasProps) {
  const [graph, setGraph] = useState<{
    nodes: WorkflowNode[];
    edges: WorkflowEdge[];
  } | null>(null);
  const [plans, setPlans] = useState<PlanSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<CanvasError | null>(null);
  const [selectedNode, setSelectedNode] = useState<WorkflowNode | null>(null);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<CanvasError | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const notFoundRef = useRef(onNotFound);
  notFoundRef.current = onNotFound;

  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);

  const applyGraph = useCallback(
    (data: GetWorkflowResponse) => {
      const { initialNodes, initialEdges } = mapWorkflowToReactFlow(
        data.nodes,
        data.edges
      );
      setNodes(initialNodes);
      setEdges(initialEdges);
      setGraph({ nodes: data.nodes, edges: data.edges });
      setSelectedNode(null);
    },
    [setNodes, setEdges]
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getWorkflow(projectId);
      applyGraph(data);
      if (data.nodes.length === 0) {
        const list = await listPlans(projectId);
        setPlans(list.plans);
      }
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.status === 404 || err.code === 'NOT_FOUND') {
          notFoundRef.current();
          return;
        }
        if (err.status === 401 || err.code === 'UNAUTHORIZED') return;
        setError({ code: err.code, requestId: err.requestId });
      } else {
        setError({ code: 'INTERNAL_ERROR', requestId: '' });
      }
    } finally {
      setLoading(false);
    }
  }, [projectId, applyGraph]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!selectedNode) return;

    closeButtonRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelectedNode(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedNode]);

  const newestVersion = plans.reduce(
    (max, plan) => (plan.version > max ? plan.version : max),
    0
  );

  const runCreate = useCallback(
    async (version: number) => {
      setCreating(true);
      setCreateError(null);
      try {
        await createWorkflowFromPlan(projectId, version);
        const data = await getWorkflow(projectId);
        applyGraph(data);
        setConfirmOpen(false);
        setPlans([]);
      } catch (err) {
        if (err instanceof ApiClientError) {
          if (err.status === 404 || err.code === 'NOT_FOUND') {
            notFoundRef.current();
            return;
          }
          if (err.status === 401 || err.code === 'UNAUTHORIZED') return;
          setCreateError({ code: err.code, requestId: err.requestId });
        } else {
          setCreateError({ code: 'INTERNAL_ERROR', requestId: '' });
        }
      } finally {
        setCreating(false);
      }
    },
    [projectId, applyGraph]
  );

  if (loading) {
    return (
      <div className={`${CANVAS_HEIGHT} w-full flex items-center justify-center`}>
        <LoadingState message="Memuat alur kerja…" />
      </div>
    );
  }

  if (error) {
    return (
      <div className={`${CANVAS_HEIGHT} w-full flex items-center justify-center`}>
        <div className="space-y-4">
          <ErrorState
            title={error.code ? `Error: ${error.code}` : 'Gagal memuat alur kerja'}
            message={workflowErrorMessage({ code: error.code })}
            onRetry={load}
          />
          {error.requestId && (
            <p className="text-center text-xs font-mono text-slate-500">
              Request ID: {error.requestId}
            </p>
          )}
        </div>
      </div>
    );
  }

  if (!graph) {
    return <div className={CANVAS_HEIGHT} />;
  }

  if (graph.nodes.length === 0) {
    const hasPlans = plans.length > 0;
    return (
      <div className={`${CANVAS_HEIGHT} w-full flex items-center justify-center`}>
        <div className="w-full">
          <EmptyState
            title="Belum ada alur kerja"
            description={
              hasPlans
                ? undefined
                : 'Buat plan dulu di tab Plan, lalu buat alur kerja darinya.'
            }
            action={
              hasPlans ? (
                <button
                  type="button"
                  onClick={() => void runCreate(newestVersion)}
                  disabled={creating}
                  className="inline-flex items-center rounded-lg bg-brand-orange px-4 py-2.5 text-sm font-semibold text-slate-950 hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60 min-h-[44px]"
                >
                  {creating ? 'Menyusun…' : 'Buat Alur Kerja dari Plan'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onGoToPlan}
                  className="inline-flex items-center rounded-lg bg-brand-orange px-4 py-2.5 text-sm font-semibold text-slate-950 hover:brightness-110 min-h-[44px]"
                >
                  Ke tab Plan
                </button>
              )
            }
          />
          {creating && (
            <p className="text-center text-xs text-slate-400">
              Sedang menyusun alur kerja…
            </p>
          )}
          {createError && (
            <div className="mt-2 text-center">
              <p className="text-sm text-red-400">
                {workflowErrorMessage({ code: createError.code })}
              </p>
              {createError.requestId && (
                <p className="mt-1 text-xs font-mono text-slate-500">
                  Request ID: {createError.requestId}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={`${CANVAS_HEIGHT} w-full relative bg-canvas-bg`}>
      {/* Top bar */}
      <div className="absolute top-3 left-3 right-3 z-10 flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center space-x-2 px-3 py-1.5 rounded-lg bg-canvas-surface/90 border border-canvas-border backdrop-blur-md text-xs shadow-lg">
          <span className="w-2 h-2 rounded-full bg-brand-orange animate-pulse" />
          <span className="text-slate-200 font-medium">Alur Kerja</span>
          <span className="text-slate-500">•</span>
          <span className="text-slate-500">dari plan terbaru</span>
        </div>
        <div className="relative flex flex-col items-end gap-2">
          <button
            type="button"
            onClick={() => setConfirmOpen(true)}
            disabled={creating || confirmOpen}
            className="rounded-lg border border-canvas-border bg-canvas-surface/90 px-3 py-1.5 text-xs font-medium text-slate-200 backdrop-blur-md shadow-lg hover:border-brand-orange/50 hover:text-white disabled:cursor-not-allowed disabled:opacity-60 min-h-[36px]"
          >
            {creating ? 'Menyusun…' : 'Buat Ulang dari Plan'}
          </button>
          {confirmOpen && (
            <div
              role="dialog"
              aria-label="Konfirmasi buat ulang alur kerja"
              className="w-64 rounded-lg border border-canvas-border bg-canvas-surface p-3 text-xs shadow-2xl"
            >
              <p className="text-slate-200">
                Alur kerja yang ada akan diganti dengan versi dari plan terbaru.
                Lanjutkan?
              </p>
              {creating && (
                <p className="mt-2 text-slate-400">
                  Sedang menyusun alur kerja…
                </p>
              )}
              {createError && (
                <div className="mt-2">
                  <p className="text-red-400">
                    {workflowErrorMessage({ code: createError.code })}
                  </p>
                  {createError.requestId && (
                    <p className="mt-1 font-mono text-[10px] text-slate-500">
                      Request ID: {createError.requestId}
                    </p>
                  )}
                </div>
              )}
              <div className="mt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (creating) return;
                    setConfirmOpen(false);
                    setCreateError(null);
                  }}
                  disabled={creating}
                  className="rounded-md border border-canvas-border px-3 py-1.5 font-medium text-slate-300 hover:text-white disabled:cursor-not-allowed disabled:opacity-60 min-h-[36px]"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() =>
                    createOverwriteConfirmation(() => {
                      void runCreate(newestVersion);
                    })(true)
                  }
                  disabled={creating}
                  className="rounded-md bg-brand-orange px-3 py-1.5 font-semibold text-slate-950 hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60 min-h-[36px]"
                >
                  {creating ? 'Menyusun…' : 'Ya, ganti'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Canvas */}
      <div className="absolute inset-0 w-full">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onNodeClick={(_, node) =>
            setSelectedNode(
              graph.nodes.find((item) => item.node_key === node.id) ?? null
            )
          }
          nodeTypes={nodeTypes}
          fitView
          fitViewOptions={{ padding: 0.2 }}
          minZoom={0.2}
          maxZoom={2}
          className="bg-canvas-bg"
          style={{ width: '100%', height: '100%' }}
        >
          <Background
            variant={BackgroundVariant.Dots}
            gap={24}
            size={1.5}
            color="rgba(255, 255, 255, 0.08)"
          />
          <Controls
            className="!bg-canvas-card !border !border-canvas-border !rounded-lg !overflow-hidden [&>button]:!bg-canvas-card [&>button]:!border-b [&>button]:!border-canvas-border [&>button]:!text-slate-300 hover:[&>button]:!bg-slate-800"
          />
          <MiniMap
            zoomable
            pannable
            nodeColor="#1e293b"
            maskColor="rgba(8, 12, 20, 0.7)"
            className={`!bg-canvas-surface !border !border-canvas-border !rounded-lg overflow-hidden !hidden sm:!block ${selectedNode ? 'md:!hidden' : ''}`}
          />
        </ReactFlow>
      </div>
      {selectedNode && (
        <aside aria-label="Detail node" className="absolute z-20 inset-x-0 bottom-0 max-h-[65%] overflow-y-auto rounded-t-2xl border border-canvas-border bg-canvas-surface p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom)+4rem)] shadow-2xl md:inset-y-0 md:left-auto md:right-0 md:max-h-none md:w-[min(360px,35vw)] md:rounded-none md:border-y-0 md:border-r-0 md:border-l md:pb-5">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs font-medium uppercase tracking-wider text-brand-orange">Detail {NODE_TYPE_LABELS[selectedNode.node_type]}</p>
              <h2 className="mt-2 break-words text-lg font-semibold text-white">{selectedNode.title}</h2>
            </div>
            <button ref={closeButtonRef} type="button" onClick={() => setSelectedNode(null)} aria-label="Tutup detail" className="shrink-0 rounded-md border border-canvas-border p-2 text-slate-300 hover:border-brand-orange hover:text-brand-orange"><X className="h-4 w-4" /></button>
          </div>
          {selectedNode.description && <section className="mt-6"><h3 className="text-sm font-medium text-slate-200">Deskripsi</h3><p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-400">{selectedNode.description}</p></section>}
          {selectedNode.phase && <section className="mt-5 border-t border-canvas-border pt-4"><h3 className="text-xs font-medium text-slate-500">Fase</h3><p className="mt-1 break-words text-sm text-slate-200">{PHASE_LABELS[selectedNode.phase] ?? selectedNode.phase}</p></section>}
          <section className="mt-5 border-t border-canvas-border pt-4"><h3 className="text-[10px] font-medium text-slate-500">ID node</h3><p className="mt-1 break-all font-mono text-[10px] text-slate-500">{selectedNode.node_key}</p></section>
          <button type="button" onClick={() => setSelectedNode(null)} className="mt-6 w-full rounded-lg bg-brand-orange px-4 py-2.5 text-sm font-semibold text-slate-950 hover:brightness-110">Tutup</button>
        </aside>
      )}
    </div>
  );
}
