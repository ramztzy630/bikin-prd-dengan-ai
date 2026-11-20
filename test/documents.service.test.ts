import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  exportDocuments,
  generateDocuments,
  hasSecretLikeValue,
  updateDocument,
} from '../src/lib/server/documents.ts';
import { buildZip } from '../src/lib/server/zip.ts';
import { toApiError } from '../src/lib/server/errors.ts';
import type {
  DocumentUpdateRow,
  DocumentUpsertRow,
  DocumentsRepo,
} from '../src/lib/server/documents-repo.ts';
import type { CioraClient } from '../src/lib/server/ciora.ts';
import type { ProjectDocument } from '../src/lib/types/api.ts';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const PROJECT_ID = '33333333-3333-4333-8333-333333333333';
const DOCUMENT_ID = '44444444-4444-4444-8444-444444444444';
const SENTINEL = 'SENTINEL_SECRET_VALUE';

const AI_OUTPUT = JSON.stringify({
  documents: [
    { file_name: 'PRD.md', content: '# PRD\n\nGenerated.' },
    { file_name: 'BRIEF.md', content: '# Brief\n\nGenerated.' },
  ],
});

interface CallLog {
  order: string[];
  upserts: DocumentUpsertRow[][];
  updates: DocumentUpdateRow[];
}

function newLog(): CallLog {
  return { order: [], upserts: [], updates: [] };
}

function makeDoc(
  file_name: string,
  version: number,
  content = ''
): ProjectDocument {
  return {
    id: `doc-${file_name}`,
    project_id: PROJECT_ID,
    user_id: USER_ID,
    file_name,
    content,
    version,
    updated_at: '2026-01-01T00:00:00.000Z',
  };
}

function baseRepo(
  log: CallLog,
  overrides: Partial<DocumentsRepo> = {}
): DocumentsRepo {
  return {
    projectExists: async () => {
      log.order.push('projectExists');
      return true;
    },
    getProject: async () => {
      log.order.push('getProject');
      return {
        id: PROJECT_ID,
        name: 'Demo Project',
        idea: 'An idea',
        description: null,
      };
    },
    getLatestPlan: async () => {
      log.order.push('getLatestPlan');
      return null;
    },
    getWorkflowSummary: async () => {
      log.order.push('getWorkflowSummary');
      return { nodes: [], edgeCount: 0 };
    },
    listRecentMessages: async () => {
      log.order.push('listRecentMessages');
      return [];
    },
    list: async () => [],
    getById: async () => makeDoc('PRD.md', 1, 'old'),
    getByFileName: async () => null,
    listAll: async () => [makeDoc('PRD.md', 1, '# PRD')],
    listVersions: async () => {
      log.order.push('listVersions');
      return [];
    },
    upsertMany: async (_userId, _projectId, rows) => {
      log.order.push('upsertMany');
      log.upserts.push(rows);
      return rows.map((row) =>
        makeDoc(row.file_name, row.version, row.content)
      );
    },
    update: async (_userId, _projectId, _documentId, row) => {
      log.order.push('update');
      log.updates.push(row);
      return makeDoc(row.file_name, row.version, row.content);
    },
    ...overrides,
  };
}

function makeDeps(
  log: CallLog,
  repo: DocumentsRepo,
  options: {
    limiter?: () => Promise<void>;
    ciora?: CioraClient;
  } = {}
) {
  return {
    repo,
    checkRateLimit: async (route: string) => {
      log.order.push(`rateLimit:${route}`);
      if (options.limiter) await options.limiter();
    },
    ciora:
      options.ciora ??
      ({
        complete: async () => {
          log.order.push('ciora');
          return AI_OUTPUT;
        },
      } satisfies CioraClient),
    zipBuilder: buildZip,
  };
}

async function caught(promise: Promise<unknown>): Promise<{
  code?: string;
  status?: number;
  raw: unknown;
}> {
  try {
    await promise;
  } catch (error) {
    const e = error as { code?: string; status?: number };
    return { code: e.code, status: e.status, raw: error };
  }
  assert.fail('expected function to throw');
}

const decoder = new TextDecoder();

function parseZip(zip: Uint8Array): Array<{ name: string; content: string }> {
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  const entries: Array<{ name: string; content: string }> = [];
  let offset = 0;

  while (
    offset + 4 <= zip.byteLength &&
    view.getUint32(offset, true) === 0x04034b50
  ) {
    const size = view.getUint32(offset + 18, true);
    const nameLength = view.getUint16(offset + 26, true);
    const extraLength = view.getUint16(offset + 28, true);
    const nameStart = offset + 30;
    const dataStart = nameStart + nameLength + extraLength;
    entries.push({
      name: decoder.decode(zip.subarray(nameStart, nameStart + nameLength)),
      content: decoder.decode(zip.subarray(dataStart, dataStart + size)),
    });
    offset = dataStart + size;
  }

  return entries;
}

