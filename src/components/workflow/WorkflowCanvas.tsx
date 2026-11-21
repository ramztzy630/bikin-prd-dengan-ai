'use client';

import React, { useMemo, useCallback, useEffect, useRef, useState } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  addEdge,
  type Connection,
  type Edge,
  type Node,
  BackgroundVariant,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';

import { WorkflowNodeComponent } from './WorkflowNodeComponent';
import { MOCK_WORKFLOW_NODES, MOCK_WORKFLOW_EDGES } from '@/lib/mock/data';
import type { WorkflowNode, WorkflowEdge } from '@/lib/types/api';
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

export function WorkflowCanvas() {
  const [selectedNode, setSelectedNode] = useState<WorkflowNode | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const { initialNodes, initialEdges } = useMemo(
    () => mapWorkflowToReactFlow(MOCK_WORKFLOW_NODES, MOCK_WORKFLOW_EDGES),
    []
  );

  const [nodes, , onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  useEffect(() => {
    if (!selectedNode) return;

    closeButtonRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelectedNode(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedNode]);

  const onConnect = useCallback(
    (params: Connection) => setEdges((eds) => addEdge({ ...params, style: { stroke: '#f97316', strokeWidth: 2 } }, eds)),
    [setEdges]
  );

  return (
    <div className="h-[calc(100dvh-17rem)] min-h-[420px] md:h-[calc(100dvh-14rem)] w-full relative bg-canvas-bg">
      {/* Top banner */}
      <div className="absolute top-3 left-3 z-10 flex items-center space-x-2 px-3 py-1.5 rounded-lg bg-canvas-surface/90 border border-canvas-border backdrop-blur-md text-xs shadow-lg">
        <span className="w-2 h-2 rounded-full bg-brand-orange animate-pulse" />
        <span className="text-slate-200 font-medium">Alur Kerja Interaktif</span>
        <span className="text-slate-500">•</span>
        <span className="font-mono text-amber-300">Data Contoh (Mock)</span>
      </div>

      {/* Canvas */}
      <div className="absolute inset-0 w-full">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onNodeClick={(_, node) => setSelectedNode(MOCK_WORKFLOW_NODES.find((item) => item.node_key === node.id) ?? null)}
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
