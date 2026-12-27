'use client';

import React, { useState, useCallback, useEffect } from 'react';
import { X, AlertTriangle } from 'lucide-react';
import { LIMITS, validateProjectInput } from '@/lib/validation/projectInput';
import type { Project } from '@/lib/types/api';
import { ApiClientError } from '@/lib/api/client';
import { createProject, deleteProject, updateProject } from '@/lib/api/projects';

interface ProjectDialogProps {
  /** Edit this project. Omit to create a new one. */
  project?: Project;
  onClose: () => void;
  onSaved: (project: Project) => void;
  onDeleted?: (projectId: string) => void;
}

function terjemahkanPesanValidasi(pesan: string): string {
  if (pesan === 'Project name is required.') return 'Nama proyek wajib diisi.';
  const nama = pesan.match(/^Name must be (\d+) characters or less/);
  if (nama) return `Nama maksimal ${nama[1]} karakter.`;
  const ide = pesan.match(/^Idea must be (\d+) characters or less/);
  if (ide) return `Ide maksimal ${ide[1]} karakter.`;
  const deskripsi = pesan.match(/^Description must be (\d+) characters or less/);
  if (deskripsi) return `Deskripsi maksimal ${deskripsi[1]} karakter.`;
  return pesan;
}

/** Mount only while open; form state starts from `project`. */
export function ProjectDialog({
  project,
  onClose,
  onSaved,
  onDeleted,
}: ProjectDialogProps) {
  const [name, setName] = useState(project?.name ?? '');
  const [idea, setIdea] = useState(project?.idea ?? '');
  const [description, setDescription] = useState(project?.description ?? '');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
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
      const input = {
        name: name.trim(),
        idea: idea.trim() || null,
        description: description.trim() || null,
      };
      const saved = project
        ? await updateProject(project.id, input)
        : await createProject(input);
      onSaved(saved);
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
      } else {
        setGeneralError({
          message: 'Gagal menyimpan proyek. Coba lagi.',
          requestId: err instanceof ApiClientError ? err.requestId : undefined,
        });
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete() {
    if (!project) return;
    setDeleting(true);
    setGeneralError(null);
    try {
      await deleteProject(project.id);
    } catch (err) {
      // Already gone (for example deleted in another tab): same outcome.
      if (!(err instanceof ApiClientError && err.code === 'NOT_FOUND')) {
        setGeneralError({
          message: 'Gagal menghapus proyek. Coba lagi.',
          requestId: err instanceof ApiClientError ? err.requestId : undefined,
        });
        setDeleting(false);
        return;
      }
    }
    onDeleted?.(project.id);
    onClose();
  }

  const busy = submitting || deleting;

  function handleClose() {
    if (!busy) onClose();
  }

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !busy) onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [busy, onClose]);

  return (
    <div
      className="fixed inset-0 z-50 !mt-0 flex items-center justify-center bg-black/60 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-dialog-title"
    >
      <div className="w-full max-w-lg max-h-full overflow-y-auto rounded-lg bg-canvas-surface border border-canvas-border shadow-lg">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-canvas-border">
          <h2 id="project-dialog-title" className="text-base font-bold text-white">
            {project ? 'Ubah proyek' : 'Proyek baru'}
          </h2>
          <button
            type="button"
            onClick={handleClose}
            className="p-2 rounded-md text-neutral-400 hover:text-white hover:bg-canvas-card transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center"
            aria-label="Tutup dialog"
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
                <p className="text-[11px] text-neutral-500 pl-6">
                  Request ID: {generalError.requestId}
                </p>
              )}
            </div>
          )}

          {/* Name */}
          <div className="space-y-1.5">
            <label
              htmlFor="project-name"
              className="block text-sm font-medium text-neutral-300"
            >
              Nama proyek <span className="text-red-400">*</span>
            </label>
            <input
              id="project-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Aplikasi Kasir UMKM"
              maxLength={LIMITS.projectNameMax + 10}
              className="w-full px-3 py-2.5 rounded-lg bg-canvas-card border border-canvas-border text-neutral-100 placeholder:text-neutral-500 text-base focus:outline-none focus-visible:ring-2 focus-visible:ring-accent min-h-[44px]"
              autoFocus
            />
            <div className="flex justify-between">
              {errors.name ? (
                <span className="text-xs text-red-400 flex items-center space-x-1">
                  <AlertTriangle className="w-3 h-3" />
                  <span>{terjemahkanPesanValidasi(errors.name)}</span>
                </span>
              ) : (
                <span />
              )}
              {name.trim().length > LIMITS.projectNameMax * 0.8 && (
                <span className="text-xs text-neutral-500">
                  {name.trim().length}/{LIMITS.projectNameMax}
                </span>
              )}
            </div>
          </div>

          {/* Idea */}
          <div className="space-y-1.5">
            <label
              htmlFor="project-idea"
              className="block text-sm font-medium text-neutral-300"
            >
              Ide
            </label>
            <textarea
              id="project-idea"
              value={idea}
              onChange={(e) => setIdea(e.target.value)}
              placeholder="Apa yang mau kamu buat?"
              rows={3}
              className="w-full px-3 py-2.5 rounded-lg bg-canvas-card border border-canvas-border text-neutral-100 placeholder:text-neutral-500 text-base resize-y focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            />
            <div className="flex justify-between">
              {errors.idea ? (
                <span className="text-xs text-red-400 flex items-center space-x-1">
                  <AlertTriangle className="w-3 h-3" />
                  <span>{terjemahkanPesanValidasi(errors.idea)}</span>
                </span>
              ) : (
                <span />
              )}
              {idea.length > LIMITS.ideaMax * 0.8 && (
                <span className="text-xs text-neutral-500">
                  {idea.length}/{LIMITS.ideaMax}
                </span>
              )}
            </div>
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <label
              htmlFor="project-desc"
              className="block text-sm font-medium text-neutral-300"
            >
              Deskripsi (opsional)
            </label>
            <textarea
              id="project-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              className="w-full px-3 py-2.5 rounded-lg bg-canvas-card border border-canvas-border text-neutral-100 placeholder:text-neutral-500 text-base resize-y focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            />
            <div className="flex justify-between">
              {errors.description ? (
                <span className="text-xs text-red-400 flex items-center space-x-1">
                  <AlertTriangle className="w-3 h-3" />
                  <span>{terjemahkanPesanValidasi(errors.description)}</span>
                </span>
              ) : (
                <span />
              )}
              {description.length > LIMITS.descriptionMax * 0.8 && (
                <span className="text-xs text-neutral-500">
                  {description.length}/{LIMITS.descriptionMax}
                </span>
              )}
            </div>
          </div>

          {/* Actions */}
          {confirmDelete ? (
            <div className="space-y-3 pt-2" role="alert">
              <p className="text-sm text-neutral-200">
                Chat, plan, alur kerja, dan dokumen di proyek ini ikut terhapus
                dan tidak bisa dikembalikan.
              </p>
              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  autoFocus
                  onClick={() => setConfirmDelete(false)}
                  disabled={deleting}
                  className="px-4 py-2.5 rounded-full text-sm font-medium text-neutral-300 hover:text-white bg-canvas-card border border-canvas-border hover:border-neutral-600 disabled:opacity-50 transition-colors min-h-[44px]"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={deleting}
                  className="px-4 py-2.5 rounded-full text-sm font-semibold bg-red-600 text-white hover:bg-red-700 disabled:opacity-50 transition-colors min-h-[44px]"
                >
                  {deleting ? 'Menghapus…' : 'Hapus permanen'}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3 pt-2">
              {project && (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  disabled={busy}
                  className="-ml-2 px-2 py-2.5 rounded-full text-sm font-medium text-red-400 hover:text-red-300 disabled:opacity-50 transition-colors min-h-[44px]"
                >
                  Hapus
                </button>
              )}
              <button
                type="button"
                onClick={handleClose}
                disabled={busy}
                className="ml-auto px-4 py-2.5 rounded-full text-sm font-medium text-neutral-300 hover:text-white bg-canvas-card border border-canvas-border hover:border-neutral-600 transition-colors min-h-[44px]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-5 py-2.5 rounded-full text-sm font-semibold bg-accent text-neutral-950 hover:bg-accent-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors min-h-[44px]"
              >
                {submitting ? 'Menyimpan…' : project ? 'Simpan' : 'Buat proyek'}
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
