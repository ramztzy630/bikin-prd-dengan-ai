import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { projectNameFromIdea, validateProjectInput } from '../src/lib/validation/projectInput.ts';

describe('projectNameFromIdea', () => {
  it('uses the first line', () => {
    assert.equal(projectNameFromIdea('  Kasir   warung \nDetail lain'), 'Kasir warung');
  });

  it('cuts long ideas at a word and stays valid', () => {
    const name = projectNameFromIdea('aplikasi pencatatan penjualan untuk toko kelontong dengan banyak cabang');
    assert.equal(name, 'aplikasi pencatatan penjualan untuk toko kelontong dengan…');
    assert.equal(validateProjectInput({ name }).valid, true);
    assert.equal(validateProjectInput({ name: projectNameFromIdea('x'.repeat(4000)) }).valid, true);
  });
});
