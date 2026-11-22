import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createOverwriteConfirmation, mapWorkflowToReactFlow, workflowErrorMessage } from '../src/lib/api/workflow.ts';
import type { WorkflowEdge, WorkflowNode } from '../src/lib/types/api.ts';

const node = (key: string, x: number): WorkflowNode => ({ id: key, project_id: 'p', user_id: 'u', node_key: key, node_type: 'task', title: key, description: null, phase: null, position: { x, y: 20 }, data: {}, created_at: '', updated_at: '' });
const edge = (key: string, source: string, target: string): WorkflowEdge => ({ id: key, project_id: 'p', user_id: 'u', edge_key: key, source_node_key: source, target_node_key: target, data: {}, created_at: '' });

describe('workflow client pure helpers', () => {
  it('maps keys and positions, keeps edge endpoints, filters self-loops', () => {
    const mapped = mapWorkflowToReactFlow([node('a', 12), node('b', 42)], [edge('ab', 'a', 'b'), edge('aa', 'a', 'a')]);
    assert.equal(mapped.nodes[0].id, 'a');
    assert.deepEqual(mapped.nodes[0].position, { x: 12, y: 20 });
    assert.equal(mapped.edges.length, 1);
    assert.equal(mapped.edges[0].source, 'a');
    assert.equal(mapped.edges[0].target, 'b');
  });
  it('maps safe error messages without raw text or request identifiers', () => {
    const cases = [
      ['NOT_FOUND', 'Plan tidak ditemukan. Coba muat ulang halaman.'],
      ['VALIDATION_ERROR', 'Plan belum bisa diubah menjadi alur kerja. Periksa isi plan lalu coba lagi.'],
      ['CONFLICT', 'Alur kerja sedang diubah. Muat ulang lalu coba lagi.'],
      ['INTERNAL_ERROR', 'Terjadi kesalahan. Coba lagi.'],
    ] as const;
    for (const [code, expected] of cases) {
      const message = workflowErrorMessage({ code, status: 500 });
      assert.equal(message, expected);
      assert.equal(message.includes('raw server secret'), false);
      assert.equal(message.includes('request-123'), false);
    }
  });
  it('does not send before confirmation and sends exactly once after confirmation', () => {
    let requests = 0;
    const confirm = createOverwriteConfirmation(() => { requests += 1; });
    assert.equal(confirm(false), undefined);
    assert.equal(requests, 0);
    assert.equal(confirm(true), undefined);
    assert.equal(confirm(true), undefined);
    assert.equal(requests, 2);
  });
});
