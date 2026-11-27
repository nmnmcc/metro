export interface Task {
  id: string;
  title: string;
  completed: boolean;
}

export const taskStorageKey = "metro-todo:v1";

const sampleTasks: Task[] = [
  { id: "sample-table", title: "Reserve a table for Friday", completed: false },
  { id: "sample-books", title: "Pick up library holds", completed: false },
  { id: "sample-route", title: "Send the hiking route to Mina", completed: false },
  { id: "sample-hours", title: "Check the Sunday market hours", completed: true },
];

function isTask(value: unknown): value is Task {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    typeof value.id === "string" &&
    "title" in value &&
    typeof value.title === "string" &&
    value.title.trim().length > 0 &&
    "completed" in value &&
    typeof value.completed === "boolean"
  );
}

export function readTasks(): Task[] | null {
  try {
    const stored = localStorage.getItem(taskStorageKey);
    if (stored === null) return sampleTasks;
    const parsed: unknown = JSON.parse(stored);
    if (!Array.isArray(parsed)) return [];
    const entries: unknown[] = parsed;
    return [...new Map(entries.filter(isTask).map((task) => [task.id, task])).values()];
  } catch {
    return null;
  }
}

export function readDraft(key: string): string | null {
  try {
    return sessionStorage.getItem(`${taskStorageKey}:draft:${key}`);
  } catch {
    return null;
  }
}

export function writeDraft(key: string, value: string | null): void {
  try {
    const draftKey = `${taskStorageKey}:draft:${key}`;
    if (value === null) sessionStorage.removeItem(draftKey);
    else sessionStorage.setItem(draftKey, value);
  } catch {
    // An open form still holds its draft if session storage is unavailable.
  }
}

export function writeTasks(tasks: Task[]): boolean {
  try {
    localStorage.setItem(taskStorageKey, JSON.stringify(tasks));
    return true;
  } catch {
    return false;
  }
}
