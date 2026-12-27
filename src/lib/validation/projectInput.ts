/**
 * Validation limits and pure validation functions for project inputs and chat messages.
 * Derived from docs/API_CONTRACT.md §11.
 * Pure module: no React, no DOM, no process.env.
 */

export const LIMITS = {
  projectNameMin: 1,
  projectNameMax: 120,
  ideaMax: 4000,
  descriptionMax: 2000,
  chatMessageMin: 1,
  chatMessageMax: 8000,
} as const;

export interface ProjectInput {
  name: string;
  idea?: string | null;
  description?: string | null;
}

export type ProjectInputField = 'name' | 'idea' | 'description';

export interface ProjectInputError {
  field: ProjectInputField;
  message: string;
}

export interface ProjectValidationResult {
  valid: boolean;
  errors: ProjectInputError[];
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateProjectInput(input: ProjectInput): ProjectValidationResult {
  const errors: ProjectInputError[] = [];
  const trimmedName = (input.name ?? '').trim();

  if (trimmedName.length < LIMITS.projectNameMin) {
    errors.push({ field: 'name', message: 'Project name is required.' });
  } else if (trimmedName.length > LIMITS.projectNameMax) {
    errors.push({
      field: 'name',
      message: `Name must be ${LIMITS.projectNameMax} characters or less (currently ${trimmedName.length}).`,
    });
  }

  if (input.idea && input.idea.length > LIMITS.ideaMax) {
    errors.push({
      field: 'idea',
      message: `Idea must be ${LIMITS.ideaMax} characters or less (currently ${input.idea.length}).`,
    });
  }

  if (input.description && input.description.length > LIMITS.descriptionMax) {
    errors.push({
      field: 'description',
      message: `Description must be ${LIMITS.descriptionMax} characters or less (currently ${input.description.length}).`,
    });
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

export function validateChatMessage(text: string): ValidationResult {
  const errors: string[] = [];
  const trimmed = (text ?? '').trim();

  if (trimmed.length < LIMITS.chatMessageMin) {
    errors.push('Message cannot be empty.');
  } else if (trimmed.length > LIMITS.chatMessageMax) {
    errors.push(
      `Message must be ${LIMITS.chatMessageMax} characters or less (currently ${trimmed.length}).`
    );
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/** Short project name taken from the first line of an idea. */
export function projectNameFromIdea(idea: string, max = 60): string {
  const line = (idea.trim().split('\n')[0] ?? '').trim().replace(/\s+/g, ' ');
  if (line.length <= max) return line;
  const cut = line.slice(0, max);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > max / 2 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}
