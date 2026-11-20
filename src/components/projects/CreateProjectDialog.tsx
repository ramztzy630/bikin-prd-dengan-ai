'use client';

import React, { useState, useCallback } from 'react';
import { X, AlertTriangle } from 'lucide-react';
import { LIMITS, validateProjectInput } from '@/lib/validation/projectInput';
import type { Project, CreateProjectResponse } from '@/lib/types/api';
import { apiFetch, ApiClientError } from '@/lib/api/client';

interface CreateProjectDialogProps {
  open: boolean;
  onClose: () => void;
  onCreated?: (project: Project) => void;
  onCreate?: (project: Project) => void;
}

export function CreateProjectDialog({
  open,
  onClose,
  onCreated,
  onCreate,
}: CreateProjectDialogProps) {
  const [name, setName] = useState('');
  const [idea, setIdea] = useState('');
  const [description, setDescription] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState<{
    message: string;
    requestId?: string;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const validate = useCallback((): boolean => {
    const result = validateProjectInput({ name, idea, description });
    const newErrors: Record<string, string> = {};

    for (const err of result.errors) {
      newErrors[err.field] = err.message;
    }

    setErrors(newErrors);
    return result.valid;
  }, [name, idea, description]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setGeneralError(null);
    if (!validate()) return;

    setSubmitting(true);
    try {
      const response = await apiFetch<CreateProjectResponse>('/api/projects', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          idea: idea.trim() || null,
          description: description.trim() || null,
        }),
      });

      setName('');
      setIdea('');
      setDescription('');
      setErrors({});
      setGeneralError(null);
      if (onCreated) onCreated(response.project);
      if (onCreate) onCreate(response.project);
      onClose();
    } catch (err) {
      if (
        err instanceof ApiClientError &&
        err.code === 'VALIDATION_ERROR' &&
        err.details
      ) {
        const fieldErrors: Record<string, string> = {};
        for (const detail of err.details) {
          const field = detail.path.replace(/^body\./, '');
          fieldErrors[field] = detail.message;
        }
        setErrors(fieldErrors);
      } else if (err instanceof ApiClientError) {
        setGeneralError({
          message: err.message,
          requestId: err.requestId,
        });
      } else {
        setGeneralError({
          message: 'Failed to create project. Please try again.',
        });
      }
    } finally {
      setSubmitting(false);
    }
  }

  function handleClose() {
    setErrors({});
    setGeneralError(null);
    onClose();
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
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
          {generalError && (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-sm text-red-300 space-y-1">
              <div className="flex items-start space-x-2">
                <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{generalError.message}</span>
              </div>
              {generalError.requestId && (
                <p className="text-[11px] font-mono text-slate-500 pl-6">
                  Request ID: {generalError.requestId}
                </p>
              )}
            </div>
          )}

          {/* Name */}
          <div className="space-y-1.5">
            <label
              htmlFor="project-name"
              className="block text-sm font-medium text-slate-300"
            >
              Project name <span className="text-red-400">*</span>
            </label>
            <input
              id="project-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="My awesome app"
              maxLength={LIMITS.projectNameMax + 10}
              className="w-full px-3 py-2.5 rounded-lg bg-canvas-card border border-canvas-border text-slate-100 placeholder:text-slate-500 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange min-h-[44px]"
              autoFocus
            />
            <div className="flex justify-between">
              {errors.name ? (
                <span className="text-xs text-red-400 flex items-center space-x-1">
                  <AlertTriangle className="w-3 h-3" />
                  <span>{errors.name}</span>
                </span>
              ) : (
                <span />
              )}
              <span className="text-xs text-slate-500 font-mono">
                {name.trim().length}/{LIMITS.projectNameMax}
              </span>
            </div>
          </div>

          {/* Idea */}
          <div className="space-y-1.5">
            <label
              htmlFor="project-idea"
              className="block text-sm font-medium text-slate-300"
            >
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
              ) : (
                <span />
              )}
              <span className="text-xs text-slate-500 font-mono">
                {idea.length}/{LIMITS.ideaMax}
              </span>
            </div>
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <label
              htmlFor="project-desc"
              className="block text-sm font-medium text-slate-300"
            >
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
              ) : (
                <span />
              )}
              <span className="text-xs text-slate-500 font-mono">
                {description.length}/{LIMITS.descriptionMax}
              </span>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end space-x-3 pt-2">
            <button
              type="button"
              onClick={handleClose}
              disabled={submitting}
              className="px-4 py-2.5 rounded-lg text-sm font-medium text-slate-300 hover:text-white bg-canvas-card border border-canvas-border hover:border-slate-600 transition-colors min-h-[44px]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-lg text-sm font-semibold bg-brand-orange text-white hover:bg-brand-orange-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors min-h-[44px]"
            >
              {submitting ? 'Creating…' : 'Create project'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
