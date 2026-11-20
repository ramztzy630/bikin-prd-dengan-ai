import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  TEMPLATE_DOCUMENT_TYPES,
  getTemplateDocument,
  isTemplateDocumentType,
} from '../src/lib/server/document-templates.ts';
import { hasSecretLikeValue } from '../src/lib/server/documents.ts';

describe('document templates', () => {
  it('exports only the two fixed template names', () => {
    assert.deepEqual([...TEMPLATE_DOCUMENT_TYPES], ['.env.example', '.gitignore']);
    assert.equal(isTemplateDocumentType('.env.example'), true);
    assert.equal(isTemplateDocumentType('.gitignore'), true);
    assert.equal(isTemplateDocumentType('PRD.md'), false);
  });

  it('.env.example contains placeholder keys with empty values only', () => {
    const content = getTemplateDocument('.env.example');
    const lines = content.split('\n').filter((line) => line.length > 0);
    assert.ok(lines.length > 0);

    for (const line of lines) {
      assert.match(line, /^[A-Z][A-Z0-9_]*=$/);
      assert.equal(line.slice(line.indexOf('=') + 1), '');
    }
  });

  it('templates contain no secret-like values', () => {
    for (const name of TEMPLATE_DOCUMENT_TYPES) {
      assert.equal(hasSecretLikeValue(getTemplateDocument(name)), false, name);
    }
  });
});
