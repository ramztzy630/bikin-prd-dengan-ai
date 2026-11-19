import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ExportDocumentsQuerySchema,
  GenerateDocumentsRequestSchema,
  GeneratePlanRequestSchema,
  SaveWorkflowRequestSchema,
  UpdateDocumentRequestSchema,
  UpdateProjectRequestSchema,
  WorkflowEdgeInputSchema,
  WorkflowFromPlanRequestSchema,
  WorkflowNodeInputSchema,
  toZodFieldDetails,
} from '../src/lib/server/schemas.ts';

const SENTINEL = 'SENTINEL_SECRET_VALUE';

function validNode(overrides: Record<string, unknown> = {}) {
  return {
    node_key: 'task-1',
    node_type: 'task',
    title: 'Task one',
    position: { x: 0, y: 160 },
    ...overrides,
  };
}

function validEdge(overrides: Record<string, unknown> = {}) {
  return {
    edge_key: 'edge-1',
    source_node_key: 'phase-1',
    target_node_key: 'task-1',
    ...overrides,
  };
}

describe('UpdateProjectRequestSchema', () => {
  it('accepts a 120-character trimmed name', () => {
    const res = UpdateProjectRequestSchema.safeParse({ name: 'a'.repeat(120) });
    assert.equal(res.success, true);
  });

  it('rejects a 121-character name', () => {
    const res = UpdateProjectRequestSchema.safeParse({ name: 'a'.repeat(121) });
    assert.equal(res.success, false);
  });

  it('trims the name before the length check', () => {
    const res = UpdateProjectRequestSchema.safeParse({ name: '  Named  ' });
    assert.equal(res.success, true);
    assert.equal(res.data?.name, 'Named');
  });

  it('rejects a whitespace-only name', () => {
    const res = UpdateProjectRequestSchema.safeParse({ name: '   ' });
    assert.equal(res.success, false);
  });

  it('accepts idea at 4000 and rejects 4001', () => {
    assert.equal(
      UpdateProjectRequestSchema.safeParse({ idea: 'a'.repeat(4000) }).success,
      true
    );
    assert.equal(
      UpdateProjectRequestSchema.safeParse({ idea: 'a'.repeat(4001) }).success,
      false
    );
  });

  it('accepts description at 2000 and rejects 2001', () => {
    assert.equal(
      UpdateProjectRequestSchema.safeParse({ description: 'a'.repeat(2000) })
        .success,
      true
    );
    assert.equal(
      UpdateProjectRequestSchema.safeParse({ description: 'a'.repeat(2001) })
        .success,
      false
    );
  });

  it('accepts null idea and description', () => {
    const res = UpdateProjectRequestSchema.safeParse({
      idea: null,
      description: null,
    });
    assert.equal(res.success, true);
  });

  it('rejects an unknown status', () => {
    const res = UpdateProjectRequestSchema.safeParse({ status: 'deleted' });
    assert.equal(res.success, false);
  });

  it('rejects an empty body', () => {
    assert.equal(UpdateProjectRequestSchema.safeParse({}).success, false);
  });

  it('rejects unknown fields', () => {
    const res = UpdateProjectRequestSchema.safeParse({
      name: 'Valid',
      user_id: 'not-allowed',
    });
    assert.equal(res.success, false);
  });

  it('rejects a viewport with a non-finite value', () => {
    const res = UpdateProjectRequestSchema.safeParse({
      workflow_viewport: { x: Number.NaN, y: 0, zoom: 1 },
    });
    assert.equal(res.success, false);
  });

  it('rejects a viewport outside the zoom range', () => {
    const res = UpdateProjectRequestSchema.safeParse({
      workflow_viewport: { x: 0, y: 0, zoom: 5 },
    });
    assert.equal(res.success, false);
  });
});

describe('GeneratePlanRequestSchema', () => {
  it('accepts omitted instructions', () => {
    assert.equal(GeneratePlanRequestSchema.safeParse({}).success, true);
  });

  it('accepts instructions at 1 and 4000 characters', () => {
    assert.equal(
      GeneratePlanRequestSchema.safeParse({ instructions: 'a' }).success,
      true
    );
    assert.equal(
      GeneratePlanRequestSchema.safeParse({ instructions: 'a'.repeat(4000) })
        .success,
      true
    );
  });

  it('rejects empty and 4001-character instructions', () => {
    assert.equal(
      GeneratePlanRequestSchema.safeParse({ instructions: '' }).success,
      false
    );
    assert.equal(
      GeneratePlanRequestSchema.safeParse({ instructions: 'a'.repeat(4001) })
        .success,
      false
    );
  });

  it('rejects unknown fields', () => {
    const res = GeneratePlanRequestSchema.safeParse({ model: 'other' });
    assert.equal(res.success, false);
  });
});

