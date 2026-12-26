'use client';

import React from 'react';
import Link from 'next/link';
import type { Project } from '@/lib/types/api';

interface ProjectCardProps {
  project: Project;
}

export function ProjectCard({ project }: ProjectCardProps) {
  const updatedDate = new Date(project.updated_at).toLocaleDateString('id-ID', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <Link
      href={`/projects/${project.id}`}
      className="group block p-4 rounded-lg bg-canvas-card border border-canvas-border hover:border-accent/40 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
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
  );
}