describe('documents service generate', () => {
  it('does not call the limiter or provider for template-only requests', async () => {
    const log = newLog();
    const repo = baseRepo(log);
    let providerCalls = 0;

    const result = await generateDocuments(
      makeDeps(log, repo, {
        ciora: {
          complete: async () => {
            providerCalls += 1;
            return AI_OUTPUT;
          },
        },
      }),
      USER_ID,
      PROJECT_ID,
      ['.env.example', '.gitignore']
    );

    assert.equal(providerCalls, 0);
    assert.equal(
      log.order.filter((entry) => entry.startsWith('rateLimit:')).length,
      0
    );
    assert.equal(log.upserts.length, 1);
    assert.deepEqual(
      log.upserts[0].map((row) => [row.file_name, row.version]),
      [
        ['.env.example', 1],
        ['.gitignore', 1],
      ]
    );
    assert.equal(result.documents.length, 2);
  });

  it('checks the limiter before one provider call for all AI types', async () => {
    const log = newLog();
    const repo = baseRepo(log);
    let providerCalls = 0;

    const result = await generateDocuments(
      makeDeps(log, repo, {
        ciora: {
          complete: async () => {
            providerCalls += 1;
            log.order.push('ciora');
            return AI_OUTPUT;
          },
        },
      }),
      USER_ID,
      PROJECT_ID,
      ['PRD.md', 'BRIEF.md']
    );

    assert.equal(providerCalls, 1);
    assert.ok(
      log.order.indexOf('rateLimit:documents_generate') <
        log.order.indexOf('ciora')
    );
    assert.equal(log.upserts.length, 1);
    assert.deepEqual(
      log.upserts[0].map((row) => row.file_name),
      ['PRD.md', 'BRIEF.md']
    );
    assert.equal(result.documents.length, 2);
  });

  it('rejects output missing a requested AI type without persisting', async () => {
    const log = newLog();
    const repo = baseRepo(log);

    await assert.rejects(
      generateDocuments(
        makeDeps(log, repo, {
          ciora: {
            complete: async () =>
              JSON.stringify({
                documents: [{ file_name: 'PRD.md', content: '# PRD' }],
              }),
          },
        }),
        USER_ID,
        PROJECT_ID,
        ['PRD.md', 'BRIEF.md']
      ),
      { code: 'AI_INVALID_OUTPUT', status: 502 }
    );

    assert.equal(log.upserts.length, 0);
  });

  it('rejects secret-like output without persisting or echoing the value', async () => {
    const log = newLog();
    const repo = baseRepo(log);

    const error = await caught(
      generateDocuments(
        makeDeps(log, repo, {
          ciora: {
            complete: async () =>
              JSON.stringify({
                documents: [
                  {
                    file_name: 'PRD.md',
                    content: `# PRD\nsk-${SENTINEL}`,
                  },
                ],
              }),
          },
        }),
        USER_ID,
        PROJECT_ID,
        ['PRD.md']
      )
    );

    assert.equal(error.code, 'AI_INVALID_OUTPUT');
    assert.equal(error.status, 502);
    assert.ok(!JSON.stringify(error.raw).includes(SENTINEL));
    assert.equal(log.upserts.length, 0);
  });

  it('increments existing versions and starts new files at version 1', async () => {
    const log = newLog();
    const repo = baseRepo(log, {
      listVersions: async () => [{ file_name: 'PRD.md', version: 2 }],
    });

    await generateDocuments(
      makeDeps(log, repo),
      USER_ID,
      PROJECT_ID,
      ['PRD.md', 'BRIEF.md']
    );

    assert.deepEqual(
      log.upserts[0].map((row) => [row.file_name, row.version]),
      [
        ['PRD.md', 3],
        ['BRIEF.md', 1],
      ]
    );
  });

  it('retries once on 23505 and succeeds', async () => {
    const log = newLog();
    let attempts = 0;
    const repo = baseRepo(log, {
      upsertMany: async (_userId, _projectId, rows) => {
        attempts += 1;
        log.upserts.push(rows);
        if (attempts === 1) throw { code: '23505' };
        return rows.map((row) =>
          makeDoc(row.file_name, row.version, row.content)
        );
      },
    });

    const result = await generateDocuments(
      makeDeps(log, repo),
      USER_ID,
      PROJECT_ID,
      ['.env.example']
    );

    assert.equal(attempts, 2);
    assert.equal(result.documents[0].version, 1);
  });

  it('returns CONFLICT after two 23505 failures', async () => {
    const log = newLog();
    let attempts = 0;
    const repo = baseRepo(log, {
      upsertMany: async (_userId, _projectId, rows) => {
        attempts += 1;
        log.upserts.push(rows);
        throw { code: '23505' };
      },
    });

    await assert.rejects(
      generateDocuments(
        makeDeps(log, repo),
        USER_ID,
        PROJECT_ID,
        ['.env.example']
      ),
      { code: 'CONFLICT', status: 409 }
    );

    assert.equal(attempts, 2);
  });

  it('maps a provider timeout to AI_TIMEOUT without persisting', async () => {
    const log = newLog();
    const repo = baseRepo(log);

    await assert.rejects(
      generateDocuments(
        makeDeps(log, repo, {
          ciora: {
            complete: async () => {
              throw toApiError('AI_TIMEOUT');
            },
          },
        }),
        USER_ID,
        PROJECT_ID,
        ['PRD.md']
      ),
      { code: 'AI_TIMEOUT', status: 504 }
    );

    assert.equal(log.upserts.length, 0);
  });

  it('maps a provider error safely without persisting', async () => {
    const log = newLog();
    const repo = baseRepo(log);

    const error = await caught(
      generateDocuments(
        makeDeps(log, repo, {
          ciora: {
            complete: async () => {
              throw {
                code: 'AI_PROVIDER_ERROR',
                status: 502,
                message: SENTINEL,
              };
            },
          },
        }),
        USER_ID,
        PROJECT_ID,
        ['PRD.md']
      )
    );

    assert.equal(error.code, 'AI_PROVIDER_ERROR');
    assert.equal(error.status, 502);
    assert.ok(!JSON.stringify(error.raw).includes(SENTINEL));
    assert.equal(log.upserts.length, 0);
  });
});