describe('WorkflowNodeInputSchema', () => {
  it('accepts a valid node and defaults data to an object', () => {
    const res = WorkflowNodeInputSchema.safeParse(validNode());
    assert.equal(res.success, true);
    assert.deepEqual(res.data?.data, {});
  });

  it('accepts a valid node_key pattern and rejects an invalid one', () => {
    assert.equal(
      WorkflowNodeInputSchema.safeParse(validNode({ node_key: 'A-z_09' })).success,
      true
    );
    assert.equal(
      WorkflowNodeInputSchema.safeParse(validNode({ node_key: '-bad' })).success,
      false
    );
    assert.equal(
      WorkflowNodeInputSchema.safeParse(validNode({ node_key: 'a'.repeat(65) }))
        .success,
      false
    );
  });

  it('accepts title at 200 and rejects 201', () => {
    assert.equal(
      WorkflowNodeInputSchema.safeParse(validNode({ title: 'a'.repeat(200) }))
        .success,
      true
    );
    assert.equal(
      WorkflowNodeInputSchema.safeParse(validNode({ title: 'a'.repeat(201) }))
        .success,
      false
    );
  });

  it('accepts description at 2000 and rejects 2001', () => {
    assert.equal(
      WorkflowNodeInputSchema.safeParse(
        validNode({ description: 'a'.repeat(2000) })
      ).success,
      true
    );
    assert.equal(
      WorkflowNodeInputSchema.safeParse(
        validNode({ description: 'a'.repeat(2001) })
      ).success,
      false
    );
  });

  it('accepts phase at 64 and rejects 65', () => {
    assert.equal(
      WorkflowNodeInputSchema.safeParse(validNode({ phase: 'a'.repeat(64) }))
        .success,
      true
    );
    assert.equal(
      WorkflowNodeInputSchema.safeParse(validNode({ phase: 'a'.repeat(65) }))
        .success,
      false
    );
  });

  it('rejects NaN and Infinity coordinates', () => {
    assert.equal(
      WorkflowNodeInputSchema.safeParse(
        validNode({ position: { x: Number.NaN, y: 0 } })
      ).success,
      false
    );
    assert.equal(
      WorkflowNodeInputSchema.safeParse(
        validNode({ position: { x: 0, y: Number.POSITIVE_INFINITY } })
      ).success,
      false
    );
  });

  it('rejects extra position keys', () => {
    const res = WorkflowNodeInputSchema.safeParse(
      validNode({ position: { x: 0, y: 0, z: 1 } })
    );
    assert.equal(res.success, false);
  });

  it('rejects data that is an array', () => {
    assert.equal(
      WorkflowNodeInputSchema.safeParse(validNode({ data: [] })).success,
      false
    );
  });

  it('rejects data larger than 8 KiB', () => {
    const res = WorkflowNodeInputSchema.safeParse(
      validNode({ data: { blob: 'a'.repeat(9000) } })
    );
    assert.equal(res.success, false);
  });

  it('rejects an unknown node_type', () => {
    const res = WorkflowNodeInputSchema.safeParse(
      validNode({ node_type: 'epic' })
    );
    assert.equal(res.success, false);
  });

  it('rejects unknown fields', () => {
    const res = WorkflowNodeInputSchema.safeParse(
      validNode({ project_id: 'client-supplied' })
    );
    assert.equal(res.success, false);
  });
});

describe('WorkflowEdgeInputSchema', () => {
  it('accepts a valid edge', () => {
    assert.equal(WorkflowEdgeInputSchema.safeParse(validEdge()).success, true);
  });

  it('rejects an invalid edge_key pattern', () => {
    assert.equal(
      WorkflowEdgeInputSchema.safeParse(validEdge({ edge_key: '_bad' })).success,
      false
    );
  });

  it('rejects a self-loop edge', () => {
    const res = WorkflowEdgeInputSchema.safeParse(
      validEdge({ target_node_key: 'phase-1' })
    );
    assert.equal(res.success, false);
  });

  it('accepts edges whose endpoints are absent from the payload (presence is checked in the service)', () => {
    const res = WorkflowEdgeInputSchema.safeParse(
      validEdge({ source_node_key: 'missing-a', target_node_key: 'missing-b' })
    );
    assert.equal(res.success, true);
  });
});

describe('SaveWorkflowRequestSchema', () => {
  it('accepts a valid graph', () => {
    const res = SaveWorkflowRequestSchema.safeParse({
      nodes: [validNode()],
      edges: [validEdge()],
    });
    assert.equal(res.success, true);
  });

  it('rejects more than 500 nodes', () => {
    const nodes = Array.from({ length: 501 }, (_, i) =>
      validNode({ node_key: `n${i}` })
    );
    assert.equal(
      SaveWorkflowRequestSchema.safeParse({ nodes, edges: [] }).success,
      false
    );
  });

  it('rejects more than 1500 edges', () => {
    const edges = Array.from({ length: 1501 }, (_, i) =>
      validEdge({ edge_key: `e${i}` })
    );
    assert.equal(
      SaveWorkflowRequestSchema.safeParse({ nodes: [], edges }).success,
      false
    );
  });

  it('rejects unknown fields', () => {
    const res = SaveWorkflowRequestSchema.safeParse({
      nodes: [],
      edges: [],
      project_id: 'client-supplied',
    });
    assert.equal(res.success, false);
  });
});

