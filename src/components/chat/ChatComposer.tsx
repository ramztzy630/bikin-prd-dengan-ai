'use client';

import React from 'react';
import { ArrowUp, AlertTriangle } from 'lucide-react';
import { LIMITS, validateChatMessage } from '@/lib/validation/projectInput';

interface ChatComposerProps {
  value: string;
  onChange: (value: string) => void;
  onSend: (content: string) => void;
  disabled?: boolean;
  error?: string | null;
}

/**
 * Chat composer with validation limit.
 * The parent owns the text, so a failed send can give it back.
 */
export function ChatComposer({
  value: content,
  onChange,
  onSend,
  disabled,
  error,
}: ChatComposerProps) {
  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (disabled) return;
    const validation = validateChatMessage(content);
    if (!validation.valid) return;

    onSend(content.trim());
  }

  const charCount = content.length;
  const overLimit = charCount > LIMITS.chatMessageMax;
  const isValid = validateChatMessage(content).valid;

  return (
    <div className="mx-auto w-full max-w-3xl shrink-0 px-2 pb-2 sm:px-4 sm:pb-6">
      {error && (
        <div
          role="alert"
          className="flex items-center space-x-2 mb-2 px-3 py-2 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300"
        >
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      <form
        onSubmit={handleSubmit}
        className="rounded-3xl border border-canvas-border bg-canvas-surface p-2 focus-within:border-neutral-600"
      >
        <textarea
          value={content}
          onChange={(e) => onChange(e.target.value)}
          aria-label="Tulis pesan"
          placeholder="Tulis pesan…"
          rows={2}
          disabled={disabled}
          className="block w-full resize-none bg-transparent px-3 pt-2 text-base text-neutral-100 placeholder:text-neutral-500 focus:outline-none disabled:opacity-50"
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              handleSubmit(e);
            }
          }}
        />
        <div className="flex items-center justify-end gap-3">
          {charCount > LIMITS.chatMessageMax * 0.8 && (
            <span
              className={`text-xs ${overLimit ? 'text-red-400' : 'text-neutral-500'}`}
            >
              {charCount}/{LIMITS.chatMessageMax}
            </span>
          )}
          <button
            type="submit"
            disabled={disabled || overLimit || !isValid}
            aria-label="Kirim pesan"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent text-neutral-950 transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:bg-canvas-muted disabled:text-neutral-500"
          >
            <ArrowUp className="h-5 w-5" />
          </button>
        </div>
      </form>
    </div>
  );
}
