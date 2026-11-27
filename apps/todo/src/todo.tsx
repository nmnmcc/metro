import { Button, Notice, Radio, RadioGroup } from "@nmnmcc/metro-controls";
import { animateCollectionChange, cancelCollectionMotion, enterPage } from "@nmnmcc/metro-motion";
import { Page } from "@nmnmcc/metro-navigation";
import { AppBar, AppBarButton, AppBarMenuItem } from "@nmnmcc/metro-shell";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReactElement } from "react";
import { TaskForm } from "./task-form.js";
import { TaskRow } from "./task-row.js";
import { readTasks, taskStorageKey, writeTasks } from "./tasks.js";
import type { Task } from "./tasks.js";

type Filter = "all" | "active" | "completed";

const filters: Record<Filter, string> = { all: "All", active: "Active", completed: "Completed" };
const emptyMessages: Record<Filter, string> = {
  all: "There are no tasks yet.",
  active: "No active tasks.",
  completed: "No completed tasks.",
};

interface DeletedTask {
  task: Task;
  position: number;
}

interface RowFocus {
  target: number | string;
  action: boolean;
}

function matchesFilter(task: Task, filter: Filter): boolean {
  return filter === "all" || task.completed === (filter === "completed");
}

export function Todo(): ReactElement {
  const [tasks, setTasks] = useState(() => readTasks() ?? []);
  const [filter, setFilter] = useState<Filter>("all");
  const [deleted, setDeleted] = useState<DeletedTask[]>([]);
  const [saveFailed, setSaveFailed] = useState(false);
  const [showSaveNotice, setShowSaveNotice] = useState(false);
  const page = useRef<HTMLElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const newTask = useRef<HTMLInputElement | HTMLTextAreaElement>(null);
  const undoButton = useRef<HTMLButtonElement>(null);
  const nextFocus = useRef<RowFocus | "undo" | null>(null);
  const visible = tasks.filter((task) => matchesFilter(task, filter));
  const activeCount = tasks.filter((task) => !task.completed).length;

  useLayoutEffect(() => {
    const controller = new AbortController();
    const parts = page.current?.querySelectorAll(":scope > .metro-page-header, :scope > .metro-page-content");
    const collection = list.current;
    if (parts) void enterPage(parts, { signal: controller.signal });
    return () => {
      controller.abort();
      if (collection) cancelCollectionMotion(collection);
    };
  }, []);

  useLayoutEffect(() => {
    const pending = nextFocus.current;
    if (pending === null) return;
    nextFocus.current = null;
    if (pending === "undo") {
      undoButton.current?.focus();
      return;
    }
    const { target, action } = pending;
    const rows = Array.from(list.current?.querySelectorAll<HTMLElement>(":scope > li") ?? []);
    const row =
      typeof target === "number"
        ? rows[Math.min(target, rows.length - 1)]
        : rows.find((element) => element.dataset["metroMotionItem"] === target);
    const selector = action ? "[data-todo-row-actions]" : "[role='checkbox']";
    (row?.querySelector<HTMLElement>(`${selector}, input[type='text']`) ?? newTask.current)?.focus();
  });

  useEffect(() => {
    function sync(event: StorageEvent): void {
      if (saveFailed || event.storageArea !== localStorage || (event.key !== taskStorageKey && event.key !== null))
        return;
      const updated = readTasks();
      if (!updated) return;
      const focus = document.activeElement;
      const id = focus?.closest<HTMLElement>(".todo-row")?.dataset["metroMotionItem"];
      if (
        focus instanceof HTMLElement &&
        id &&
        !updated.some((task) => task.id === id && matchesFilter(task, filter))
      ) {
        const position = tasks.filter((task) => matchesFilter(task, filter)).findIndex((task) => task.id === id);
        nextFocus.current = { target: position, action: "todoRowActions" in focus.dataset };
      }
      animateCollectionChange(list.current, () => setTasks(updated));
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [filter, saveFailed, tasks]);

  function commit(update: (tasks: Task[]) => Task[], nextFilter = filter): void {
    const stored = saveFailed ? null : readTasks();
    const updated = update(stored ?? tasks);
    const saved = writeTasks(updated);
    animateCollectionChange(list.current, () => {
      setTasks(updated);
      setFilter(nextFilter);
      setSaveFailed(!saved);
      setShowSaveNotice(!saved);
    });
  }

  function removeTasks(remove: (task: Task) => boolean, focus: RowFocus | "undo"): void {
    commit((current) => {
      const removed = current.flatMap((task, position) => (remove(task) ? [{ task, position }] : []));
      if (removed.length === 0) return current;
      nextFocus.current = focus;
      setDeleted(removed);
      return current.filter((task) => !remove(task));
    });
  }

  function undoDelete(): void {
    const restored = deleted.find(({ task }) => matchesFilter(task, filter));
    const destination = restored ?? deleted[0];
    if (!destination) return;
    nextFocus.current = { target: destination.task.id, action: false };
    setDeleted([]);
    commit(
      (current) => {
        const updated = [...current];
        for (const { task, position } of deleted) {
          if (!updated.some((item) => item.id === task.id)) updated.splice(position, 0, task);
        }
        return updated;
      },
      restored ? filter : "all",
    );
  }

  return (
    <Page ref={page} title="Todo">
      <div className="todo-content">
        <Notice
          kind="error"
          open={showSaveNotice}
          close={{
            label: "Dismiss",
            onClose() {
              setShowSaveNotice(false);
              newTask.current?.focus();
            },
          }}
          action={
            <Button
              onClick={() => {
                if (writeTasks(tasks)) {
                  setSaveFailed(false);
                  setShowSaveNotice(false);
                  newTask.current?.focus();
                }
              }}
            >
              Retry saving
            </Button>
          }
        >
          Tasks could not be saved. Keep this page open and retry.
        </Notice>
        <TaskForm
          draftKey="new"
          input={newTask}
          onSave={(title) => {
            const id = crypto.getRandomValues(new Uint32Array(4)).join("-");
            const task: Task = { id, title, completed: false };
            commit((current) => [...current, task], filter === "completed" ? "active" : filter);
          }}
        />
        <section className="todo-list-section" aria-labelledby="todo-tasks-heading">
          <div className="todo-list-heading">
            <h2 id="todo-tasks-heading" className="metro-type--title">
              Tasks
            </h2>
            <output className="metro-type--caption metro-muted">{activeCount} active</output>
            <AppBar
              label="Task commands"
              moreLabel="Task commands"
              triggerLabel="Open task commands"
              closeLabel="Close commands"
              canvasRef={page}
              minimized
              create={<AppBarButton icon="add" label="New task" onClick={() => newTask.current?.focus()} />}
            >
              {activeCount < tasks.length && (
                <AppBarMenuItem label="Clear completed" onClick={() => removeTasks((task) => task.completed, "undo")} />
              )}
            </AppBar>
          </div>
          <RadioGroup
            label={<span className="metro-visually-hidden">Show tasks</span>}
            orientation="horizontal"
            value={filter}
            onValueChange={(value) => {
              if (value === "all" || value === "active" || value === "completed") {
                animateCollectionChange(list.current, () => setFilter(value));
              }
            }}
          >
            {Object.entries(filters).map(([value, label]) => (
              <Radio key={value} value={value}>
                {label}
              </Radio>
            ))}
          </RadioGroup>
          <div className="todo-recovery" data-visible={deleted.length > 0 || undefined}>
            <output className="metro-muted">
              {deleted.length === 1 ? "Task deleted." : deleted.length > 1 ? `${deleted.length} tasks deleted.` : ""}
            </output>
            {deleted.length > 0 && (
              <Button ref={undoButton} onClick={undoDelete}>
                Undo
              </Button>
            )}
          </div>
          {visible.length === 0 && <output className="todo-empty metro-muted">{emptyMessages[filter]}</output>}
          <ul className="todo-list" ref={list} hidden={visible.length === 0}>
            {visible.map((task, index) => (
              <TaskRow
                key={task.id}
                task={task}
                onChange={(change) => {
                  if (filter !== "all" && change.completed !== undefined) {
                    nextFocus.current = { target: index, action: false };
                  }
                  commit((current) => current.map((item) => (item.id === task.id ? { ...item, ...change } : item)));
                }}
                onDelete={() => removeTasks((item) => item.id === task.id, { target: index, action: true })}
              />
            ))}
          </ul>
        </section>
      </div>
    </Page>
  );
}