describe('documents service export', () => {
  it('returns NOT_FOUND without charging quota when the project is not owned', async () => {
    const log = newLog();
    const repo = baseRepo(log, {
      getProject: async () => null,
    });

    await assert.rejects(
      exportDocuments(makeDeps(log, repo), USER_ID, PROJECT_ID),
      { code: 'NOT_FOUND', status: 404 }
    );

    assert.equal(
      log.order.filter((entry) => entry.startsWith('rateLimit:')).length,
      0
    );
  });

  it('returns VALIDATION_ERROR without charging quota for unknown names', async () => {
    const log = newLog();
    const repo = baseRepo(log, {
      listAll: async () => [makeDoc('PRD.md', 1, '# PRD')],
    });

    await assert.rejects(
      exportDocuments(makeDeps(log, repo), USER_ID, PROJECT_ID, 'NOPE.md'),
      { code: 'VALIDATION_ERROR', status: 422 }
    );

    assert.equal(
      log.order.filter((entry) => entry.startsWith('rateLimit:')).length,
      0
    );
  });

  it('builds a deterministic ZIP from stored content after charging quota', async () => {
    const log = newLog();
    const repo = baseRepo(log, {
      listAll: async () => [
        makeDoc('PRD.md', 2, '# PRD'),
        makeDoc('BRIEF.md', 1, '# Brief'),
      ],
    });

    const result = await exportDocuments(
      makeDeps(log, repo),
      USER_ID,
      PROJECT_ID
    );

    assert.equal(result.fileName, 'Demo-Project-documents.zip');
    assert.deepEqual(parseZip(result.zip), [
      { name: 'BRIEF.md', content: '# Brief' },
      { name: 'PRD.md', content: '# PRD' },
    ]);
    assert.ok(log.order.includes('rateLimit:documents_export'));
  });
});

describe('documents secret scan', () => {
  it('does not reject ordinary identifiers or prose mentioning service_role', () => {
    for (const text of [
      'task-foundation-auth',
      'task-foundation-db',
      'sk-foundation',
      'The service_role key must never be exposed to the browser.',
    ]) {
      assert.equal(hasSecretLikeValue(text), false, text);
    }
  });

  it('rejects a real-looking provider key without echoing its value', async () => {
    const log = newLog();
    const repo = baseRepo(log);
    const secret = `sk-${'a1B2c3D4e5F6g7H8i9J0kLmNoP'}`;

    const error = await caught(
      generateDocuments(
        makeDeps(log, repo, {
          ciora: {
            complete: async () =>
              JSON.stringify({
                documents: [{ file_name: 'PRD.md', content: `# PRD\n${secret}` }],
              }),
          },
        }),
        USER_ID,
        PROJECT_ID,
        ['PRD.md']
      )
    );

    assert.equal(error.code, 'AI_INVALID_OUTPUT');
    assert.ok(!JSON.stringify(error).includes(secret));
    assert.equal(log.upserts.length, 0);
  });

  it('rejects Supabase secret keys, JWTs, and GitHub tokens', () => {
    for (const text of [
      `sb_secret_${'a1B2c3D4e5F6g7H8i9J0kL'}`,
      'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U',
      `ghp_${'a1B2c3D4e5F6g7H8i9J0kLmNoPqRsTuVwXyZ1'}`,
    ]) {
      assert.equal(hasSecretLikeValue(text), true, text);
    }
  });
});

describe('documents service update', () => {
  it('increments the version of an edited document', async () => {
    const log = newLog();
    const repo = baseRepo(log, {
      getById: async () => makeDoc('PRD.md', 3, 'old'),
    });

    const result = await updateDocument(
      repo,
      USER_ID,
      PROJECT_ID,
      DOCUMENT_ID,
      { content: 'new' }
    );

    assert.equal(log.updates.length, 1);
    assert.deepEqual(log.updates[0], {
      content: 'new',
      file_name: 'PRD.md',
      version: 4,
    });
    assert.equal(result.document.version, 4);
    assert.equal(result.document.content, 'new');
  });
});
