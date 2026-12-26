export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

export interface Autosaver<T> {
  schedule(value: T): void;
  /** Saves pending work now. Resolves when the queue settles; never rejects. */
  flush(): Promise<void>;
  /** Drops pending work and waits for a save already in flight. */
  cancel(): Promise<void>;
  isDirty(): boolean;
}

/**
 * Debounced, serialized saving of full snapshots. Only one save runs at a
 * time, so an older snapshot can never overwrite a newer one. A failed
 * snapshot stays pending so flush() can retry it.
 */
export function createAutosaver<T>(options: {
  save: (value: T) => Promise<unknown>;
  onStatus: (status: SaveStatus, error?: unknown) => void;
  delayMs?: number;
}): Autosaver<T> {
  const { save, onStatus, delayMs = 800 } = options;
  let pending: { value: T } | null = null;
  let running: Promise<void> | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;

  async function drain(): Promise<void> {
    while (pending) {
      const item: { value: T } = pending;
      pending = null;
      onStatus('saving');
      try {
        await save(item.value);
      } catch (error) {
        pending ??= item;
        onStatus('error', error);
        return;
      }
    }
    onStatus('saved');
  }

  function flush(): Promise<void> {
    clearTimeout(timer);
    if (running) return running;
    if (!pending) return Promise.resolve();
    running = drain().finally(() => {
      running = null;
    });
    return running;
  }

  return {
    schedule(value) {
      pending = { value };
      onStatus('saving');
      clearTimeout(timer);
      timer = setTimeout(() => void flush(), delayMs);
    },
    flush,
    async cancel() {
      clearTimeout(timer);
      pending = null;
      if (running) await running;
      pending = null;
    },
    isDirty: () => pending !== null || running !== null,
  };
}
