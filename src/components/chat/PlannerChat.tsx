'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import type { ProjectMessage } from '@/lib/types/api';
import { ApiClientError } from '@/lib/api/client';
import {
  listProjectMessages,
  sendProjectMessage,
  formatChatErrorMessage,
} from '@/lib/api/messages';
import { takeIdeaDraft } from '@/lib/ideaDraft';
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
  const [draft, setDraft] = useState('');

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

  async function handleSend(content: string): Promise<void> {
    setDraft(content);
    setSendError(null);
    setPending(true);

    try {
      const data = await sendProjectMessage(projectId, content);
      setMessages((prev) => [...prev, data.userMessage, data.assistantMessage]);
      setDraft('');
      setPending(false);
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.status === 404 || err.code === 'NOT_FOUND') {
          setNotFound(true);
          onNotFound?.();
          setPending(false);
          return;
        }
      }
      const formatted = formatChatErrorMessage(err);
      setSendError(formatted);
      setPending(false);
    }
  }

  // First visit after typing an idea on the dashboard: send it right away.
  const handleSendRef = useRef(handleSend);
  handleSendRef.current = handleSend;
  useEffect(() => {
    if (loading || fetchError || notFound) return;
    const idea = takeIdeaDraft(projectId);
    if (idea && messages.length === 0) void handleSendRef.current(idea);
    // Only when loading finishes; later messages must not trigger it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, projectId]);

  if (notFound) {
    return (
      <div className="flex-1 flex items-center justify-center min-h-[400px]">
        <NotFoundState
          title="Proyek tidak ditemukan"
          message="Proyek ini tidak ada atau kamu tidak punya akses."
          backHref="/dashboard"
          backLabel="Kembali ke proyek"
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
            title="Gagal memuat percakapan"
            message={fetchError.message}
            onRetry={fetchMessages}
          />
          {fetchError.requestId && (
            <p className="text-center text-xs text-neutral-500">
              Request ID: {fetchError.requestId}
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <MessageList messages={messages} pending={pending} pendingText={draft} />
      <ChatComposer
        value={pending ? '' : draft}
        onChange={setDraft}
        onSend={handleSend}
        disabled={pending} error={sendError} />
    </div>
  );
}
