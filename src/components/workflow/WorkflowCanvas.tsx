'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  type Edge,
  type Node,
  type NodeChange,
  type ReactFlowInstance,
  BackgroundVariant,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';

import { PhaseNamesContext, phaseNames } from './phase-names';
import { WorkflowNodeComponent, type WorkflowNodeData } from './WorkflowNodeComponent';
import { NodePanel } from './NodePanel';
import { LoadingState, ErrorState, EmptyState } from '@/components/ui';
import { ApiClientError } from '@/lib/api/client';
import {
  canConnect,
  createOverwriteConfirmation,
  createWorkflowFromPlan,
  getWorkflow,
  saveWorkflow,
  toSaveWorkflowRequest,
  workflowErrorMessage,
} from '@/lib/api/workflow';
import { listPlans } from '@/lib/api/plans';
import { createAutosaver, type SaveStatus } from '@/lib/autosave';
import type {
  GetWorkflowResponse,
  PlanSummary,
  SaveWorkflowRequest,
} from '@/lib/types/api';

type FlowNode = Node<WorkflowNodeData>;
type FlowEdge = Edge<Record<string, unknown>>;

const nodeTypes = {
  custom: WorkflowNodeComponent,
};

const MAX_NODES = 500;
const MAX_EDGES = 1500;
const EDGE_STYLE = { stroke: '#5c5c57', strokeWidth: 2 };

const SAVE_STATUS_LABELS: Record<SaveStatus, string> = {
  idle: '',
  saving: 'Menyimpan…',
  saved: 'Tersimpan',
  error: 'Gagal menyimpan.',
};

// Saves still running after the canvas unmounts (tab switch). The next mount
// waits for them so it never loads a graph older than the last edit.
const leavingSaves = new Map<string, Promise<void>>();

const CANVAS_HEIGHT = 'flex-1 min-h-[420px]';

