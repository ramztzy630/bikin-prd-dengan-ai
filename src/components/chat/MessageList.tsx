'use client';

import React from 'react';
import type { ProjectMessage } from '@/lib/types/api';
import { User, Sparkles } from 'lucide-react';

interface MessageListProps {
  messages: ProjectMessage[];
  pending?: boolean;
}

export function MessageList({ messages, pending }: MessageListProps) {
  return (
    <div className="flex-1 overflow-y-auto px-4 py-6 space-y-4">
      {messages.map((msg) => (
        <div
          key={msg.id}
          className={`flex items-start space-x-3 max-w-3xl ${
            msg.role === 'user' ? 'ml-auto flex-row-reverse space-x-reverse' : ''
          }`}
        >
          {/* Avatar */}
          <div
            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
              msg.role === 'user'
                ? 'bg-brand-orange-muted border border-brand-orange/30'
                : 'bg-canvas-card border border-canvas-border'
            }`}
          >
            {msg.role === 'user' ? (
              <User className="w-4 h-4 text-brand-orange" />
            ) : (
              <Sparkles className="w-4 h-4 text-brand-accent" />
            )}
          </div>

          {/* Bubble */}
          <div
            className={`rounded-lg px-4 py-3 text-sm leading-relaxed max-w-[85%] ${
              msg.role === 'user'
                ? 'bg-brand-orange/10 border border-brand-orange/20 text-slate-100'
                : 'bg-canvas-card border border-canvas-border text-slate-200'
            }`}
          >
            {msg.content.split('\n').map((line, i) => (
              <React.Fragment key={i}>
                {line}
                {i < msg.content.split('\n').length - 1 && <br />}
              </React.Fragment>
            ))}
            <div className="mt-1.5 text-[10px] text-slate-500 font-mono">
              {new Date(msg.created_at).toLocaleTimeString('en-US', {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </div>
          </div>
        </div>
      ))}

      {/* Pending indicator — never shows an optimistic assistant message */}
      {pending && (
        <div className="flex items-start space-x-3 max-w-3xl">
          <div className="w-8 h-8 rounded-lg bg-canvas-card border border-canvas-border flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4 text-brand-accent" />
          </div>
          <div className="rounded-lg px-4 py-3 bg-canvas-card border border-canvas-border">
            <div className="flex space-x-1.5" role="status" aria-label="AI is thinking">
              <span className="w-2 h-2 rounded-full bg-slate-500 animate-bounce" style={{ animationDelay: '0ms' }} />
              <span className="w-2 h-2 rounded-full bg-slate-500 animate-bounce" style={{ animationDelay: '150ms' }} />
              <span className="w-2 h-2 rounded-full bg-slate-500 animate-bounce" style={{ animationDelay: '300ms' }} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
