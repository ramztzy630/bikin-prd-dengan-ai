import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createAutosaver, type SaveStatus } from '../src/lib/autosave.ts';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe('createAutosaver', () => {
  it('saves only the latest snapshot after the delay', async () => {
    const saved: number[] = [];
    const saver = createAutosaver<number>({ save: async (v) => { saved.push(v); }, onStatus: () => {}, delayMs: 5 });
    saver.schedule(1);
    saver.schedule(2);
    assert.equal(saver.isDirty(), true);
    await wait(20);
    assert.deepEqual(saved, [2]);
    assert.equal(saver.isDirty(), false);
  });

  it('never runs two saves at once and finishes with the newest', async () => {
    const saved: number[] = [];
    let active = 0;
    const saver = createAutosaver<number>({
      save: async (v) => {
        active += 1;
        assert.equal(active, 1);
        await wait(10);
        active -= 1;
        saved.push(v);
      },
      onStatus: () => {},
      delayMs: 1000,
    });
    saver.schedule(1);
    const first = saver.flush();
    saver.schedule(2);
    await Promise.all([first, saver.flush()]);
    assert.deepEqual(saved, [1, 2]);
  });

  it('keeps a failed snapshot for retry', async () => {
    const statuses: SaveStatus[] = [];
    const saved: number[] = [];
    let fail = true;
    const saver = createAutosaver<number>({
      save: async (v) => { if (fail) throw new Error('offline'); saved.push(v); },
      onStatus: (s) => { statuses.push(s); },
      delayMs: 1000,
    });
    saver.schedule(7);
    await saver.flush();
    assert.equal(statuses.at(-1), 'error');
    assert.equal(saver.isDirty(), true);
    fail = false;
    await saver.flush();
    assert.deepEqual(saved, [7]);
    assert.equal(statuses.at(-1), 'saved');
  });

  it('cancel drops pending work', async () => {
    const saved: number[] = [];
    const saver = createAutosaver<number>({ save: async (v) => { saved.push(v); }, onStatus: () => {}, delayMs: 5 });
    saver.schedule(1);
    await saver.cancel();
    await wait(15);
    assert.deepEqual(saved, []);
  });
});
