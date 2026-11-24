'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  FileText,
  FileCode,
  Clock,
  Download,
  Pencil,
  RefreshCw,
  Save,
  X,
} from 'lucide-react';
import type { DocumentSummary, ProjectDocument } from '@/lib/types/api';
import { ApiClientError } from '@/lib/api/client';
import {
  listDocuments,
  getDocument,
  generateDocuments,
  updateDocument,
  exportDocuments,
  formatDocumentErrorMessage,
} from '@/lib/api/documents';
import {
  LoadingState,
  EmptyState,
  ErrorState,
  NotFoundState,
} from '@/components/ui';
import { MarkdownPreview } from './MarkdownPreview';

interface DocumentsViewProps {
  projectId: string;
  onNotFound?: () => void;
}

interface DocError {
  message: string;
  requestId?: string;
}

const MAX_CONTENT_LENGTH = 200_000;

function toDocError(err: unknown): DocError {
  if (err instanceof ApiClientError) {
    return {
      message: formatDocumentErrorMessage(err),
      requestId: err.requestId || undefined,
    };
  }
  return { message: formatDocumentErrorMessage(err) };
}

function isNotFoundError(err: unknown): boolean {
  return (
    err instanceof ApiClientError &&
    (err.status === 404 || err.code === 'NOT_FOUND')
  );
}

