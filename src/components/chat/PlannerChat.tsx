'use client';

import React, { useState } from 'react';
import type { ProjectMessage } from '@/lib/types/api';
import { MOCK_MESSAGES } from '@/lib/mock/data';
import { MessageList } from './MessageList';
import { ChatComposer } from './ChatComposer';

interface PlannerChatProps {
  projectId: string;
}

export function PlannerChat({ projectId }: PlannerChatProps) {
  // MOCK: initialize with mock messages
  const [messages, setMessages] = useState<ProjectMessage[]>(MOCK_MESSAGES);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSend(content: string): Promise<boolean> {
    setError(null);
    setPending(true);

    try {
      // CONTRACT: Server does not stream in v1.
      // Contract says: Never show an optimistic assistant message.
      // Persist both user and assistant message only after successful response.
      // Simulate network roundtrip with mock response:
      await new Promise((resolve) => setTimeout(resolve, 1000));

      const now = new Date().toISOString();
      const userMsg: ProjectMessage = {
        id: `mock-msg-${crypto.randomUUID()}`,
        project_id: projectId,
        user_id: 'mock-user-00000000-0000-0000-0000-000000000001',
        role: 'user',
        content,
        created_at: now,
      };

      const assistantMsg: ProjectMessage = {
        id: `mock-msg-${crypto.randomUUID()}`,
        project_id: projectId,
        user_id: 'mock-user-00000000-0000-0000-0000-000000000001',
        role: 'assistant',
        content: `[MOCK AI RESPONSE]\n\nReceived your input:\n"${content}"\n\nI will incorporate this into the next plan iteration. You can generate or update the plan in the Plan tab.`,
        created_at: new Date(Date.now() + 500).toISOString(),
      };

      // Both user and assistant messages added together after success
      setMessages((prev) => [...prev, userMsg, assistantMsg]);
      setPending(false);
      return true;
    } catch {
      setError('Failed to send message. Your message text is retained in the composer so you can retry.');
      setPending(false);
      return false;
    }
  }

  return (
    <div className="flex flex-col h-full min-h-[500px]">
      <div className="px-4 py-2 bg-amber-500/10 border-b border-amber-500/20 text-xs text-amber-300 font-mono">
        MOCK PLANNER CHAT — responses are simulated locally
      </div>
      <MessageList messages={messages} pending={pending} />
      <ChatComposer onSend={handleSend} disabled={pending} error={error} />
    </div>
  );
}
