import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { canConnect, toSaveWorkflowRequest, type CanvasNode } from '../src/lib/api/workflow.ts';
import { deleteProject, updateProject } from '../src/lib/api/projects.ts';
import { SaveWorkflowRequestSchema } from '../src/lib/server/schemas.ts';

const node = (id: string, title = id): CanvasNode => ({
  id,
  position: { x: 1.5, y: 2 },
  data: { title, description: '', phase: null, node_type: 'task', extra: { keep: true } },
});

describe('toSaveWorkflowRequest', () => {
  it('builds a payload the server schema accepts', () => {
    const uuid = '123e4567-e89b-42d3-a456-426614174000';
    const payload = toSaveWorkflowRequest(
      [node('phase-a'), node(`node-${uuid}`, '  ')],
      [{ id: `edge-${uuid}`, source: 'phase-a', target: `node-${uuid}` }]
    );
    assert.equal(SaveWorkflowRequestSchema.safeParse(payload).success, true);
    assert.equal(payload.nodes[1].title, 'Tanpa judul');
    assert.equal(payload.nodes[0].description, null);
    assert.deepEqual(payload.nodes[0].data, { keep: true });
  });

  it('drops edges whose node is gone', () => {
    const payload = toSaveWorkflowRequest([node('a')], [{ id: 'e', source: 'a', target: 'b' }]);
    assert.deepEqual(payload.edges, []);
  });
});

describe('canConnect', () => {
  it('rejects self-loops and duplicates', () => {
    const edges = [{ source: 'a', target: 'b' }];
    assert.equal(canConnect(edges, 'a', 'a'), false);
    assert.equal(canConnect(edges, 'a', 'b'), false);
    assert.equal(canConnect(edges, 'b', 'a'), true);
  });
});

describe('project client', () => {
  it('sends PATCH and DELETE to the project path', async (t) => {
    const calls: Array<[string, string | undefined]> = [];
    t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
      calls.push([url, init.method]);
      return init.method === 'DELETE'
        ? new Response(null, { status: 204 })
        : Response.json({ project: { id: 'p1', name: 'Baru' } });
    });
    assert.equal((await updateProject('p1', { name: 'Baru' })).name, 'Baru');
    await deleteProject('p1');
    assert.deepEqual(calls, [['/api/projects/p1', 'PATCH'], ['/api/projects/p1', 'DELETE']]);
  });
});
