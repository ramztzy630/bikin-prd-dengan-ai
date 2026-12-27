'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Loader2 } from 'lucide-react';
import type { Project, ListProjectsResponse } from '@/lib/types/api';
import { apiFetch, ApiClientError } from '@/lib/api/client';
import { ProjectCard } from '@/components/projects/ProjectCard';
import { ProjectDialog } from '@/components/projects/ProjectDialog';
import { IdeaComposer } from '@/components/projects/IdeaComposer';
import { DesignShelf } from '@/components/templates/DesignShelf';
import { StarterGrid } from '@/components/templates/StarterGrid';
import { TemplateDialog } from '@/components/templates/TemplateDialog';
import type { Template, TemplateSelection } from '@/lib/templates';
import { LoadingState, ErrorState } from '@/components/ui';

type DashboardState = 'loading' | 'ready' | 'empty' | 'error';

interface DashboardError {
  code: string;
  message: string;
  requestId?: string;
}

const PAGE_SIZE = 50;

export default function DashboardPage() {
  const [state, setState] = useState<DashboardState>('loading');
  const [projects, setProjects] = useState<Project[]>([]);
  const [nextOffset, setNextOffset] = useState<number | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<DashboardError | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selection, setSelection] = useState<TemplateSelection>({});
  const [viewing, setViewing] = useState<Template | null>(null);
  const [editing, setEditing] = useState<Project | null>(null);

  const fetchProjects = useCallback(async () => {
    setState('loading');
    setError(null);
    try {
      const data = await apiFetch<ListProjectsResponse>(
        `/api/projects?limit=${PAGE_SIZE}&offset=0`
      );
      setProjects(data.projects);
      setNextOffset(data.nextOffset);
      setState(data.projects.length === 0 ? 'empty' : 'ready');
    } catch (err) {
      if (err instanceof ApiClientError) {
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
      setState('error');
    }
  }, []);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  async function handleLoadMore() {
    if (nextOffset === null || loadingMore) return;
    setLoadingMore(true);
    try {
      const data = await apiFetch<ListProjectsResponse>(
        `/api/projects?limit=${PAGE_SIZE}&offset=${nextOffset}`
      );
      setProjects((prev) => [...prev, ...data.projects]);
      setNextOffset(data.nextOffset);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError({
          code: err.code,
          message: err.message,
          requestId: err.requestId,
        });
      } else {
        setError({
          code: 'INTERNAL_ERROR',
          message: 'Gagal memuat proyek lainnya. Coba lagi.',
        });
      }
    } finally {
      setLoadingMore(false);
    }
  }

  function handleProjectCreated(newProject: Project) {
    setProjects((prev) => [newProject, ...prev]);
    setNextOffset((prev) => (prev === null ? null : prev + 1));
    setState('ready');
  }

  function handleProjectUpdated(updated: Project) {
    setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
  }

  function handleProjectDeleted(projectId: string) {
    setProjects((prev) => prev.filter((p) => p.id !== projectId));
    setNextOffset((prev) => (prev === null ? null : Math.max(0, prev - 1)));
  }

  return (
    <div className="max-w-5xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-10">
      <section className="mx-auto w-full max-w-2xl space-y-6 pb-6 pt-4 sm:pt-12">
        <h1 className="text-balance text-center text-2xl font-semibold tracking-tight text-white sm:text-4xl">
          Ceritakan ide aplikasimu
        </h1>
        <IdeaComposer
          selection={selection}
          onRemove={(kind) => setSelection((prev) => ({ ...prev, [kind]: undefined }))}
          onOpenForm={() => setDialogOpen(true)}
        />
      </section>

      <DesignShelf onOpen={setViewing} />

      {state === 'ready' && projects.length > 0 && (
        <h2 className="text-center text-lg font-medium text-white">Proyek</h2>
      )}

      {/* Content */}
      {state === 'loading' && <LoadingState message="Memuat proyek…" />}

      {state === 'error' && error && (
        <div className="space-y-4">
          <ErrorState
            title="Gagal memuat proyek"
            message={error.message}
            onRetry={fetchProjects}
          />
          {error.requestId && (
            <p className="text-center text-xs text-neutral-500">
              Request ID: {error.requestId}
            </p>
          )}
        </div>
      )}

      {(state === 'empty' || (state === 'ready' && projects.length === 0)) && (
        <p className="py-6 text-center text-sm text-neutral-400">Belum ada proyek</p>
      )}

      {state === 'ready' && projects.length > 0 && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
            {projects.map((project) => (
              <ProjectCard key={project.id} project={project} onEdit={setEditing} />
            ))}
          </div>

          {/* Load More control */}
          {nextOffset !== null && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={handleLoadMore}
                disabled={loadingMore}
                className="inline-flex items-center space-x-2 px-4 py-2 rounded-full text-sm font-medium text-neutral-300 hover:text-white bg-canvas-card border border-canvas-border hover:border-neutral-600 disabled:opacity-50 transition-colors min-h-[44px]"
              >
                {loadingMore && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{loadingMore ? 'Memuat…' : 'Muat lagi'}</span>
              </button>
            </div>
          )}
        </div>
      )}

      <StarterGrid onOpen={setViewing} />

      {viewing && (
        <TemplateDialog
          template={viewing}
          onUse={(template) => {
            setSelection((prev) => ({ ...prev, [template.kind]: template }));
            setViewing(null);
          }}
          onClose={() => setViewing(null)}
        />
      )}
      {dialogOpen && (
        <ProjectDialog
          onClose={() => setDialogOpen(false)}
          onSaved={handleProjectCreated}
        />
      )}
      {editing && (
        <ProjectDialog
          project={editing}
          onClose={() => setEditing(null)}
          onSaved={handleProjectUpdated}
          onDeleted={handleProjectDeleted}
        />
      )}
    </div>
  );
}
