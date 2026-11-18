'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { Project } from '@/lib/types/api';

interface ProjectCardProps {
  project: Project;
}

const STATUS_STYLES: Record<string, string> = {
  draft: 'bg-slate-800 text-slate-400 border-slate-700',
  active: 'bg-brand-orange-muted text-brand-orange border-brand-orange/30',
  completed: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
  archived: 'bg-slate-800 text-slate-500 border-slate-700',
};

export function ProjectCard({ project }: ProjectCardProps) {
  const statusClass = STATUS_STYLES[project.status] ?? STATUS_STYLES.draft;
  const updatedDate = new Date(project.updated_at).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <Link
      href={`/projects/${project.id}`}
      className="group block p-4 rounded-lg bg-canvas-card border border-canvas-border hover:border-brand-orange/40 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1.5">
          <h3 className="text-sm font-semibold text-slate-100 truncate group-hover:text-white transition-colors">
            {project.name}
          </h3>
          {project.idea && (
            <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">
              {project.idea}
            </p>
          )}
          <div className="flex items-center space-x-3 pt-1">
            <span className={`text-[10px] uppercase font-mono px-2 py-0.5 rounded border ${statusClass}`}>
              {project.status}
            </span>
            <span className="text-[11px] text-slate-500 font-mono">
              {updatedDate}
            </span>
          </div>
        </div>
        <ArrowRight className="w-4 h-4 text-slate-600 group-hover:text-brand-orange transition-colors shrink-0 mt-1" />
      </div>
    </Link>
  );
}
