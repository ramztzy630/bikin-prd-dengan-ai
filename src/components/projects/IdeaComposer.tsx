'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowUp, Loader2, MessageCircle, SquarePen } from 'lucide-react';
import { FolderTab } from '@/components/ui';
import { createProject } from '@/lib/api/projects';
import { storeIdeaDraft } from '@/lib/ideaDraft';
import { LIMITS, projectNameFromIdea } from '@/lib/validation/projectInput';

/** Creates a project from one sentence and opens its chat. */
export function IdeaComposer({ onOpenForm }: { onOpenForm: () => void }) {
  const router = useRouter();
  const [idea, setIdea] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const text = idea.trim();
    if (!text || submitting) return;
    setSubmitting(true);
    setError(false);
    try {
      const project = await createProject({
        name: projectNameFromIdea(text),
        idea: text,
      });
      storeIdeaDraft(project.id, text);
      router.push(`/projects/${project.id}`);
    } catch {
      setError(true);
      setSubmitting(false);
    }
  }

  return (
    <div>
      <div className="flex items-end">
        <FolderTab>
          <MessageCircle aria-hidden className="h-4 w-4" />
          Chat
        </FolderTab>
        <button
          type="button"
          onClick={onOpenForm}
          className="ml-4 flex min-h-[44px] items-center gap-2 rounded-full px-3 text-sm font-medium text-neutral-400 hover:text-white"
        >
          <SquarePen aria-hidden className="h-4 w-4" />
          Isi formulir
        </button>
      </div>
      <form
        onSubmit={handleSubmit}
        className="rounded-3xl rounded-tl-none border border-canvas-border bg-canvas-surface p-3 focus-within:border-neutral-600"
      >
        <textarea
          value={idea}
          onChange={(e) => setIdea(e.target.value)}
          maxLength={LIMITS.ideaMax}
          rows={3}
          disabled={submitting}
          aria-label="Ide aplikasimu"
          placeholder="Misalnya: aplikasi kasir untuk warung"
          className="block w-full resize-none bg-transparent px-2 py-2 text-base text-neutral-100 placeholder:text-neutral-500 focus:outline-none disabled:opacity-60"
        />
        <div className="flex items-center justify-end gap-3">
          {error && (
            <p role="alert" className="flex-1 px-2 text-sm text-red-300">
              Gagal membuat proyek. Coba lagi.
            </p>
          )}
          <button
            type="submit"
            disabled={submitting || !idea.trim()}
            aria-label="Mulai dari ide ini"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent text-neutral-950 transition-colors hover:bg-accent-hover disabled:bg-canvas-muted disabled:text-neutral-500"
          >
            {submitting ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <ArrowUp className="h-5 w-5" />
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
