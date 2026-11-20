import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DOCUMENT_TYPES } from '../src/lib/server/schemas.ts';
import { validateFileName } from '../src/lib/server/file-names.ts';

describe('validateFileName', () => {
  it('accepts every allowlisted document name', () => {
    for (const name of DOCUMENT_TYPES) {
      assert.equal(validateFileName(name), true, name);
    }
  });

  it('accepts the two dotted template names', () => {
    assert.equal(validateFileName('.env.example'), true);
    assert.equal(validateFileName('.gitignore'), true);
  });

  it('rejects path separators, dot-dot, control characters, and other dotfiles', () => {
    const invalid = [
      'PRD/evil.md',
      'PRD\\evil.md',
      '..',
      '../PRD.md',
      'PRD..md',
      '.env',
      '.env.local',
      '.hidden',
      'PRD.md\u0000',
      'PRD\n.md',
      '',
    ];
    for (const name of invalid) {
      assert.equal(validateFileName(name), false, JSON.stringify(name));
    }
  });
});
