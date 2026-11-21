'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Plus, FolderOpen, Loader2 } from 'lucide-react';
import type { Project, ListProjectsResponse } from '@/lib/types/api';
import { apiFetch, ApiClientError } from '@/lib/api/client';
import { ProjectCard } from '@/components/projects/ProjectCard';
import { CreateProjectDialog } from '@/components/projects/CreateProjectDialog';
import { LoadingState, EmptyState, ErrorState } from '@/components/ui';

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
    setState('ready');
  }

  return (
    <div className="max-w-5xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">Proyek</h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Kelola rencana proyek berbasis AI milikmu
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setDialogOpen(true)}
            aria-label="Buat proyek baru"
            className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-lg text-sm font-semibold bg-brand-orange text-white hover:bg-brand-orange-hover transition-colors min-h-[44px]"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">Proyek baru</span>
          </button>
        </div>
      </div>

      {/* Content */}
      {state === 'loading' && <LoadingState message="Memuat proyek…" />}

      {state === 'error' && error && (
        <div className="space-y-4">
          <ErrorState
            title={error.code ? `Error: ${error.code}` : 'Gagal memuat proyek'}
            message={error.message}
            onRetry={fetchProjects}
          />
          {error.requestId && (
            <p className="text-center text-xs font-mono text-slate-500">
              Request ID: {error.requestId}
            </p>
          )}
        </div>
      )}

      {state === 'empty' && (
        <EmptyState
          icon={FolderOpen}
          title="Belum ada proyek"
          description="Buat proyek pertamamu untuk mulai menyusun rencana dengan AI."
          action={
            <button
              type="button"
              onClick={() => setDialogOpen(true)}
              className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-lg text-sm font-semibold bg-brand-orange text-white hover:bg-brand-orange-hover transition-colors min-h-[44px]"
            >
              <Plus className="w-4 h-4" />
              <span>Buat proyek pertama</span>
            </button>
          }
        />
      )}

      {state === 'ready' && projects.length === 0 && (
        <EmptyState
          icon={FolderOpen}
          title="Belum ada proyek"
          description="Buat proyek pertamamu untuk mulai menyusun rencana dengan AI."
          action={
            <button
              type="button"
              onClick={() => setDialogOpen(true)}
              className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-lg text-sm font-semibold bg-brand-orange text-white hover:bg-brand-orange-hover transition-colors min-h-[44px]"
            >
              <Plus className="w-4 h-4" />
              <span>Buat proyek pertama</span>
            </button>
          }
        />
      )}

      {state === 'ready' && projects.length > 0 && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {projects.map((project) => (
              <ProjectCard key={project.id} project={project} />
            ))}
          </div>

          {/* Load More control */}
          {nextOffset !== null && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={handleLoadMore}
                disabled={loadingMore}
                className="inline-flex items-center space-x-2 px-4 py-2 rounded-lg text-sm font-medium text-slate-300 hover:text-white bg-canvas-card border border-canvas-border hover:border-slate-600 disabled:opacity-50 transition-colors min-h-[44px]"
              >
                {loadingMore && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{loadingMore ? 'Memuat…' : 'Muat lagi'}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Create dialog */}
      <CreateProjectDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onCreated={handleProjectCreated}
      />
    </div>
  );
}
