import { useCallback, useLayoutEffect, useRef, useState } from "react";

/** Where a task is. `running.visible` turns on once the wait passes the delay before progress shows. */
export type TaskState<Result> =
  | { status: "idle" }
  | { status: "running"; visible: boolean; value: number | null }
  | { status: "success"; result: Result }
  | { status: "failure"; error: unknown }
  | { status: "canceled" };

/** What a running operation receives. */
export interface TaskContext {
  /** Aborts when the task is canceled, reset, replaced by a new run, or unmounted. */
  signal: AbortSignal;
  /** Reports determinate progress from 0 to 1, or `null` for indeterminate progress. */
  report: (value: number | null) => void;
}

/** The state and commands returned by `useTask`. */
export interface TaskController<Result> {
  state: TaskState<Result>;
  /** Starts a new attempt. It aborts the previous one, whose results and errors are then ignored. */
  run: (operation: (context: TaskContext) => Promise<Result>) => Promise<void>;
  /** Aborts the running attempt and shows the canceled state. */
  cancel: () => void;
  /** Aborts any attempt and returns to idle. */
  reset: () => void;
}

interface TaskAttempt {
  controller: AbortController;
  timer: ReturnType<typeof setTimeout> | undefined;
}

function abortAttempt(attempt: TaskAttempt | null): void {
  if (!attempt) return;
  clearTimeout(attempt.timer);
  attempt.controller.abort();
}

/**
 * Runs an async action with Metro progress rules: progress shows only after `delayMs` (500 ms by default), so quick
 * actions show their result at once. Only the latest attempt can update the state, and each new attempt clears the
 * result of the last one.
 */
export function useTask<Result>(delayMs = 500): TaskController<Result> {
  const [state, setState] = useState<TaskState<Result>>({ status: "idle" });
  const mounted = useRef(true);
  const active = useRef<TaskAttempt | null>(null);

  const stop = useCallback((): void => {
    const attempt = active.current;
    active.current = null;
    abortAttempt(attempt);
  }, []);

  useLayoutEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      stop();
    };
  }, [stop]);

  async function run(operation: (context: TaskContext) => Promise<Result>): Promise<void> {
    if (!mounted.current) return;
    const previous = active.current;
    const controller = new AbortController();
    const isCurrent = (): boolean => active.current?.controller === controller;
    setState({ status: "running", visible: delayMs <= 0, value: null });
    const timer =
      delayMs > 0
        ? setTimeout(() => {
            if (isCurrent()) {
              setState((current) => (current.status === "running" ? { ...current, visible: true } : current));
            }
          }, delayMs)
        : undefined;
    active.current = { controller, timer };
    abortAttempt(previous);
    if (!isCurrent()) return;
    try {
      const result = await operation({
        signal: controller.signal,
        report: (value) => {
          if (isCurrent()) setState((current) => (current.status === "running" ? { ...current, value } : current));
        },
      });
      if (isCurrent()) setState({ status: "success", result });
    } catch (error: unknown) {
      if (isCurrent()) setState({ status: "failure", error });
    } finally {
      clearTimeout(timer);
      if (isCurrent()) active.current = null;
    }
  }

  return {
    state,
    run,
    cancel: () => {
      if (!active.current) return;
      setState({ status: "canceled" });
      stop();
    },
    reset: () => {
      setState({ status: "idle" });
      stop();
    },
  };
}
