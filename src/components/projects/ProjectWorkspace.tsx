'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  Sparkles,
  FileText,
  Workflow,
  ClipboardList,
  ArrowLeft,
  Calendar,
  AlertTriangle,
} from 'lucide-react';
import type { Project, GetProjectResponse } from '@/lib/types/api';
import { apiFetch, ApiClientError } from '@/lib/api/client';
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
  { key: 'chat', label: 'Chat', icon: Sparkles },
  { key: 'plan', label: 'Plan', icon: ClipboardList },
  { key: 'workflow', label: 'Alur Kerja', icon: Workflow },
  { key: 'documents', label: 'Dokumen', icon: FileText },
];

interface WorkspaceError {
  code: string;
  message: string;
  requestId?: string;
}

interface ProjectWorkspaceProps {
  projectId: string;
  initialTab?: TabKey;
}

export function ProjectWorkspace({
  projectId,
  initialTab = 'chat',
}: ProjectWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<TabKey>(initialTab);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<WorkspaceError | null>(null);
  const [project, setProject] = useState<Project | null>(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const fetchProject = useCallback(async () => {
    setLoading(true);
    setError(null);
    setNotFound(false);

    try {
      const data = await apiFetch<GetProjectResponse>(`/api/projects/${projectId}`);
      setProject(data.project);
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.status === 404 || err.code === 'NOT_FOUND') {
          setNotFound(true);
          return;
        }
        if (err.status === 401 || err.code === 'UNAUTHORIZED') {
          // apiFetch already redirects to /login in browser environments
          return;
        }
        setError({
          code: err.code,
          message: err.message,
          requestId: err.requestId,
        });
      } else {
        setError({
          code: 'INTERNAL_ERROR',
          message: 'Terjadi kesalahan. Coba lagi.',
        });
      }
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    fetchProject();
  }, [fetchProject]);

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center min-h-[400px]">
        <LoadingState message="Memuat ruang kerja…" />
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="flex-1 flex items-center justify-center min-h-[400px]">
        <NotFoundState
          title="Proyek tidak ditemukan"
          message="Proyek ini tidak ada atau kamu tidak punya akses."
          backHref="/dashboard"
          backLabel="Kembali ke proyek"
        />
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="flex-1 flex items-center justify-center min-h-[400px]">
        <div className="space-y-4">
          <ErrorState
            title={error?.code ? `Error: ${error.code}` : 'Gagal memuat proyek'}
            message={error?.message ?? 'Terjadi kesalahan. Coba lagi.'}
            onRetry={fetchProject}
          />
          {error?.requestId && (
            <p className="text-center text-xs font-mono text-slate-500">
              Request ID: {error.requestId}
            </p>
          )}
        </div>
      </div>
    );
  }

  const formattedUpdatedDate = (() => {
    try {
      const d = new Date(project.updated_at);
      return isNaN(d.getTime())
        ? project.updated_at
        : d.toLocaleDateString('id-ID', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          });
    } catch {
      return project.updated_at;
    }
  })();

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
                aria-label="Kembali ke proyek"
              >
                <ArrowLeft className="w-5 h-5" />
              </Link>
              <div className="min-w-0">
                <div className="flex items-center space-x-2">
                  <h1 className="text-base sm:text-lg font-bold text-white truncate">
                    {project.name}
                  </h1>
                  <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-brand-orange-muted text-brand-orange border border-brand-orange/30 whitespace-nowrap">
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
              <span>{formattedUpdatedDate}</span>
            </div>
          </div>

          {/* Tab Navigation — desktop only */}
          <div className="hidden md:flex space-x-2 border-t border-canvas-border/60 pt-1 -mb-px" role="tablist" aria-label="Bagian proyek">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`flex items-center space-x-2 px-4 py-3 border-b-2 text-sm font-medium transition-colors whitespace-nowrap min-h-[44px] focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange ${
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

      {/* Mock Data Notice Banner */}
      {activeTab !== 'chat' && activeTab !== 'plan' && activeTab !== 'workflow' && (
        <div
          role="status"
          aria-live="polite"
          className="bg-amber-500/10 border-b border-amber-500/20 px-4 py-2.5 text-xs text-amber-200 flex items-center justify-center space-x-2 shrink-0"
        >
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
          <span>
            <strong className="font-semibold text-amber-300">Belum tersambung ke data asli</strong> — Konten tab ini masih menggunakan data contoh.
          </span>
        </div>
      )}

      {/* Tab Panels */}
      <div className="flex-1 flex flex-col overflow-hidden relative pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0">
        {activeTab === 'chat' && (
          <PlannerChat
            projectId={project.id}
            onNotFound={() => setNotFound(true)}
          />
        )}
        {activeTab === 'plan' && (
          <PlanView
            projectId={project.id}
            projectName={project.name}
            onNotFound={() => setNotFound(true)}
          />
        )}
        {activeTab === 'workflow' && (
          <WorkflowCanvas
            projectId={project.id}
            onGoToPlan={() => setActiveTab('plan')}
            onNotFound={() => setNotFound(true)}
          />
        )}
        {activeTab === 'documents' && <DocumentsView />}
      </div>

      {/* Navigasi bawah — mobile */}
      <nav
        className="md:hidden fixed inset-x-0 bottom-0 z-40 border-t border-canvas-border bg-canvas-bg/95 backdrop-blur pb-[env(safe-area-inset-bottom)]"
        aria-label="Navigasi proyek"
      >
        <div className="grid grid-cols-4" role="tablist" aria-label="Bagian proyek">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium transition-colors min-h-[56px] focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange ${
                  isActive ? 'text-brand-orange' : 'text-slate-400 hover:text-slate-200'
                }`}
                aria-selected={isActive}
                role="tab"
              >
                <Icon className="w-5 h-5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
