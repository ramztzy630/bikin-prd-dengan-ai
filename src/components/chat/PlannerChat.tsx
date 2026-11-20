'use client';

import React, { useState, useEffect, useCallback } from 'react';
import type { ProjectMessage } from '@/lib/types/api';
import { ApiClientError } from '@/lib/api/client';
import {
  listProjectMessages,
  sendProjectMessage,
  formatChatErrorMessage,
} from '@/lib/api/messages';
import { LoadingState, ErrorState, NotFoundState } from '@/components/ui';
import { MessageList } from './MessageList';
import { ChatComposer } from './ChatComposer';

interface PlannerChatProps {
  projectId: string;
  onNotFound?: () => void;
}

interface MessagesFetchError {
  code?: string;
  message: string;
  requestId?: string;
}

export function PlannerChat({ projectId, onNotFound }: PlannerChatProps) {
  const [messages, setMessages] = useState<ProjectMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<MessagesFetchError | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [notFound, setNotFound] = useState(false);

  const fetchMessages = useCallback(async () => {
    setLoading(true);
    setFetchError(null);
    setNotFound(false);

    try {
      const data = await listProjectMessages(projectId);
      setMessages(data.messages || []);
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.status === 404 || err.code === 'NOT_FOUND') {
          setNotFound(true);
          onNotFound?.();
          return;
        }
        if (err.status === 401 || err.code === 'UNAUTHORIZED') {
          // apiFetch redirects to /login in browser environments
          return;
        }
        setFetchError({
          code: err.code,
          message: err.message || 'Terjadi kesalahan. Coba lagi.',
          requestId: err.requestId,
        });
      } else {
        setFetchError({
          code: 'INTERNAL_ERROR',
          message: 'Terjadi kesalahan. Coba lagi.',
        });
      }
    } finally {
      setLoading(false);
    }
  }, [projectId, onNotFound]);

  useEffect(() => {
    fetchMessages();
  }, [fetchMessages]);

  async function handleSend(content: string): Promise<boolean> {
    setSendError(null);
    setPending(true);

    try {
      const data = await sendProjectMessage(projectId, content);
      setMessages((prev) => [...prev, data.userMessage, data.assistantMessage]);
      setPending(false);
      return true;
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.status === 404 || err.code === 'NOT_FOUND') {
          setNotFound(true);
          onNotFound?.();
          setPending(false);
          return false;
        }
      }
      const formatted = formatChatErrorMessage(err);
      setSendError(formatted);
      setPending(false);
      return false;
    }
  }

  if (notFound) {
    return (
      <div className="flex-1 flex items-center justify-center min-h-[400px]">
        <NotFoundState
          title="Project not found"
          message="This project does not exist or you do not have permission to view it."
          backHref="/dashboard"
          backLabel="Back to projects"
        />
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center min-h-[400px]">
        <LoadingState message="Memuat percakapan…" />
      </div>
    );
  }

  if (fetchError) {
    return (
      <div className="flex-1 flex items-center justify-center min-h-[400px]">
        <div className="space-y-4">
          <ErrorState
            title={fetchError.code ? `Error: ${fetchError.code}` : 'Terjadi kesalahan'}
            message={fetchError.message}
            onRetry={fetchMessages}
          />
          {fetchError.requestId && (
            <p className="text-center text-xs font-mono text-slate-500">
              Request ID: {fetchError.requestId}
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full min-h-[500px]">
      <MessageList messages={messages} pending={pending} />
      <ChatComposer onSend={handleSend} disabled={pending} error={sendError} />
    </div>
  );
}
