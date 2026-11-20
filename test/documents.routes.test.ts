import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MAX_JSON_BYTES } from '../src/lib/server/http.ts';
import { AI_LIMITS } from '../src/lib/server/limits.ts';
import { toApiError } from '../src/lib/server/errors.ts';
import {
  createDocumentExportHandlers,
  createDocumentGenerateHandlers,
  createDocumentHandlers,
  createDocumentsHandlers,
  type DocumentsHandlerDeps,
} from '../src/lib/server/documents.ts';
import type { DocumentsRepo } from '../src/lib/server/documents-repo.ts';
import type { ProjectDocument } from '../src/lib/types/api.ts';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const PROJECT_ID = '33333333-3333-4333-8333-333333333333';
const DOCUMENT_ID = '44444444-4444-4444-8444-444444444444';
const SENTINEL = 'SENTINEL_internal_detail';
const BASE = `http://localhost/api/projects/${PROJECT_ID}/documents`;

function makeDoc(
  file_name: string,
  version: number,
  content = ''
): ProjectDocument {
  return {
    id: DOCUMENT_ID,
    project_id: PROJECT_ID,
    user_id: USER_ID,
    file_name,
    content,
    version,
    updated_at: '2026-01-01T00:00:00.000Z',
  };
}

function fakeRepo(overrides: Partial<DocumentsRepo> = {}): DocumentsRepo {
  return {
    projectExists: async () => true,
    getProject: async () => ({
      id: PROJECT_ID,
      name: 'Demo Project',
      idea: null,
      description: null,
    }),
    getLatestPlan: async () => null,
    getWorkflowSummary: async () => ({ nodes: [], edgeCount: 0 }),
    listRecentMessages: async () => [],
    list: async () => [
      {
        id: DOCUMENT_ID,
        project_id: PROJECT_ID,
        user_id: USER_ID,
        file_name: 'PRD.md',
        version: 1,
        updated_at: '2026-01-01T00:00:00.000Z',
      },
    ],
    getById: async () => makeDoc('PRD.md', 1, '# PRD'),
    getByFileName: async () => null,
    listAll: async () => [makeDoc('PRD.md', 1, '# PRD')],
    listVersions: async () => [],
    upsertMany: async (_userId, _projectId, rows) =>
      rows.map((row) => makeDoc(row.file_name, row.version, row.content)),
    update: async (_userId, _projectId, _documentId, row) =>
      makeDoc(row.file_name, row.version, row.content),
    ...overrides,
  };
}

function withAuth(repo: DocumentsRepo = fakeRepo()): DocumentsHandlerDeps {
  return {
    resolve: async () => ({
      userId: USER_ID,
      repo,
      checkRateLimit: async () => {},
      ciora: {
        complete: async () =>
          JSON.stringify({
            documents: [{ file_name: 'PRD.md', content: '# PRD' }],
          }),
      },
      zipBuilder: () => new Uint8Array([0x50, 0x4b, 0x03, 0x04]),
    }),
  };
}

function withNoAuth(): DocumentsHandlerDeps {
  return {
    resolve: async () => {
      throw toApiError('UNAUTHORIZED');
    },
  };
}

const context = {
  params: Promise.resolve({ projectId: PROJECT_ID, documentId: DOCUMENT_ID }),
};

async function envelope(response: Response) {
  const text = await response.text();
  return { text, json: JSON.parse(text) as Record<string, unknown> };
}

function assertSafeError(
  response: Response,
  text: string,
  code: string,
  status: number
) {
  assert.equal(response.status, status);
  const parsed = JSON.parse(text) as {
    error: { code: string; requestId: string; message: string };
  };
  assert.equal(parsed.error.code, code);
  assert.equal(typeof parsed.error.requestId, 'string');
  assert.ok(parsed.error.requestId.length > 0);
  assert.equal(response.headers.get('x-request-id'), parsed.error.requestId);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.ok(!text.includes(SENTINEL));
  assert.ok(!('retryAfterSeconds' in (parsed.error as object)));
}

