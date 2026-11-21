'use client';

import React, { useState } from 'react';
import { FileText, Clock, FileCode, CheckCircle2 } from 'lucide-react';
import { MOCK_DOCUMENT_SUMMARIES, MOCK_DOCUMENT_CONTENT } from '@/lib/mock/data';
import type { DocumentSummary } from '@/lib/types/api';
import { MarkdownPreview } from './MarkdownPreview';

const MOCK_DOC_CONTENTS: Record<string, string> = {
  'PRD.md': MOCK_DOCUMENT_CONTENT.content,
  'BRIEF.md': `# Product Brief — E-Commerce Mobile App

## Pitch
A streamlined marketplace connecting local craft artisans directly with buyers.

## Problem
Local artisans lack simple digital storefronts to sell their handmade crafts without prohibitive platform fees.

## Target Audience
Indie artisans, handmade goods collectors, and conscious consumers.
`,
  'AGENTS.md': `# AGENTS.md — Implementation Guidelines

## Core Principles
1. Never commit API keys or secret files.
2. Build UI against typed API contracts.
3. Validate all structured outputs.
`,
  'ARCHITECTURE.md': `# Architecture Overview

- **Frontend:** Next.js App Router, Tailwind CSS, React Flow.
- **Backend:** Next.js Route Handlers, Supabase PostgreSQL, RLS.
- **AI Provider:** CIORA REST API (go/gemini-3.8-flash).
`,
  'SECURITY.md': `# Security Policy

- CIORA API keys are stored only server-side.
- Zero client-accessible secrets.
- All database operations are protected by Supabase RLS.
`,
};

export function DocumentsView() {
  const [documents] = useState<DocumentSummary[]>(MOCK_DOCUMENT_SUMMARIES);
  const [selectedFile, setSelectedFile] = useState<string>('PRD.md');

  const activeDoc = documents.find((d) => d.file_name === selectedFile) ?? documents[0];
  const activeContent = MOCK_DOC_CONTENTS[activeDoc.file_name] ?? `# ${activeDoc.file_name}\n\nContent preview placeholder.`;

  return (
    <div className="flex-1 flex flex-col md:flex-row h-full min-h-[550px] divide-y md:divide-y-0 md:divide-x divide-canvas-border">
      {/* Sidebar: Documents list */}
      <aside className="w-full md:w-72 lg:w-80 shrink-0 bg-canvas-surface/40 p-3 sm:p-4 space-y-2 overflow-y-auto">
        <div className="flex items-center justify-between px-2 py-1">
          <span className="text-xs font-mono uppercase text-slate-400 tracking-wider">
            Dokumen Tersedia
          </span>
          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700">
            {documents.length} berkas
          </span>
        </div>

        <div className="space-y-1">
          {documents.map((doc) => {
            const isSelected = doc.file_name === activeDoc.file_name;
            return (
              <button
                key={doc.id}
                type="button"
                onClick={() => setSelectedFile(doc.file_name)}
                className={`w-full flex items-center justify-between p-3 rounded-lg text-left text-sm transition-colors min-h-[44px] ${
                  isSelected
                    ? 'bg-canvas-card border border-brand-orange/40 text-white shadow-sm'
                    : 'text-slate-300 hover:text-white hover:bg-canvas-card/60 border border-transparent'
                }`}
              >
                <div className="flex items-center space-x-2.5 min-w-0">
                  <FileText
                    className={`w-4 h-4 shrink-0 ${
                      isSelected ? 'text-brand-orange' : 'text-slate-500'
                    }`}
                  />
                  <span className="font-mono text-xs truncate">
                    {doc.file_name}
                  </span>
                </div>
                <div className="flex items-center space-x-2 shrink-0">
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700">
                    v{doc.version}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Main Preview Area */}
      <main className="flex-1 flex flex-col overflow-y-auto p-4 sm:p-6 lg:p-8 bg-canvas-bg/80">
        {/* Document Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 mb-6 border-b border-canvas-border">
          <div className="space-y-1">
            <div className="flex items-center space-x-2.5">
              <FileCode className="w-5 h-5 text-brand-orange" />
              <h2 className="text-base sm:text-lg font-bold font-mono text-white">
                {activeDoc.file_name}
              </h2>
              <span className="text-xs font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                versi {activeDoc.version}
              </span>
            </div>
            <div className="flex items-center space-x-2 text-xs text-slate-400">
              <Clock className="w-3.5 h-3.5" />
              <span>
                Diperbarui {new Date(activeDoc.updated_at).toLocaleDateString('id-ID')}
              </span>
              <span>•</span>
              <span className="text-emerald-400 flex items-center space-x-1">
                <CheckCircle2 className="w-3 h-3" />
                <span>Konten Aman</span>
              </span>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <span className="px-2.5 py-1 rounded bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-mono">
              PRATINJAU CONTOH
            </span>
          </div>
        </div>

        {/* Rendered Sanitized Content */}
        <div className="flex-1 bg-canvas-card/40 border border-canvas-border rounded-xl p-5 sm:p-8">
          <MarkdownPreview content={activeContent} />
        </div>
      </main>
    </div>
  );
}
