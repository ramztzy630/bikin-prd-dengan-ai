'use client';

import React, { useState } from 'react';
import { Plus, FolderOpen } from 'lucide-react';
import type { Project, ProjectsListResponse } from '@/lib/types/api';
import { MOCK_PROJECTS_RESPONSE } from '@/lib/mock/data';
import { ProjectCard } from '@/components/projects/ProjectCard';
import { CreateProjectDialog } from '@/components/projects/CreateProjectDialog';
import { LoadingState, EmptyState } from '@/components/ui';

type DashboardState = 'loading' | 'ready' | 'empty';

export default function DashboardPage() {
  // MOCK: uses ProjectsListResponse typed mock data
  const [state, setState] = useState<DashboardState>('ready');
  const [projectsData, setProjectsData] = useState<ProjectsListResponse>(MOCK_PROJECTS_RESPONSE);
  const [dialogOpen, setDialogOpen] = useState(false);

  const projects = projectsData.projects;

  function handleCreate(data: { name: string; idea: string; description: string }) {
    // MOCK: create a fake project locally
    const now = new Date().toISOString();
    const newProject: Project = {
      id: `mock-proj-${crypto.randomUUID()}`,
      user_id: 'mock-user-00000000-0000-0000-0000-000000000001',
      name: data.name,
      idea: data.idea || null,
      description: data.description || null,
      status: 'draft',
      workflow_viewport: null,
      created_at: now,
      updated_at: now,
    };
    setProjectsData((prev) => ({
      ...prev,
      projects: [newProject, ...prev.projects],
    }));
  }

  return (
    <div className="max-w-5xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-white">Projects</h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Manage your AI-powered project plans
          </p>
        </div>
        <button
          type="button"
          onClick={() => setDialogOpen(true)}
          className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-lg text-sm font-semibold bg-brand-orange text-white hover:bg-brand-orange-hover transition-colors min-h-[44px]"
        >
          <Plus className="w-4 h-4" />
          <span className="hidden sm:inline">New project</span>
        </button>
      </div>

      {/* MOCK indicator */}
      <div className="px-3 py-1.5 rounded-md bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300 font-mono inline-block">
        MOCK DATA — backend not connected
      </div>

      {/* Content */}
      {state === 'loading' && <LoadingState message="Loading projects…" />}

      {state === 'empty' && (
        <EmptyState
          icon={FolderOpen}
          title="No projects yet"
          description="Create your first project to start planning with AI."
          action={
            <button
              type="button"
              onClick={() => setDialogOpen(true)}
              className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-lg text-sm font-semibold bg-brand-orange text-white hover:bg-brand-orange-hover transition-colors min-h-[44px]"
            >
              <Plus className="w-4 h-4" />
              <span>Create first project</span>
            </button>
          }
        />
      )}

      {state === 'ready' && projects.length === 0 && (
        <EmptyState
          icon={FolderOpen}
          title="No projects yet"
          description="Create your first project to start planning with AI."
          action={
            <button
              type="button"
              onClick={() => setDialogOpen(true)}
              className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-lg text-sm font-semibold bg-brand-orange text-white hover:bg-brand-orange-hover transition-colors min-h-[44px]"
            >
              <Plus className="w-4 h-4" />
              <span>Create first project</span>
            </button>
          }
        />
      )}

      {state === 'ready' && projects.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {projects.map((project) => (
            <ProjectCard key={project.id} project={project} />
          ))}
        </div>
      )}

      {/* Create dialog */}
      <CreateProjectDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onCreate={handleCreate}
      />
    </div>
  );
}
