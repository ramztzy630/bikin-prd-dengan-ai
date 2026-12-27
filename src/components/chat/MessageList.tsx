'use client';

import React, { useEffect, useRef } from 'react';
import type { ProjectMessage } from '@/lib/types/api';

interface MessageListProps {
  messages: ProjectMessage[];
  pending?: boolean;
  /** The message being sent, shown until the server returns it. */
  pendingText?: string;
}

const USER_BUBBLE =
  'ml-auto w-fit max-w-[85%] whitespace-pre-wrap break-words rounded-3xl rounded-br-lg border border-canvas-border bg-canvas-surface px-4 py-3 text-[15px] leading-relaxed text-neutral-100';

export function MessageList({ messages, pending, pendingText }: MessageListProps) {
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, pending]);

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-3xl space-y-7 px-4 py-6">
      {messages.length === 0 && !pending ? (
        <p className="py-16 text-center text-sm text-neutral-400">
          Ceritakan ide aplikasimu.
        </p>
      ) : (
        messages.map((msg) => {
          const time = (
            <div className="mt-1.5 text-[11px] text-neutral-500">
              {new Date(msg.created_at).toLocaleTimeString('id-ID', {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </div>
          );
          return msg.role === 'user' ? (
            <div key={msg.id} className={USER_BUBBLE}>
              {msg.content}
              {time}
            </div>
          ) : (
            <div
              key={msg.id}
              className="whitespace-pre-wrap break-words text-[15px] leading-relaxed text-neutral-300"
            >
              {msg.content}
              {time}
            </div>
          );
        })
      )}

      {pending && pendingText && <div className={USER_BUBBLE}>{pendingText}</div>}

      {/* Pending indicator — typing indicator, never shows an optimistic assistant message */}
      {pending && (
        <div>
          <div>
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
    </div>
  );
}
