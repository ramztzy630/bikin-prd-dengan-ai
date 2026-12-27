'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Sparkles,
  FileText,
  Workflow,
  ClipboardList,
  ArrowLeft,
  Pencil,
  Download,
  LayoutGrid,
  SquareCheck,
} from 'lucide-react';
import type { Project, GetProjectResponse } from '@/lib/types/api';
import { apiFetch, ApiClientError } from '@/lib/api/client';
import { useMediaQuery } from '@/lib/useMediaQuery';
import { exportDocuments } from '@/lib/api/documents';
import { LoadingState, ErrorState, NotFoundState, PillTabs } from '@/components/ui';
import { ProjectDialog } from './ProjectDialog';
import { ProjectOverview } from './ProjectOverview';
import { PlannerChat } from '@/components/chat/PlannerChat';
import { PlanView } from '@/components/plan/PlanView';
import { WorkflowCanvas } from '@/components/workflow/WorkflowCanvas';
import { TaskBoard } from '@/components/tasks/TaskBoard';
import { DocumentsView } from '@/components/documents/DocumentsView';

export type TabKey = 'chat' | 'overview' | 'plan' | 'workflow' | 'tasks' | 'documents';

const MODES = [
  { key: 'chat', label: 'Chat', icon: Sparkles },
  { key: 'project', label: 'Rencana', icon: ClipboardList },
] as const;

const SECTIONS = [
  { key: 'overview', label: 'Ringkasan', icon: LayoutGrid },
  { key: 'plan', label: 'Plan', icon: ClipboardList },
  { key: 'workflow', label: 'Alur Kerja', icon: Workflow },
  { key: 'tasks', label: 'Task', icon: SquareCheck },
  { key: 'documents', label: 'Dokumen', icon: FileText },
] as const;

type SectionKey = (typeof SECTIONS)[number]['key'];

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
  const [editing, setEditing] = useState(false);
  const [lastSection, setLastSection] = useState<SectionKey>(
    initialTab === 'chat' ? 'overview' : initialTab
  );
  const wide = useMediaQuery('(min-width: 1024px)');
  const section = activeTab === 'chat' ? lastSection : activeTab;
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const router = useRouter();

  const handleNotFound = useCallback(() => setNotFound(true), []);

  function openSection(section: SectionKey) {
    setLastSection(section);
    setActiveTab(section);
  }

  async function handleDownload() {
    setDownloading(true);
    setDownloadError(null);
    try {
      const { blob, fileName } = await exportDocuments(projectId);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setDownloadError(
        err instanceof ApiClientError && err.code === 'NOT_FOUND'
          ? 'Belum ada dokumen. Buat dulu di Rencana, bagian Dokumen.'
          : 'Gagal mengunduh dokumen. Coba lagi.'
      );
    } finally {
      setDownloading(false);
    }
  }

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
            title="Gagal memuat proyek"
            message={error?.message ?? 'Terjadi kesalahan. Coba lagi.'}
            onRetry={fetchProject}
          />
          {error?.requestId && (
            <p className="text-center text-xs text-neutral-500">
              Request ID: {error.requestId}
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col pb-[env(safe-area-inset-bottom)]">
      <header className="mx-auto flex w-full max-w-[1600px] shrink-0 items-center gap-1 px-2 py-2 lg:px-4">
        <Link
          href="/dashboard"
          aria-label="Kembali ke proyek"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-neutral-400 transition-colors hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <h1 className="min-w-0 truncate text-base font-semibold text-white sm:text-lg">
          {project.name}
        </h1>
        <button
          type="button"
          onClick={() => setEditing(true)}
          aria-label="Ubah proyek"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-neutral-400 transition-colors hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <Pencil className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={handleDownload}
          disabled={downloading}
          className="ml-auto flex min-h-[44px] shrink-0 items-center gap-2 rounded-full border border-canvas-border bg-canvas-surface px-4 text-sm font-medium text-white transition-colors hover:border-neutral-600 disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <Download aria-hidden className="h-4 w-4" />
          {downloading ? 'Mengunduh…' : 'Unduh'}
        </button>
      </header>

      {downloadError && (
        <p role="alert" className="shrink-0 px-4 pb-2 text-center text-sm text-red-300">
          {downloadError}
        </p>
      )}

      {!wide && (
        <div className="flex shrink-0 justify-center px-2 pb-3">
          <PillTabs
            tabs={MODES}
            active={activeTab === 'chat' ? 'chat' : 'project'}
            onSelect={(mode) => setActiveTab(mode === 'chat' ? 'chat' : lastSection)}
            label="Mode proyek"
          />
        </div>
      )}

      {/* Wide screens show the chat and the plan side by side */}
      <div className="mx-auto flex min-h-0 w-full max-w-[1600px] flex-1 lg:gap-3 lg:px-4 lg:pb-4">
        {(wide || activeTab === 'chat') && (
          <div className="flex min-h-0 min-w-0 flex-1 flex-col lg:w-[34%] lg:flex-none">
            <PlannerChat projectId={project.id} onNotFound={handleNotFound} />
          </div>
        )}
        {(wide || activeTab !== 'chat') && (
          <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 px-2 pb-2 sm:px-6 sm:pb-6 lg:p-0">
            <div className="flex shrink-0 justify-center lg:justify-start">
              <PillTabs
                tabs={SECTIONS}
                active={section}
                onSelect={openSection}
                label="Bagian proyek"
              />
            </div>
            <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-3xl border border-canvas-border bg-canvas-surface">
              {section === 'overview' && (
                <ProjectOverview
                  projectId={project.id}
                  description={project.description}
                  onOpen={openSection}
                  onNotFound={handleNotFound}
                />
              )}
              {section === 'plan' && (
                <PlanView
                  projectId={project.id}
                  projectName={project.name}
                  onNotFound={handleNotFound}
                />
              )}
              {section === 'workflow' && (
                <WorkflowCanvas
                  projectId={project.id}
                  onGoToPlan={() => openSection('plan')}
                  onNotFound={handleNotFound}
                />
              )}
              {section === 'tasks' && (
                <TaskBoard
                  projectId={project.id}
                  onGoToWorkflow={() => openSection('workflow')}
                  onNotFound={handleNotFound}
                />
              )}
              {section === 'documents' && (
                <DocumentsView projectId={project.id} onNotFound={handleNotFound} />
              )}
            </div>
          </div>
        )}
      </div>

      {editing && (
        <ProjectDialog
          project={project}
          onClose={() => setEditing(false)}
          onSaved={setProject}
          onDeleted={() => router.replace('/dashboard')}
        />
      )}
    </div>
  );
}