describe('WorkflowFromPlanRequestSchema', () => {
  it('accepts a positive integer version', () => {
    assert.equal(
      WorkflowFromPlanRequestSchema.safeParse({ version: 1 }).success,
      true
    );
  });

  it('rejects zero, fractional, and non-numeric versions', () => {
    assert.equal(
      WorkflowFromPlanRequestSchema.safeParse({ version: 0 }).success,
      false
    );
    assert.equal(
      WorkflowFromPlanRequestSchema.safeParse({ version: 1.5 }).success,
      false
    );
    assert.equal(
      WorkflowFromPlanRequestSchema.safeParse({ version: '1' }).success,
      false
    );
  });

  it('rejects unknown fields', () => {
    const res = WorkflowFromPlanRequestSchema.safeParse({
      version: 1,
      project_id: 'client-supplied',
    });
    assert.equal(res.success, false);
  });
});

describe('GenerateDocumentsRequestSchema', () => {
  it('defaults to all document types when omitted', () => {
    const res = GenerateDocumentsRequestSchema.safeParse({});
    assert.equal(res.success, true);
    assert.equal(res.data?.types.length, 9);
    assert.equal(res.data?.types[0], 'PRD.md');
  });

  it('accepts a unique subset', () => {
    const res = GenerateDocumentsRequestSchema.safeParse({
      types: ['PRD.md', '.gitignore'],
    });
    assert.equal(res.success, true);
  });

  it('rejects an empty list', () => {
    assert.equal(
      GenerateDocumentsRequestSchema.safeParse({ types: [] }).success,
      false
    );
  });

  it('rejects an unknown document type', () => {
    assert.equal(
      GenerateDocumentsRequestSchema.safeParse({ types: ['README.md'] })
        .success,
      false
    );
  });

  it('rejects duplicate document types', () => {
    assert.equal(
      GenerateDocumentsRequestSchema.safeParse({
        types: ['PRD.md', 'PRD.md'],
      }).success,
      false
    );
  });

  it('rejects unknown fields', () => {
    const res = GenerateDocumentsRequestSchema.safeParse({ model: 'other' });
    assert.equal(res.success, false);
  });
});

describe('UpdateDocumentRequestSchema', () => {
  it('accepts content at 200000 and rejects 200001', () => {
    assert.equal(
      UpdateDocumentRequestSchema.safeParse({ content: 'a'.repeat(200_000) })
        .success,
      true
    );
    assert.equal(
      UpdateDocumentRequestSchema.safeParse({ content: 'a'.repeat(200_001) })
        .success,
      false
    );
  });

  it('accepts a valid rename and rejects an unknown file name', () => {
    assert.equal(
      UpdateDocumentRequestSchema.safeParse({ file_name: 'PRD.md' }).success,
      true
    );
    assert.equal(
      UpdateDocumentRequestSchema.safeParse({ file_name: 'README.md' }).success,
      false
    );
  });

  it('rejects an empty body', () => {
    assert.equal(UpdateDocumentRequestSchema.safeParse({}).success, false);
  });

  it('rejects unknown fields', () => {
    const res = UpdateDocumentRequestSchema.safeParse({
      content: 'text',
      version: 99,
    });
    assert.equal(res.success, false);
  });
});

describe('ExportDocumentsQuerySchema', () => {
  it('accepts an omitted fileNames query', () => {
    assert.equal(ExportDocumentsQuerySchema.safeParse({}).success, true);
  });

  it('accepts a comma-separated fileNames query', () => {
    assert.equal(
      ExportDocumentsQuerySchema.safeParse({ fileNames: 'PRD.md,BRIEF.md' })
        .success,
      true
    );
  });

  it('rejects a non-string fileNames query', () => {
    assert.equal(
      ExportDocumentsQuerySchema.safeParse({ fileNames: 123 }).success,
      false
    );
  });
});

describe('toZodFieldDetails', () => {
  it('returns only paths and constant messages, never input values', () => {
    const result = UpdateProjectRequestSchema.safeParse({
      name: SENTINEL.repeat(20),
      idea: SENTINEL.repeat(300),
    });
    assert.equal(result.success, false);
    const details = toZodFieldDetails(result.error.issues);
    assert.ok(details.length > 0);
    assert.equal(
      JSON.stringify(details).includes(SENTINEL),
      false,
      'details leaked the input value'
    );
    for (const detail of details) {
      assert.equal(typeof detail.path, 'string');
      assert.ok(detail.message.length > 0);
    }
  });
});
