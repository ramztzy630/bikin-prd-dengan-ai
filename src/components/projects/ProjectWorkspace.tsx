'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Sparkles,
  FileText,
  Workflow,
  ClipboardList,
  ArrowLeft,
  Calendar
} from 'lucide-react';
import type { Project } from '@/lib/types/api';
import { MOCK_PROJECTS } from '@/lib/mock/data';
import { LoadingState, ErrorState, NotFoundState } from '@/components/ui';
import { PlannerChat } from '@/components/chat/PlannerChat';
import { PlanView } from '@/components/plan/PlanView';
import { WorkflowCanvas } from '@/components/workflow/WorkflowCanvas';
import { DocumentsView } from '@/components/documents/DocumentsView';

export type TabKey = 'chat' | 'plan' | 'workflow' | 'documents';

interface TabItem {
  key: TabKey;
  label: string;
  icon: React.ElementType;
}

const TABS: TabItem[] = [
  { key: 'chat', label: 'Planner Chat', icon: Sparkles },
  { key: 'plan', label: 'Plan', icon: ClipboardList },
  { key: 'workflow', label: 'Workflow Canvas', icon: Workflow },
  { key: 'documents', label: 'Documents', icon: FileText },
];

interface ProjectWorkspaceProps {
  projectId: string;
  initialTab?: TabKey;
}

export function ProjectWorkspace({
  projectId,
  initialTab = 'chat',
}: ProjectWorkspaceProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<TabKey>(initialTab);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [project, setProject] = useState<Project | null>(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    setLoading(true);
    setError(null);
    setNotFound(false);

    const timer = setTimeout(() => {
      if (projectId === 'unauthorized') {
        router.push('/login');
        return;
      }
      if (projectId === 'error') {
        setError('Failed to fetch project details from server.');
        setLoading(false);
        return;
      }

      const found = MOCK_PROJECTS.find(
        (p) => p.id === projectId || projectId === 'demo'
      );

      if (found) {
        setProject(found);
      } else if (projectId.startsWith('mock-proj-')) {
        setProject({
          id: projectId,
          user_id: 'mock-user-00000000-0000-0000-0000-000000000001',
          name: 'Dynamic Mock Project',
          idea: 'Generated on demand for testing.',
          description: null,
          status: 'draft',
          workflow_viewport: null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        });
      } else {
        setNotFound(true);
      }
      setLoading(false);
    }, 120);

    return () => clearTimeout(timer);
  }, [projectId, router]);

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center min-h-[400px]">
        <LoadingState message="Loading project workspace…" />
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="flex-1 flex items-center justify-center min-h-[400px]">
        <NotFoundState
          title="Project not found"
          message="This project does not exist or you do not have permission to view it."
          backHref="/dashboard"
          backLabel="Back to projects"
        />
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="flex-1 flex items-center justify-center min-h-[400px]">
        <ErrorState
          title="Could not load project"
          message={error ?? 'An unexpected error occurred.'}
          onRetry={() => {
            setLoading(true);
            setError(null);
            setTimeout(() => {
              const found = MOCK_PROJECTS.find((p) => p.id === projectId || projectId === 'demo');
              if (found) setProject(found);
              else setNotFound(true);
              setLoading(false);
            }, 250);
          }}
        />
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden">
      {/* Project Sub-Header */}
      <div className="bg-canvas-surface/95 border-b border-canvas-border px-4 sm:px-6 lg:px-8 pt-4 pb-0 shrink-0">
        <div className="max-w-7xl mx-auto space-y-3">
          {/* Top row: back link & title */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center space-x-3 min-w-0">
              <Link
                href="/dashboard"
                className="p-2 -ml-2 rounded-lg text-slate-400 hover:text-white hover:bg-canvas-card transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange"
                aria-label="Back to projects"
              >
                <ArrowLeft className="w-5 h-5" />
              </Link>
              <div className="min-w-0">
                <div className="flex items-center space-x-2">
                  <h1 className="text-base sm:text-lg font-bold text-white truncate">
                    {project.name}
                  </h1>
                  <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-brand-orange-muted text-brand-orange border border-brand-orange/30">
                    {project.status}
                  </span>
                </div>
                {project.idea && (
                  <p className="text-xs text-slate-400 truncate max-w-xl">
                    {project.idea}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center space-x-2 self-start sm:self-auto text-xs font-mono text-slate-500">
              <Calendar className="w-3.5 h-3.5" />
              <span>
                {new Date(project.updated_at).toLocaleDateString()}
              </span>
            </div>
          </div>

          {/* Tab Navigation */}
          <div className="flex space-x-1 sm:space-x-2 overflow-x-auto border-t border-canvas-border/60 pt-1 -mb-px" role="tablist" aria-label="Project Sections">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`flex items-center space-x-2 px-3 sm:px-4 py-3 border-b-2 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap min-h-[44px] focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange ${
                    isActive
                      ? 'border-brand-orange text-white font-semibold'
                      : 'border-transparent text-slate-400 hover:text-slate-200 hover:border-slate-600'
                  }`}
                  aria-selected={isActive}
                  role="tab"
                >
                  <Icon
                    className={`w-4 h-4 ${
                      isActive ? 'text-brand-orange' : 'text-slate-500'
                    }`}
                  />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Tab Panels */}
      <div className="flex-1 flex flex-col overflow-hidden relative">
        {activeTab === 'chat' && <PlannerChat projectId={project.id} />}
        {activeTab === 'plan' && <PlanView />}
        {activeTab === 'workflow' && <WorkflowCanvas />}
        {activeTab === 'documents' && <DocumentsView />}
      </div>
    </div>
  );
}
