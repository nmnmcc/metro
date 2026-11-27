import { useEffect, useRef, useState } from "react";

export type TaskState<Result> =
  | { status: "idle" }
  | { status: "running"; visible: boolean; value: number | null }
  | { status: "success"; result: Result }
  | { status: "failure"; error: unknown }
  | { status: "canceled" };

export interface TaskContext {
  signal: AbortSignal;
  report: (value: number | null) => void;
}

export interface TaskController<Result> {
  state: TaskState<Result>;
  run: (operation: (context: TaskContext) => Promise<Result>) => Promise<void>;
  cancel: () => void;
  reset: () => void;
}

export function useTask<Result>(delayMs = 500): TaskController<Result> {
  const [state, setState] = useState<TaskState<Result>>({ status: "idle" });
  const active = useRef<{ controller: AbortController; timer: ReturnType<typeof setTimeout> } | null>(null);

  function stop(): void {
    const attempt = active.current;
    active.current = null;
    if (attempt) {
      clearTimeout(attempt.timer);
      attempt.controller.abort();
    }
  }

  // biome-ignore lint/correctness/useExhaustiveDependencies: `stop` only touches refs; this aborts the active task on unmount.
  useEffect(() => stop, []);

  async function run(operation: (context: TaskContext) => Promise<Result>): Promise<void> {
    stop();
    const controller = new AbortController();
    const isCurrent = (): boolean => active.current?.controller === controller;
    setState({ status: "running", visible: delayMs <= 0, value: null });
    const timer = setTimeout(() => {
      if (isCurrent()) setState((current) => (current.status === "running" ? { ...current, visible: true } : current));
    }, delayMs);
    active.current = { controller, timer };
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
      stop();
      setState({ status: "canceled" });
    },
    reset: () => {
      stop();
      setState({ status: "idle" });
    },
  };
}
