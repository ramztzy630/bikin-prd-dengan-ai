'use client';

import React, { useMemo, useCallback } from 'react';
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

const nodeTypes = {
  custom: WorkflowNodeComponent,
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
  const { initialNodes, initialEdges } = useMemo(
    () => mapWorkflowToReactFlow(MOCK_WORKFLOW_NODES, MOCK_WORKFLOW_EDGES),
    []
  );

  const [nodes, , onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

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
            className="!bg-canvas-surface !border !border-canvas-border !rounded-lg overflow-hidden !hidden sm:!block"
          />
        </ReactFlow>
      </div>
    </div>
  );
}
