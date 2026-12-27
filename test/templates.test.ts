import assert from 'node:assert/strict';
import { existsSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { it } from 'node:test';
import { starterFiles } from '../scripts/build-starters.ts';
import { DESIGNS, describeSelection, selectionFrom, STARTERS } from '../src/lib/templates.ts';
import { LIMITS } from '../src/lib/validation/projectInput.ts';

const root = join(import.meta.dirname, '..');

it('every listed template has its files', () => {
  assert.deepEqual(STARTERS.map((s) => s.id).sort(), readdirSync(join(root, 'starters')).sort());
  for (const { id } of DESIGNS) {
    assert.ok(existsSync(join(root, 'public/designs', `${id}.html`)), id);
    assert.ok(existsSync(join(root, 'public/designs', `${id}.webp`)), id);
  }
});

it('starter downloads hold source files only', () => {
  const secret = join(root, 'starters/nextjs/.env.test-only');
  writeFileSync(secret, 'X=1');
  try {
    for (const { id } of STARTERS) {
      const names = starterFiles(id).map((entry) => entry.name);
      assert.ok(names.includes(`starter-${id}/README.md`), id);
      const banned = names.filter((name) =>
        /node_modules|\.next\/|\.output|\.data|\/\.env(?!\.example$)/.test(name)
      );
      assert.deepEqual(banned, []);
    }
  } finally {
    rmSync(secret);
  }
});

it('a selection survives the trip through the project description', () => {
  assert.equal(describeSelection({}), null);
  for (const starter of STARTERS) {
    for (const design of DESIGNS) {
      const text = describeSelection({ starter, design })!;
      assert.ok(text.length <= LIMITS.descriptionMax);
      assert.deepEqual(selectionFrom(text), { starter, design });
    }
  }
  assert.deepEqual(selectionFrom(null), { starter: undefined, design: undefined });
});