export function DocumentsView({ projectId, onNotFound }: DocumentsViewProps) {
  const [documents, setDocuments] = useState<DocumentSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeDoc, setActiveDoc] = useState<ProjectDocument | null>(null);

  const [loading, setLoading] = useState(true);
  const [loadingDoc, setLoadingDoc] = useState(false);
  const [fetchError, setFetchError] = useState<DocError | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [actionError, setActionError] = useState<DocError | null>(null);

  const [generating, setGenerating] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [exporting, setExporting] = useState(false);

  const [editing, setEditing] = useState(false);
  const [editContent, setEditContent] = useState('');
  const [saving, setSaving] = useState(false);

  const selectDocument = useCallback(
    async (documentId: string) => {
      setLoadingDoc(true);
      setActionError(null);
      setEditing(false);
      try {
        const data = await getDocument(projectId, documentId);
        setActiveDoc(data.document);
        setSelectedId(data.document.id);
      } catch (err: unknown) {
        if (isNotFoundError(err)) {
          setNotFound(true);
          onNotFound?.();
          return;
        }
        setActionError(toDocError(err));
      } finally {
        setLoadingDoc(false);
      }
    },
    [projectId, onNotFound]
  );

  const fetchDocuments = useCallback(async () => {
    setLoading(true);
    setFetchError(null);
    setNotFound(false);

    try {
      const data = await listDocuments(projectId);
      const list = data.documents ?? [];
      setDocuments(list);

      if (list.length === 0) {
        setActiveDoc(null);
        setSelectedId(null);
        setLoading(false);
        return;
      }

      await selectDocument(list[0].id);
    } catch (err: unknown) {
      if (isNotFoundError(err)) {
        setNotFound(true);
        onNotFound?.();
        return;
      }
      if (err instanceof ApiClientError && err.status === 401) {
        return;
      }
      setFetchError(toDocError(err));
    } finally {
      setLoading(false);
    }
  }, [projectId, onNotFound, selectDocument]);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  useEffect(() => {
    if (!generating) {
      setElapsed(0);
      return;
    }
    setElapsed(0);
    const id = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [generating]);

  async function handleGenerate() {
    if (generating) return;

    setGenerating(true);
    setActionError(null);

    try {
      await generateDocuments(projectId);
      const data = await listDocuments(projectId);
      const list = data.documents ?? [];
      setDocuments(list);
      if (list.length > 0) {
        await selectDocument(list[0].id);
      }
    } catch (err: unknown) {
      if (isNotFoundError(err)) {
        setNotFound(true);
        onNotFound?.();
        return;
      }
      setActionError(toDocError(err));
    } finally {
      setGenerating(false);
    }
  }

  function startEditing() {
    if (!activeDoc) return;
    setEditContent(activeDoc.content);
    setEditing(true);
    setActionError(null);
  }

  async function handleSave() {
    if (!activeDoc || saving) return;

    setSaving(true);
    setActionError(null);

    try {
      const data = await updateDocument(projectId, activeDoc.id, {
        content: editContent,
      });
      setActiveDoc(data.document);
      setDocuments((prev) =>
        prev.map((d) =>
          d.id === data.document.id
            ? {
                ...d,
                version: data.document.version,
                updated_at: data.document.updated_at,
              }
            : d
        )
      );
      setEditing(false);
    } catch (err: unknown) {
      if (isNotFoundError(err)) {
        setNotFound(true);
        onNotFound?.();
        return;
      }
      setActionError(toDocError(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleExport() {
    if (exporting) return;

    setExporting(true);
    setActionError(null);

    try {
      const { blob, fileName } = await exportDocuments(projectId);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err: unknown) {
      if (isNotFoundError(err)) {
        setNotFound(true);
        onNotFound?.();
        return;
      }
      setActionError(toDocError(err));
    } finally {
      setExporting(false);
    }
  }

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
        <LoadingState message="Memuat dokumen…" />
      </div>
    );
  }

  if (fetchError) {
    return (
      <div className="flex-1 flex items-center justify-center min-h-[400px]">
        <div className="space-y-4">
          <ErrorState
            title="Gagal memuat dokumen"
            message={fetchError.message}
            onRetry={fetchDocuments}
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

  const actionErrorBanner = actionError && (
    <div
      role="alert"
      className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/20 text-sm text-red-300 space-y-1"
    >
      <span>{actionError.message}</span>
      {actionError.requestId && (
        <p className="text-xs font-mono text-red-300/80">
          Request ID: {actionError.requestId}
        </p>
      )}
    </div>
  );

  if (documents.length === 0 || !activeDoc) {
    return (
      <div className="flex-1 overflow-y-auto w-full">
        <div className="max-w-2xl mx-auto w-full px-4 sm:px-6 py-8 sm:py-12 space-y-5">
          <EmptyState
            icon={FileText}
            title="Belum ada dokumen"
            description="Buat dokumen dari plan dan alur kerja yang sudah ada."
            action={
              <button
                type="button"
                onClick={handleGenerate}
                disabled={generating}
                className="inline-flex items-center justify-center space-x-2 px-5 py-3 rounded-xl text-sm font-semibold bg-brand-orange hover:bg-brand-orange-hover disabled:opacity-50 disabled:cursor-not-allowed text-white transition-colors min-h-[48px]"
              >
                {generating ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Menyusun dokumen… {elapsed} dtk</span>
                  </>
                ) : (
                  <>
                    <FileText className="w-4 h-4" />
                    <span>Buat Dokumen</span>
                  </>
                )}
              </button>
            }
          />
          {actionErrorBanner}
        </div>
      </div>
    );
  }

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
            const isSelected = doc.id === selectedId;
            return (
              <button
                key={doc.id}
                type="button"
                onClick={() => {
                  if (doc.id !== selectedId && !generating) {
                    selectDocument(doc.id);
                  }
                }}
                disabled={generating}
                className={`w-full flex items-center justify-between p-3 rounded-lg text-left text-sm transition-colors min-h-[44px] disabled:opacity-60 ${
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
                Diperbarui{' '}
                {new Date(activeDoc.updated_at).toLocaleDateString('id-ID')}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={startEditing}
              disabled={editing || saving || generating || exporting}
              className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-canvas-card border border-canvas-border text-slate-200 hover:bg-canvas-surface hover:border-brand-orange/50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors min-h-[40px]"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              onClick={handleExport}
              disabled={exporting || editing || generating}
              className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-canvas-card border border-canvas-border text-slate-200 hover:bg-canvas-surface hover:border-brand-orange/50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors min-h-[40px]"
            >
              {exporting ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>Unduh ZIP</span>
            </button>
          </div>
        </div>

        {actionErrorBanner && <div className="mb-4">{actionErrorBanner}</div>}

        {/* Editor or Rendered Content */}
        {editing ? (
          <div className="flex-1 flex flex-col space-y-3">
            <textarea
              value={editContent}
              onChange={(e) => setEditContent(e.target.value)}
              maxLength={MAX_CONTENT_LENGTH}
              disabled={saving}
              className="flex-1 min-h-[320px] w-full rounded-xl bg-canvas-surface border border-canvas-border px-4 py-3 text-sm font-mono text-slate-100 focus:outline-none focus:border-brand-orange focus:ring-1 focus:ring-brand-orange resize-y disabled:opacity-60"
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="inline-flex items-center space-x-1.5 px-4 py-2.5 rounded-lg text-sm font-semibold bg-brand-orange hover:bg-brand-orange-hover disabled:opacity-50 disabled:cursor-not-allowed text-white transition-colors min-h-[44px]"
              >
                {saving ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                <span>Simpan</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditing(false);
                  setActionError(null);
                }}
                disabled={saving}
                className="inline-flex items-center space-x-1.5 px-4 py-2.5 rounded-lg text-sm font-medium bg-canvas-card border border-canvas-border text-slate-200 hover:bg-canvas-surface disabled:opacity-50 disabled:cursor-not-allowed transition-colors min-h-[44px]"
              >
                <X className="w-4 h-4" />
                <span>Batal</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="flex-1 bg-canvas-card/40 border border-canvas-border rounded-xl p-5 sm:p-8">
            {loadingDoc ? (
              <LoadingState message="Memuat dokumen…" />
            ) : (
              <MarkdownPreview content={activeDoc.content} />
            )}
          </div>
        )}
      </main>
    </div>
  );
}
