'use client';

import React, { useEffect, useRef } from 'react';
import type { ProjectMessage } from '@/lib/types/api';

interface MessageListProps {
  messages: ProjectMessage[];
  pending?: boolean;
}

export function MessageList({ messages, pending }: MessageListProps) {
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, pending]);

  return (
    <div className="flex-1 overflow-y-auto px-4 py-6 space-y-4">
      {messages.length === 0 && !pending ? (
        <p className="py-16 text-center text-sm text-neutral-400">
          Ceritakan ide aplikasimu.
        </p>
      ) : (
        messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex max-w-3xl ${
              msg.role === 'user' ? 'ml-auto justify-end' : ''
            }`}
          >
            {/* Bubble */}
            <div
              className={`rounded-lg px-4 py-3 text-sm leading-relaxed max-w-[85%] whitespace-pre-wrap break-words ${
                msg.role === 'user'
                  ? 'bg-canvas-muted text-neutral-100'
                  : 'bg-canvas-card border border-canvas-border text-neutral-200'
              }`}
            >
              {msg.content}
              <div className="mt-1.5 text-[10px] text-neutral-500">
                {new Date(msg.created_at).toLocaleTimeString('id-ID', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </div>
            </div>
          </div>
        ))
      )}

      {/* Pending indicator — typing indicator, never shows an optimistic assistant message */}
      {pending && (
        <div className="flex items-start space-x-3 max-w-3xl">
          <div className="rounded-lg px-4 py-3 bg-canvas-card border border-canvas-border">
            <div className="flex space-x-1.5" role="status" aria-label="AI sedang menulis">
              <span className="w-2 h-2 rounded-full bg-neutral-500 animate-bounce" style={{ animationDelay: '0ms' }} />
              <span className="w-2 h-2 rounded-full bg-neutral-500 animate-bounce" style={{ animationDelay: '150ms' }} />
              <span className="w-2 h-2 rounded-full bg-neutral-500 animate-bounce" style={{ animationDelay: '300ms' }} />
            </div>
          </div>
        </div>
      )}

      <div ref={messagesEndRef} aria-hidden="true" />
    </div>
  );
}
