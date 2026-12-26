'use client';

import React from 'react';
import Link from 'next/link';
import { Pencil } from 'lucide-react';
import type { Project } from '@/lib/types/api';

interface ProjectCardProps {
  project: Project;
  onEdit: (project: Project) => void;
}

export function ProjectCard({ project, onEdit }: ProjectCardProps) {
  const updatedDate = new Date(project.updated_at).toLocaleDateString('id-ID', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <div className="relative">
    <Link
      href={`/projects/${project.id}`}
      className="group block h-full p-4 pr-14 rounded-lg bg-canvas-card border border-canvas-border hover:border-accent/40 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1.5">
          <h3 className="text-sm font-semibold text-neutral-100 truncate group-hover:text-white transition-colors">
            {project.name}
          </h3>
          {project.idea && (
            <p className="text-xs text-neutral-400 line-clamp-2 leading-relaxed">
              {project.idea}
            </p>
          )}
          <p className="text-xs text-neutral-500">{updatedDate}</p>
        </div>
      </div>
    </Link>
      <button
        type="button"
        onClick={() => onEdit(project)}
        aria-label={`Ubah ${project.name}`}
        className="absolute top-1.5 right-1.5 flex h-11 w-11 items-center justify-center rounded-lg text-neutral-500 hover:text-white transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        <Pencil className="w-4 h-4" />
      </button>
    </div>
  );
}
