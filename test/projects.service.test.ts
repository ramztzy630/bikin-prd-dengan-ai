import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { UpdateProjectRequestSchema } from '../src/lib/server/schemas.ts';
import {
  listProjects,
  createProject,
  getProject,
  updateProject,
  deleteProject,
} from '../src/lib/server/projects.ts';
import type {
  ProjectsRepo,
  ProjectCreateInput,
  ProjectUpdatePatch,
} from '../src/lib/server/projects-repo.ts';
import type { Project } from '../src/lib/types/api.ts';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const OTHER_ID = '22222222-2222-4222-8222-222222222222';
const PROJECT_ID = '33333333-3333-4333-8333-333333333333';
const SENTINEL = 'SENTINEL_pg_raw_detail';

function project(overrides: Partial<Project> = {}): Project {
  return {
    id: PROJECT_ID,
    user_id: USER_ID,
    name: 'Sample',
    idea: null,
    description: null,
    status: 'draft',
    workflow_viewport: null,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function fakeRepo(overrides: Partial<ProjectsRepo> = {}): ProjectsRepo {
  return {
    list: async () => [],
    create: async () => project(),
    get: async () => null,
    update: async () => null,
    remove: async () => false,
    ...overrides,
  };
}

describe('projects service', () => {
  it('creates a project for the user and passes only the input', async () => {
    let received: { userId: string; input: ProjectCreateInput } | null = null;
    const repo = fakeRepo({
      create: async (userId, input) => {
        received = { userId, input };
        return project({ name: input.name });
      },
    });

    const created = await createProject(repo, USER_ID, {
      name: 'New project',
      idea: 'an idea',
    });

    assert.equal(created.name, 'New project');
    assert.deepEqual(received, {
      userId: USER_ID,
      input: { name: 'New project', idea: 'an idea' },
    });
  });

  it('lists with the limit+1 probe and returns nextOffset when more rows exist', async () => {
    let requestedLimit = 0;
    const rows = [project({ id: 'a' }), project({ id: 'b' }), project({ id: 'c' })];
    const repo = fakeRepo({
      list: async (_userId, offset, limit) => {
        assert.equal(offset, 10);
        requestedLimit = limit;
        return rows;
      },
    });

    const result = await listProjects(repo, USER_ID, { limit: 2, offset: 10 });

    assert.equal(requestedLimit, 3);
    assert.deepEqual(
      result.projects.map((p) => p.id),
      ['a', 'b']
    );
    assert.equal(result.nextOffset, 12);
  });

  it('returns nextOffset null when there are no more rows', async () => {
    const repo = fakeRepo({ list: async () => [project(), project()] });

    const result = await listProjects(repo, USER_ID, { limit: 2, offset: 0 });

    assert.equal(result.projects.length, 2);
    assert.equal(result.nextOffset, null);
  });

  it('gets an owned project', async () => {
    const repo = fakeRepo({ get: async () => project() });

    const found = await getProject(repo, USER_ID, PROJECT_ID);

    assert.equal(found.id, PROJECT_ID);
  });

  it('returns NOT_FOUND when the project is missing or not owned', async () => {
    const repo = fakeRepo({ get: async () => null });

    await assert.rejects(getProject(repo, OTHER_ID, PROJECT_ID), {
      code: 'NOT_FOUND',
      status: 404,
    });
  });

  it('updates only the allowed fields that were supplied', async () => {
    let received: ProjectUpdatePatch | null = null;
    const repo = fakeRepo({
      update: async (_userId, _id, patch) => {
        received = patch;
        return project({ name: patch.name ?? 'Sample' });
      },
    });

    await updateProject(repo, USER_ID, PROJECT_ID, {
      name: 'Renamed',
      status: 'active',
    });

    assert.deepEqual(received, { name: 'Renamed', status: 'active' });
  });

  it('rejects unknown update fields at the schema boundary', () => {
    const result = UpdateProjectRequestSchema.safeParse({
      name: 'Valid',
      user_id: OTHER_ID,
    });
    assert.equal(result.success, false);
  });

  it('returns NOT_FOUND when an update matches no owned row', async () => {
    const repo = fakeRepo({ update: async () => null });

    await assert.rejects(
      updateProject(repo, USER_ID, PROJECT_ID, { name: 'Renamed' }),
      { code: 'NOT_FOUND', status: 404 }
    );
  });

  it('deletes an owned project', async () => {
    let removedId: string | null = null;
    const repo = fakeRepo({
      remove: async (_userId, id) => {
        removedId = id;
        return true;
      },
    });

    await deleteProject(repo, USER_ID, PROJECT_ID);

    assert.equal(removedId, PROJECT_ID);
  });

  it('returns NOT_FOUND when delete matches no owned row', async () => {
    const repo = fakeRepo({ remove: async () => false });

    await assert.rejects(deleteProject(repo, USER_ID, PROJECT_ID), {
      code: 'NOT_FOUND',
      status: 404,
    });
  });

  it('maps a write DB error to a safe code without raw text', async () => {
    const repo = fakeRepo({
      create: async () => {
        throw { code: '23505', message: SENTINEL };
      },
    });

    await assert.rejects(
      createProject(repo, USER_ID, { name: 'Dup' }),
      (err: { code?: string; message?: string }) => {
        assert.equal(err.code, 'CONFLICT');
        assert.equal(err.message, 'The request conflicts with the current state.');
        assert.ok(!(err.message ?? '').includes(SENTINEL));
        return true;
      }
    );
  });

  it('maps an unmapped read DB error to INTERNAL_ERROR without raw text', async () => {
    const repo = fakeRepo({
      get: async () => {
        throw { code: '42P01', message: SENTINEL };
      },
    });

    await assert.rejects(
      getProject(repo, USER_ID, PROJECT_ID),
      (err: { code?: string; status?: number; message?: string }) => {
        assert.equal(err.code, 'INTERNAL_ERROR');
        assert.equal(err.status, 500);
        assert.ok(!(err.message ?? '').includes(SENTINEL));
        return true;
      }
    );
  });
});
