import { DOCUMENT_TYPES } from './schemas.ts';
import type { DocumentType } from '../types/api.ts';

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const DEFAULT_DOTTED_NAMES = new Set(['.env.example', '.gitignore']);

export function validateFileName(name: string): name is DocumentType {
  if (!(DOCUMENT_TYPES as readonly string[]).includes(name)) return false;
  if (name.includes('/') || name.includes('\\')) return false;
  if (name.includes('..') || CONTROL_CHARS.test(name)) return false;
  if (name.startsWith('.') && !DEFAULT_DOTTED_NAMES.has(name)) return false;
  return true;
}
