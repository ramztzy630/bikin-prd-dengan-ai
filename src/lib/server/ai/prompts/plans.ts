import type { PlanContent, ProjectMessage } from '../../../types/api.ts';
import type { CioraMessage } from '../../ciora.ts';

export const MAX_PLAN_CONTEXT_MESSAGES = 20;
export const MAX_PLAN_CONTEXT_CHARS = 12_000;
export const MAX_PREVIOUS_PLAN_CHARS = 12_000;

export interface PlanPromptProject {
  name: string;
  idea: string | null;
  description: string | null;
}

const SYSTEM_PROMPT =
  'You are a product planning assistant. Respond with a single JSON object ' +
  'and nothing else: no Markdown, no code fences, no prose. The JSON must ' +
  'match this shape exactly:\n' +
  '{"content":{"title":string,"summary":string,"goals":string[],' +
  '"non_goals":string[],"target_users":string[],' +
  '"features":[{"key":string,"title":string,"description":string,' +
  '"priority":"must"|"should"|"could"}],' +
  '"phases":[{"key":string,"name":string,"description":string,' +
  '"tasks":[{"key":string,"title":string,"description":string,' +
  '"type":"idea"|"decision"|"task"|"document"|"milestone"}]}],' +
  '"open_questions":string[]},"assumptions":string[]}\n' +
  'Keys must match /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/. ' +
  'Do not invent features the user has not asked for.';

function boundedHistory(messages: ProjectMessage[]): ProjectMessage[] {
  const recent = messages.slice(-MAX_PLAN_CONTEXT_MESSAGES);
  const selected: ProjectMessage[] = [];
  let chars = 0;

  for (let i = recent.length - 1; i >= 0; i -= 1) {
    const length = recent[i].content.length;
    if (chars + length > MAX_PLAN_CONTEXT_CHARS) break;
    selected.unshift(recent[i]);
    chars += length;
  }

  return selected;
}

function boundedPreviousPlan(content: PlanContent): string {
  const serialized = JSON.stringify(content);
  if (serialized.length <= MAX_PREVIOUS_PLAN_CHARS) return serialized;
  // Truncated at a fixed length so the prompt stays bounded.
  return `${serialized.slice(0, MAX_PREVIOUS_PLAN_CHARS)}\n[truncated at ${MAX_PREVIOUS_PLAN_CHARS} characters]`;
}

export function buildPlanPrompt(
  project: PlanPromptProject,
  history: ProjectMessage[],
  instructions?: string,
  previousPlan?: PlanContent | null
): CioraMessage[] {
  const lines = [
    `Project name: ${project.name}`,
    `Idea: ${project.idea ?? '(none)'}`,
    `Description: ${project.description ?? '(none)'}`,
  ];

  if (instructions) {
    lines.push(`User guidance: ${instructions}`);
  }

  if (previousPlan) {
    lines.push(
      '',
      'Previous plan (most recent version):',
      boundedPreviousPlan(previousPlan)
    );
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
