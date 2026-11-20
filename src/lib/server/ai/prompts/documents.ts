import type {
  DocumentType,
  PlanContent,
  ProjectMessage,
} from '../../../types/api.ts';
import type { CioraMessage } from '../../ciora.ts';

export const MAX_DOCUMENT_CONTEXT_MESSAGES = 20;
export const MAX_DOCUMENT_CONTEXT_CHARS = 12_000;
export const MAX_DOCUMENT_PLAN_CHARS = 12_000;
export const MAX_DOCUMENT_WORKFLOW_CHARS = 8_000;
export const MAX_WORKFLOW_NODES_IN_PROMPT = 200;

export interface DocumentsPromptProject {
  name: string;
  idea: string | null;
  description: string | null;
}

export interface DocumentsPromptWorkflowNode {
  node_key: string;
  node_type: string;
  title: string;
  phase: string | null;
}

export interface DocumentsPromptWorkflow {
  nodes: DocumentsPromptWorkflowNode[];
  edgeCount: number;
}

const SYSTEM_PROMPT =
  'You write project documentation. Respond with a single JSON object and ' +
  'nothing else: no Markdown outside the JSON, no code fences, no prose. ' +
  'The JSON must match this shape exactly:\n' +
  '{"documents":[{"file_name":string,"content":string}]}\n' +
  'Write exactly one document for each requested file_name and no others. ' +
  'The content must be Markdown. Never include real credentials, API keys, ' +
  'tokens, passwords, or secrets; use obvious placeholders instead. ' +
  'Clearly mark confirmed requirements separately from assumptions and ' +
  'suggestions.';

function boundedHistory(messages: ProjectMessage[]): ProjectMessage[] {
  const recent = messages.slice(-MAX_DOCUMENT_CONTEXT_MESSAGES);
  const selected: ProjectMessage[] = [];
  let chars = 0;

  for (let i = recent.length - 1; i >= 0; i -= 1) {
    const length = recent[i].content.length;
    if (chars + length > MAX_DOCUMENT_CONTEXT_CHARS) break;
    selected.unshift(recent[i]);
    chars += length;
  }

  return selected;
}

function boundedPlan(content: PlanContent): string {
  const serialized = JSON.stringify(content);
  if (serialized.length <= MAX_DOCUMENT_PLAN_CHARS) return serialized;
  return `${serialized.slice(0, MAX_DOCUMENT_PLAN_CHARS)}\n[truncated at ${MAX_DOCUMENT_PLAN_CHARS} characters]`;
}

function boundedWorkflow(workflow: DocumentsPromptWorkflow): string {
  const nodes = workflow.nodes.slice(0, MAX_WORKFLOW_NODES_IN_PROMPT).map(
    (node) =>
      `${node.node_key} | ${node.node_type} | ${node.title} | ${node.phase ?? '-'}`
  );
  const serialized = [
    `Node count: ${workflow.nodes.length}`,
    `Edge count: ${workflow.edgeCount}`,
    ...nodes,
  ].join('\n');

  if (serialized.length <= MAX_DOCUMENT_WORKFLOW_CHARS) return serialized;
  return `${serialized.slice(0, MAX_DOCUMENT_WORKFLOW_CHARS)}\n[truncated at ${MAX_DOCUMENT_WORKFLOW_CHARS} characters]`;
}

export function buildDocumentsPrompt(
  project: DocumentsPromptProject,
  types: DocumentType[],
  latestPlan: PlanContent | null,
  workflow: DocumentsPromptWorkflow,
  history: ProjectMessage[]
): CioraMessage[] {
  const lines = [
    `Project name: ${project.name}`,
    `Idea: ${project.idea ?? '(none)'}`,
    `Description: ${project.description ?? '(none)'}`,
    '',
    `Requested documents: ${types.join(', ')}`,
  ];

  if (latestPlan) {
    lines.push('', 'Latest plan:', boundedPlan(latestPlan));
  }

  if (workflow.nodes.length > 0 || workflow.edgeCount > 0) {
    lines.push('', 'Workflow graph summary:', boundedWorkflow(workflow));
  }

  const selected = boundedHistory(history);
  if (selected.length > 0) {
    lines.push('', 'Recent conversation:');
    for (const message of selected) {
      lines.push(`${message.role}: ${message.content}`);
    }
  }

  return [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: lines.join('\n') },
  ];
}
