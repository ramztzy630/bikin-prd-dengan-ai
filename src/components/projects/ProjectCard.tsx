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
        className="group flex h-full flex-col overflow-hidden rounded-3xl border border-canvas-border bg-canvas-surface transition-colors hover:border-neutral-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        {/* A sheet of paper with the idea on it */}
        <div className="h-32 overflow-hidden px-4 pt-5 [mask-image:linear-gradient(#000_55%,transparent)]">
          <p className="h-full overflow-hidden rounded-t-xl border border-b-0 border-canvas-border bg-canvas-bg px-3 py-3 text-xs leading-relaxed text-neutral-400">
            {project.idea}
          </p>
        </div>
        <div className="flex-1 space-y-1 p-4 pr-12">
          <h3 className="line-clamp-2 text-sm font-semibold text-neutral-100 group-hover:text-white">
            {project.name}
          </h3>
          <p className="text-xs text-neutral-500">{updatedDate}</p>
        </div>
      </Link>
      <button
        type="button"
        onClick={() => onEdit(project)}
        aria-label={`Ubah ${project.name}`}
        className="absolute bottom-2 right-2 flex h-11 w-11 items-center justify-center rounded-full text-neutral-500 transition-colors hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        <Pencil className="h-4 w-4" />
      </button>
    </div>
  );
}