describe('documents routes', () => {
  it('returns 401 with an envelope and requestId when there is no session', async () => {
    const { GET } = createDocumentsHandlers(withNoAuth());
    const response = await GET(new Request(BASE), context);
    const { text } = await envelope(response);
    assertSafeError(response, text, 'UNAUTHORIZED', 401);
  });

  it('rejects a text/plain generate body with 415', async () => {
    const { POST } = createDocumentGenerateHandlers(withAuth());
    const response = await POST(
      new Request(`${BASE}/generate`, {
        method: 'POST',
        headers: { 'content-type': 'text/plain' },
        body: JSON.stringify({}),
      }),
      context
    );
    const { text } = await envelope(response);
    assertSafeError(response, text, 'UNSUPPORTED_MEDIA_TYPE', 415);
  });

  it('rejects a generate body over 256 KiB with 413', async () => {
    const { POST } = createDocumentGenerateHandlers(withAuth());
    const response = await POST(
      new Request(`${BASE}/generate`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          types: ['PRD.md'],
          padding: 'x'.repeat(MAX_JSON_BYTES),
        }),
      }),
      context
    );
    const { text } = await envelope(response);
    assertSafeError(response, text, 'PAYLOAD_TOO_LARGE', 413);
  });

  it('rejects malformed JSON with 422', async () => {
    const { POST } = createDocumentGenerateHandlers(withAuth());
    const response = await POST(
      new Request(`${BASE}/generate`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{"types":',
      }),
      context
    );
    const { text } = await envelope(response);
    assertSafeError(response, text, 'VALIDATION_ERROR', 422);
  });

  it('lists documents without content', async () => {
    const { GET } = createDocumentsHandlers(withAuth());
    const response = await GET(new Request(BASE), context);
    const { json } = await envelope(response);
    assert.equal(response.status, 200);
    assert.deepEqual(Object.keys(json), ['documents']);
    const documents = json.documents as Array<Record<string, unknown>>;
    assert.equal(documents.length, 1);
    assert.deepEqual(Object.keys(documents[0]).sort(), [
      'file_name',
      'id',
      'project_id',
      'updated_at',
      'user_id',
      'version',
    ]);
    assert.ok(!('content' in documents[0]));
  });

  it('rejects an invalid document id in the path with 400', async () => {
    let touched = false;
    const repo = fakeRepo({
      projectExists: async () => {
        touched = true;
        return true;
      },
    });
    const { GET } = createDocumentHandlers(withAuth(repo));
    const response = await GET(new Request(`${BASE}/not-a-uuid`), {
      params: Promise.resolve({
        projectId: PROJECT_ID,
        documentId: 'not-a-uuid',
      }),
    });
    const { text } = await envelope(response);
    assertSafeError(response, text, 'VALIDATION_ERROR', 400);
    assert.equal(touched, false);
  });

  it('returns ZIP headers for export', async () => {
    const { GET } = createDocumentExportHandlers(withAuth());
    const response = await GET(new Request(`${BASE}/export`), context);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('content-type'), 'application/zip');
    assert.equal(
      response.headers.get('x-content-type-options'),
      'nosniff'
    );
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.match(
      response.headers.get('content-disposition') ?? '',
      /^attachment; filename=".+-documents\.zip"$/
    );
  });

  it('keeps error bodies free of sentinels and retryAfterSeconds', async () => {
    const repo = fakeRepo({
      projectExists: async () => {
        throw { code: 'XX000', message: SENTINEL };
      },
    });
    const { GET } = createDocumentsHandlers(withAuth(repo));
    const response = await GET(new Request(BASE), context);
    const { text } = await envelope(response);
    assertSafeError(response, text, 'INTERNAL_ERROR', 500);
  });
});

describe('documents route modules', () => {
  function sourceOf(relative: string): string {
    return readFileSync(new URL(relative, import.meta.url), 'utf8');
  }

  function exportsOf(relative: string): string[] {
    return [...sourceOf(relative).matchAll(/^export (async )?(function|const) (\w+)/gm)].map(
      (match) => match[3]
    );
  }

  it('exports only GET in the list route', () => {
    assert.deepEqual(
      exportsOf('../src/app/api/projects/[projectId]/documents/route.ts').sort(),
      ['GET']
    );
  });

  it('exports only POST and literal maxDuration 90 in the generate route', () => {
    const relative =
      '../src/app/api/projects/[projectId]/documents/generate/route.ts';
    const source = sourceOf(relative);
    assert.match(source, /^export const maxDuration = 90;$/m);
    assert.equal(AI_LIMITS.maxDuration.documents, 90);

    assert.deepEqual(exportsOf(relative).sort(), ['POST', 'maxDuration']);
  });

  it('exports only GET in the export route and no maxDuration', () => {
    const relative =
      '../src/app/api/projects/[projectId]/documents/export/route.ts';
    assert.deepEqual(exportsOf(relative).sort(), ['GET']);
    assert.ok(!sourceOf(relative).includes('maxDuration'));
  });

  it('exports only GET and PATCH in the single-document route', () => {
    assert.deepEqual(
      exportsOf(
        '../src/app/api/projects/[projectId]/documents/[documentId]/route.ts'
      ).sort(),
      ['GET', 'PATCH']
    );
  });
});