function toFlow(data: GetWorkflowResponse): {
  nodes: FlowNode[];
  edges: FlowEdge[];
} {
  return {
    nodes: data.nodes.map((n) => ({
      id: n.node_key,
      type: 'custom',
      position: { x: n.position.x, y: n.position.y },
      data: {
        title: n.title,
        description: n.description,
        phase: n.phase,
        node_type: n.node_type,
        extra: n.data ?? {},
      },
    })),
    edges: data.edges.map((e) => ({
      id: e.edge_key,
      source: e.source_node_key,
      target: e.target_node_key,
      data: e.data ?? {},
      style: EDGE_STYLE,
    })),
  };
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
  const [plans, setPlans] = useState<PlanSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<CanvasError | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<CanvasError | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const canvasRef = useRef<HTMLDivElement>(null);
  const flowRef = useRef<ReactFlowInstance<FlowNode, FlowEdge> | null>(null);
  const dirtyRef = useRef(false);
  const notFoundRef = useRef(onNotFound);
  notFoundRef.current = onNotFound;

  const [nodes, setNodes, onNodesChange] = useNodesState<FlowNode>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<FlowEdge>([]);

  const saver = useMemo(
    () =>
      createAutosaver<SaveWorkflowRequest>({
        save: (snapshot) => saveWorkflow(projectId, snapshot),
        onStatus: (status, err) => {
          setSaveStatus(status);
          if (err instanceof ApiClientError && err.code === 'NOT_FOUND') {
            notFoundRef.current();
          }
        },
      }),
    [projectId]
  );

  // Every edit sets dirtyRef before changing state; loading a graph does not.
  useEffect(() => {
    if (!dirtyRef.current) return;
    dirtyRef.current = false;
    saver.schedule(toSaveWorkflowRequest(nodes, edges));
  }, [nodes, edges, saver]);

  useEffect(() => {
    function warnUnsaved(event: BeforeUnloadEvent) {
      if (saver.isDirty()) event.preventDefault();
    }
    window.addEventListener('beforeunload', warnUnsaved);
    return () => {
      window.removeEventListener('beforeunload', warnUnsaved);
      if (!saver.isDirty()) return;
      const leaving = saver.flush().finally(() => {
        if (leavingSaves.get(projectId) === leaving) leavingSaves.delete(projectId);
      });
      leavingSaves.set(projectId, leaving);
    };
  }, [saver, projectId]);

  const applyGraph = useCallback(
    (data: GetWorkflowResponse) => {
      const flow = toFlow(data);
      setNodes(flow.nodes);
      setEdges(flow.edges);
      setSelectedId(null);
      setSaveStatus('idle');
    },
    [setNodes, setEdges]
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      await leavingSaves.get(projectId);
      const [data, list] = await Promise.all([
        getWorkflow(projectId),
        listPlans(projectId),
      ]);
      applyGraph(data);
      setPlans(list.plans);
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

  function handleNodesChange(changes: NodeChange<FlowNode>[]) {
    // Dragging emits many positions; only the final one is worth saving.
    if (changes.some((c) => c.type === 'position' && c.dragging === false)) {
      dirtyRef.current = true;
    }
    onNodesChange(changes);
  }

  function updateNode(id: string, patch: Partial<WorkflowNodeData>) {
    dirtyRef.current = true;
    setNodes((prev) =>
      prev.map((n) => (n.id === id ? { ...n, data: { ...n.data, ...patch } } : n))
    );
  }

  function deleteNode(id: string) {
    dirtyRef.current = true;
    setNodes((prev) => prev.filter((n) => n.id !== id));
    setEdges((prev) => prev.filter((e) => e.source !== id && e.target !== id));
    setSelectedId(null);
  }

  function connect(source: string, target: string) {
    if (edges.length >= MAX_EDGES || !canConnect(edges, source, target)) return;
    dirtyRef.current = true;
    setEdges((prev) => [
      ...prev,
      {
        id: `edge-${crypto.randomUUID()}`,
        source,
        target,
        data: {},
        style: EDGE_STYLE,
      },
    ]);
  }

  function disconnect(edgeId: string) {
    dirtyRef.current = true;
    setEdges((prev) => prev.filter((e) => e.id !== edgeId));
  }

  function addNode() {
    if (nodes.length >= MAX_NODES) return;
    const rect = canvasRef.current?.getBoundingClientRect();
    const position =
      rect && flowRef.current
        ? flowRef.current.screenToFlowPosition({
            x: rect.left + rect.width / 2 - 110,
            y: rect.top + rect.height / 4,
          })
        : { x: 0, y: 0 };
    // Step aside when a node already sits here, so new ones never stack.
    while (
      nodes.some(
        (n) =>
          Math.abs(n.position.x - position.x) < 24 &&
          Math.abs(n.position.y - position.y) < 24
      )
    ) {
      position.x += 32;
      position.y += 32;
    }
    const id = `node-${crypto.randomUUID()}`;
    dirtyRef.current = true;
    setNodes((prev) => [
      ...prev.map((n) => (n.selected ? { ...n, selected: false } : n)),
      {
        id,
        type: 'custom',
        position,
        selected: true,
        data: { title: '', description: null, phase: null, node_type: 'task', extra: {} },
      },
    ]);
    setSelectedId(id);
  }

  function retrySave() {
    saver.schedule(toSaveWorkflowRequest(nodes, edges));
    void saver.flush();
  }

  const phases = useMemo(() => phaseNames(nodes), [nodes]);
  const closePanel = useCallback(() => setSelectedId(null), []);
  const selectedNode = nodes.find((n) => n.id === selectedId) ?? null;

  const newestVersion = plans.reduce(
    (max, plan) => (plan.version > max ? plan.version : max),
    0
  );

  const runCreate = useCallback(
    async (version: number) => {
      setCreating(true);
      setCreateError(null);
      setSelectedId(null);
      try {
        // Settle local edits first so a late save cannot undo the new graph.
        await saver.flush();
        await saver.cancel();
        await createWorkflowFromPlan(projectId, version);
        const data = await getWorkflow(projectId);
        applyGraph(data);
        setConfirmOpen(false);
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
    [projectId, applyGraph, saver]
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
            title="Gagal memuat alur kerja"
            message={workflowErrorMessage({ code: error.code })}
            onRetry={load}
          />
          {error.requestId && (
            <p className="text-center text-xs text-neutral-500">
              Request ID: {error.requestId}
            </p>
          )}
        </div>
      </div>
    );
  }

  if (nodes.length === 0) {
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
              <div className="flex flex-wrap justify-center gap-3">
              {hasPlans ? (
                <button
                  type="button"
                  onClick={() => void runCreate(newestVersion)}
                  disabled={creating}
                  className="inline-flex items-center rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-neutral-950 hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60 min-h-[44px]"
                >
                  {creating ? 'Menyusun…' : 'Buat Alur Kerja dari Plan'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onGoToPlan}
                  className="inline-flex items-center rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-neutral-950 hover:brightness-110 min-h-[44px]"
                >
                  Ke tab Plan
                </button>
              )}
                <button
                  type="button"
                  onClick={addNode}
                  disabled={creating}
                  className="inline-flex items-center rounded-lg border border-canvas-border bg-canvas-card px-4 py-2.5 text-sm font-medium text-neutral-200 hover:border-neutral-600 disabled:opacity-60 min-h-[44px]"
                >
                  Mulai dari kosong
                </button>
              </div>
            }
          />
          {creating && (
            <p className="text-center text-xs text-neutral-400">
              Sedang menyusun alur kerja…
            </p>
          )}
          {createError && (
            <div className="mt-2 text-center">
              <p className="text-sm text-red-400">
                {workflowErrorMessage({ code: createError.code })}
              </p>
              {createError.requestId && (
                <p className="mt-1 text-xs text-neutral-500">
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
      <div className="absolute top-3 left-3 right-3 z-10 flex items-start justify-between gap-2 pointer-events-none [&>*]:pointer-events-auto">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <button
            type="button"
            onClick={addNode}
            disabled={creating || nodes.length >= MAX_NODES}
            className="rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-neutral-950 hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60 min-h-[44px]"
          >
            Tambah node
          </button>
          <span role="status" className="text-xs text-neutral-400">
            {SAVE_STATUS_LABELS[saveStatus]}
          </span>
          {saveStatus === 'error' && (
            <button
              type="button"
              onClick={retrySave}
              className="text-xs font-medium text-neutral-200 underline min-h-[44px]"
            >
              Coba lagi
            </button>
          )}
        </div>
        {newestVersion > 0 && (
        <div className="relative flex flex-col items-end gap-2">
          <button
            type="button"
            onClick={() => setConfirmOpen(true)}
            disabled={creating || confirmOpen}
            className="rounded-lg border border-canvas-border bg-canvas-surface/90 px-3 py-1.5 text-xs font-medium text-neutral-200 shadow-lg hover:border-accent/50 hover:text-white disabled:cursor-not-allowed disabled:opacity-60 min-h-[44px]"
          >
            {creating ? 'Menyusun…' : 'Buat Ulang dari Plan'}
          </button>
          {confirmOpen && (
            <div
              role="dialog"
              aria-label="Konfirmasi buat ulang alur kerja"
              className="w-64 rounded-lg border border-canvas-border bg-canvas-surface p-3 text-xs shadow-lg"
            >
              <p className="text-neutral-200">
                Alur kerja ini, termasuk semua editanmu, akan diganti dengan
                versi dari plan terbaru.
              </p>
              {creating && (
                <p className="mt-2 text-neutral-400">
                  Sedang menyusun alur kerja…
                </p>
              )}
              {createError && (
                <div className="mt-2">
                  <p className="text-red-400">
                    {workflowErrorMessage({ code: createError.code })}
                  </p>
                  {createError.requestId && (
                    <p className="mt-1 text-[10px] text-neutral-500">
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
                  className="rounded-md border border-canvas-border px-3 py-1.5 font-medium text-neutral-300 hover:text-white disabled:cursor-not-allowed disabled:opacity-60 min-h-[36px]"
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
                  className="rounded-md bg-accent px-3 py-1.5 font-semibold text-neutral-950 hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60 min-h-[36px]"
                >
                  {creating ? 'Menyusun…' : 'Ya, ganti'}
                </button>
              </div>
            </div>
          )}
        </div>
        )}
      </div>

      {/* Canvas */}
      <div ref={canvasRef} className="absolute inset-0 w-full">
        <PhaseNamesContext.Provider value={phases}>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={handleNodesChange}
          onEdgesChange={onEdgesChange}
          onInit={(instance) => {
            flowRef.current = instance;
          }}
          onNodeClick={(_, node) => setSelectedId(node.id)}
          onPaneClick={closePanel}
          onConnect={({ source, target }) => connect(source, target)}
          isValidConnection={({ source, target }) =>
            canConnect(edges, source, target)
          }
          connectionRadius={40}
          nodesDraggable={!creating}
          nodesConnectable={!creating}
          deleteKeyCode={null}
          nodeTypes={nodeTypes}
          fitView
          fitViewOptions={{
            padding: { top: '72px', right: 0.1, bottom: 0.1, left: 0.1 },
            maxZoom: 1,
          }}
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
            className="!bg-canvas-card !border !border-canvas-border !rounded-lg !overflow-hidden [&>button]:!bg-canvas-card [&>button]:!border-b [&>button]:!border-canvas-border [&>button]:!text-neutral-300 hover:[&>button]:!bg-neutral-800"
          />
          <MiniMap
            zoomable
            pannable
            nodeColor="#3d3d3a"
            maskColor="rgba(18, 18, 17, 0.7)"
            className={`!bg-canvas-surface !border !border-canvas-border !rounded-lg overflow-hidden !hidden sm:!block ${selectedNode ? 'md:!hidden' : ''}`}
          />
        </ReactFlow>
        </PhaseNamesContext.Provider>
      </div>
      {selectedNode && (
        <NodePanel
          key={selectedNode.id}
          node={selectedNode}
          nodes={nodes}
          edges={edges}
          phases={phases}
          onChange={(patch) => updateNode(selectedNode.id, patch)}
          onConnect={(target) => connect(selectedNode.id, target)}
          onDisconnect={disconnect}
          onDelete={() => deleteNode(selectedNode.id)}
          onClose={closePanel}
        />
      )}
    </div>
  );
}
