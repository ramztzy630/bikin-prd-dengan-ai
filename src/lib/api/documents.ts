import {
  apiFetch,
  ApiClientError,
  parseApiErrorEnvelope,
} from './client.ts';
import type {
  DocumentType,
  GenerateDocumentsResponse,
  GetDocumentResponse,
  ListDocumentsResponse,
  UpdateDocumentRequest,
  UpdateDocumentResponse,
} from '../types/api.ts';

export function formatDocumentErrorMessage(error: unknown): string {
  if (
    error instanceof ApiClientError ||
    (error && typeof error === 'object' && 'code' in error)
  ) {
    const err = error as ApiClientError;

    switch (err.code) {
      case 'RATE_LIMITED':
        return 'Batas pembuatan dokumen tercapai. Coba lagi beberapa menit lagi.';
      case 'AI_TIMEOUT':
      case 'AI_PROVIDER_ERROR':
        return 'Asisten sedang tidak bisa menyusun dokumen. Coba lagi sebentar.';
      case 'AI_INVALID_OUTPUT':
        return 'Hasil dokumen tidak valid. Coba buat ulang.';
      case 'CONFLICT':
        return 'Dokumen sedang diubah. Muat ulang lalu coba lagi.';
      case 'NOT_FOUND':
        return 'Dokumen atau proyek tidak ditemukan.';
      default:
        return 'Terjadi kesalahan. Coba lagi.';
    }
  }

  return 'Terjadi kesalahan. Coba lagi.';
}

export function buildExportPath(projectId: string, fileNames?: string[]): string {
  const base = `/api/projects/${encodeURIComponent(projectId)}/documents/export`;
  if (!fileNames || fileNames.length === 0) return base;
  return `${base}?fileNames=${encodeURIComponent(fileNames.join(','))}`;
}

export async function listDocuments(
  projectId: string
): Promise<ListDocumentsResponse> {
  return apiFetch<ListDocumentsResponse>(
    `/api/projects/${encodeURIComponent(projectId)}/documents`
  );
}

export async function getDocument(
  projectId: string,
  documentId: string
): Promise<GetDocumentResponse> {
  return apiFetch<GetDocumentResponse>(
    `/api/projects/${encodeURIComponent(projectId)}/documents/${encodeURIComponent(documentId)}`
  );
}

export async function generateDocuments(
  projectId: string,
  types?: DocumentType[]
): Promise<GenerateDocumentsResponse> {
  return apiFetch<GenerateDocumentsResponse>(
    `/api/projects/${encodeURIComponent(projectId)}/documents/generate`,
    {
      method: 'POST',
      body: JSON.stringify(types && types.length > 0 ? { types } : {}),
    }
  );
}

export async function updateDocument(
  projectId: string,
  documentId: string,
  input: UpdateDocumentRequest
): Promise<UpdateDocumentResponse> {
  return apiFetch<UpdateDocumentResponse>(
    `/api/projects/${encodeURIComponent(projectId)}/documents/${encodeURIComponent(documentId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(input),
    }
  );
}

export interface ExportDocumentsResult {
  blob: Blob;
  fileName: string;
}

export async function exportDocuments(
  projectId: string,
  fileNames?: string[]
): Promise<ExportDocumentsResult> {
  const res = await fetch(buildExportPath(projectId, fileNames), {
    credentials: 'same-origin',
  });

  if (!res.ok) {
    const headerRequestId = res.headers.get('x-request-id') || '';
    let bodyJson: unknown = null;
    try {
      bodyJson = await res.json();
    } catch {
      // Ignore JSON parse error; raw response text is never exposed
    }

    const parsed = parseApiErrorEnvelope(res.status, bodyJson, headerRequestId);

    if (res.status === 401 && typeof window !== 'undefined') {
      window.location.href = '/login';
    }

    throw new ApiClientError(
      parsed.code,
      parsed.message,
      parsed.requestId,
      res.status,
      parsed.details
    );
  }

  const disposition = res.headers.get('content-disposition') || '';
  const match = /filename="?([^";]+)"?/i.exec(disposition);

  return {
    blob: await res.blob(),
    fileName: match?.[1] || 'dokumen-proyek.zip',
  };
}
