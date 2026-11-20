'use client';

import React, { useState } from 'react';
import { Send, AlertTriangle } from 'lucide-react';
import { LIMITS, validateChatMessage } from '@/lib/validation/projectInput';

interface ChatComposerProps {
  onSend: (content: string) => Promise<boolean> | boolean;
  disabled?: boolean;
  error?: string | null;
}

/**
 * Chat composer with validation limit.
 * Keeps typed text if sending fails (never clears on error).
 */
export function ChatComposer({ onSend, disabled, error }: ChatComposerProps) {
  const [content, setContent] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (disabled) return;
    const validation = validateChatMessage(content);
    if (!validation.valid) return;

    // Send content; keep text in composer if it fails
    const success = await onSend(content.trim());
    if (success) {
      setContent('');
    }
  }

  const charCount = content.length;
  const overLimit = charCount > LIMITS.chatMessageMax;
  const isValid = validateChatMessage(content).valid;

  return (
    <div className="border-t border-canvas-border bg-canvas-surface/80 px-4 py-3">
      {error && (
        <div
          role="alert"
          className="flex items-center space-x-2 mb-2 px-3 py-2 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300"
        >
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      <form onSubmit={handleSubmit} className="flex items-end space-x-2">
        <div className="flex-1 relative">
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Type your message…"
            rows={2}
            disabled={disabled}
            className="w-full px-3 py-2.5 rounded-lg bg-canvas-card border border-canvas-border text-slate-100 placeholder:text-slate-500 text-sm resize-none focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange disabled:opacity-50 min-h-[44px]"
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSubmit(e);
              }
            }}
          />
          <span
            className={`absolute bottom-1.5 right-2 text-[10px] font-mono ${
              overLimit ? 'text-red-400' : 'text-slate-600'
            }`}
          >
            {charCount}/{LIMITS.chatMessageMax}
          </span>
        </div>
        <button
          type="submit"
          disabled={disabled || overLimit || !isValid}
          className="p-2.5 rounded-lg bg-brand-orange text-white hover:bg-brand-orange-hover disabled:opacity-40 disabled:cursor-not-allowed transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center shrink-0"
          aria-label="Send message"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
}
