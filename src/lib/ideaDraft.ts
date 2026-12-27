/** Hands the idea typed on the dashboard to the new project's chat. */
const key = (projectId: string) => `idea-draft:${projectId}`;

export function storeIdeaDraft(projectId: string, idea: string): void {
  try {
    sessionStorage.setItem(key(projectId), idea);
  } catch {
    // Storage unavailable: the idea is still saved on the project itself.
  }
}

/** Reads the draft once, so a reload never sends it twice. */
export function takeIdeaDraft(projectId: string): string | null {
  try {
    const idea = sessionStorage.getItem(key(projectId));
    sessionStorage.removeItem(key(projectId));
    return idea;
  } catch {
    return null;
  }
}
