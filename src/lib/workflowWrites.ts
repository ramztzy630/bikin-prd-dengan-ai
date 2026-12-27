// Workflow writes that may still be running after their view unmounts. Every
// view waits for them before loading, so it never shows or saves an older graph.
const running = new Map<string, Set<Promise<unknown>>>();

export function trackWorkflowWrite<T>(projectId: string, write: Promise<T>): Promise<T> {
  const writes = running.get(projectId) ?? new Set();
  running.set(projectId, writes.add(write));
  const finish = () => {
    writes.delete(write);
    if (writes.size === 0 && running.get(projectId) === writes) running.delete(projectId);
  };
  write.then(finish, finish);
  return write;
}

export async function workflowWritesSettled(projectId: string): Promise<void> {
  await Promise.allSettled(running.get(projectId) ?? []);
}
