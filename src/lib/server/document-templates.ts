export const TEMPLATE_DOCUMENT_TYPES = ['.env.example', '.gitignore'] as const;

export type TemplateDocumentType = (typeof TEMPLATE_DOCUMENT_TYPES)[number];

const ENV_EXAMPLE = [
  'NEXT_PUBLIC_SUPABASE_URL=',
  'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=',
  'CIORA_API_KEY=',
  'CIORA_BASE_URL=',
  'CIORA_MODEL=',
  '',
].join('\n');

const GITIGNORE = [
  'node_modules/',
  '.next/',
  'out/',
  'build/',
  'coverage/',
  '.env',
  '.env.*',
  '!.env.example',
  '*.log',
  '.DS_Store',
  '',
].join('\n');

const TEMPLATES: Record<TemplateDocumentType, string> = {
  '.env.example': ENV_EXAMPLE,
  '.gitignore': GITIGNORE,
};

export function isTemplateDocumentType(
  name: string
): name is TemplateDocumentType {
  return (TEMPLATE_DOCUMENT_TYPES as readonly string[]).includes(name);
}

export function getTemplateDocument(name: TemplateDocumentType): string {
  return TEMPLATES[name];
}
