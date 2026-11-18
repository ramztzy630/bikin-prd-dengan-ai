'use client';

import React, { useState, useCallback } from 'react';
import { Plus, X, AlertTriangle } from 'lucide-react';

interface CreateProjectDialogProps {
  open: boolean;
  onClose: () => void;
  onCreate: (data: { name: string; idea: string; description: string }) => void;
}

/** Validation limits from docs/API_CONTRACT.md §11 */
const LIMITS = {
  NAME_MIN: 1,
  NAME_MAX: 120,
  IDEA_MAX: 4000,
  DESCRIPTION_MAX: 2000,
} as const;

export function CreateProjectDialog({ open, onClose, onCreate }: CreateProjectDialogProps) {
  const [name, setName] = useState('');
  const [idea, setIdea] = useState('');
  const [description, setDescription] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validate = useCallback((): boolean => {
    const newErrors: Record<string, string> = {};
    const trimmedName = name.trim();

    if (trimmedName.length < LIMITS.NAME_MIN) {
      newErrors.name = 'Project name is required.';
    } else if (trimmedName.length > LIMITS.NAME_MAX) {
      newErrors.name = `Name must be ${LIMITS.NAME_MAX} characters or less (currently ${trimmedName.length}).`;
    }

    if (idea.length > LIMITS.IDEA_MAX) {
      newErrors.idea = `Idea must be ${LIMITS.IDEA_MAX} characters or less (currently ${idea.length}).`;
    }

    if (description.length > LIMITS.DESCRIPTION_MAX) {
      newErrors.description = `Description must be ${LIMITS.DESCRIPTION_MAX} characters or less (currently ${description.length}).`;
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }, [name, idea, description]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;
    onCreate({
      name: name.trim(),
      idea: idea.trim() || '',
      description: description.trim() || '',
    });
    setName('');
    setIdea('');
    setDescription('');
    setErrors({});
    onClose();
  }

  function handleClose() {
    setErrors({});
    onClose();
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      onClick={(e) => { if (e.target === e.currentTarget) handleClose(); }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-project-title"
    >
      <div className="w-full max-w-lg rounded-xl bg-canvas-surface border border-canvas-border shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-canvas-border">
          <h2 id="create-project-title" className="text-base font-bold text-white">
            New Project
          </h2>
          <button
            type="button"
            onClick={handleClose}
            className="p-2 rounded-md text-slate-400 hover:text-white hover:bg-canvas-card transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center"
            aria-label="Close dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* Name */}
          <div className="space-y-1.5">
            <label htmlFor="project-name" className="block text-sm font-medium text-slate-300">
              Project name <span className="text-red-400">*</span>
            </label>
            <input
              id="project-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="My awesome app"
              maxLength={LIMITS.NAME_MAX + 10}
              className="w-full px-3 py-2.5 rounded-lg bg-canvas-card border border-canvas-border text-slate-100 placeholder:text-slate-500 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange min-h-[44px]"
              autoFocus
            />
            <div className="flex justify-between">
              {errors.name ? (
                <span className="text-xs text-red-400 flex items-center space-x-1">
                  <AlertTriangle className="w-3 h-3" />
                  <span>{errors.name}</span>
                </span>
              ) : <span />}
              <span className="text-xs text-slate-500 font-mono">
                {name.trim().length}/{LIMITS.NAME_MAX}
              </span>
            </div>
          </div>

          {/* Idea */}
          <div className="space-y-1.5">
            <label htmlFor="project-idea" className="block text-sm font-medium text-slate-300">
              Idea
            </label>
            <textarea
              id="project-idea"
              value={idea}
              onChange={(e) => setIdea(e.target.value)}
              placeholder="Describe your app idea in a few sentences…"
              rows={3}
              className="w-full px-3 py-2.5 rounded-lg bg-canvas-card border border-canvas-border text-slate-100 placeholder:text-slate-500 text-sm resize-y focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange"
            />
            <div className="flex justify-between">
              {errors.idea ? (
                <span className="text-xs text-red-400 flex items-center space-x-1">
                  <AlertTriangle className="w-3 h-3" />
                  <span>{errors.idea}</span>
                </span>
              ) : <span />}
              <span className="text-xs text-slate-500 font-mono">
                {idea.length}/{LIMITS.IDEA_MAX}
              </span>
            </div>
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <label htmlFor="project-desc" className="block text-sm font-medium text-slate-300">
              Description
            </label>
            <textarea
              id="project-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Additional details, tech stack preferences, constraints…"
              rows={2}
              className="w-full px-3 py-2.5 rounded-lg bg-canvas-card border border-canvas-border text-slate-100 placeholder:text-slate-500 text-sm resize-y focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange"
            />
            <div className="flex justify-between">
              {errors.description ? (
                <span className="text-xs text-red-400 flex items-center space-x-1">
                  <AlertTriangle className="w-3 h-3" />
                  <span>{errors.description}</span>
                </span>
              ) : <span />}
              <span className="text-xs text-slate-500 font-mono">
                {description.length}/{LIMITS.DESCRIPTION_MAX}
              </span>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end space-x-3 pt-2">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2.5 rounded-lg text-sm font-medium text-slate-300 hover:text-white bg-canvas-card border border-canvas-border hover:border-slate-600 transition-colors min-h-[44px]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-lg text-sm font-semibold bg-brand-orange text-white hover:bg-brand-orange-hover transition-colors min-h-[44px]"
            >
              Create project
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
