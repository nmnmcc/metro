import { useRef, useState } from "react";

import { useEvent } from "./use-event.js";

/** Options for `useControllableState`. Map a component's `value`, `defaultValue`, and change callback to them. */
export interface ControllableStateOptions<T> {
  /** The controlled value. Leave it `undefined` to let the hook own the state. */
  value?: T | undefined;
  /** The first value when uncontrolled. */
  defaultValue: T;
  /** Receives each requested change, whether controlled or not. */
  onChange?: ((value: T) => void) | undefined;
}

/** A new value, or a function that computes it from the previous value. */
export type StateUpdate<T> = T | ((previous: T) => T);

function resolve<T>(update: StateUpdate<T>, previous: T): T {
  // A function update is an updater, as with React's setState (values of T are never functions here).
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- discriminated by typeof, as in React's setState
  return typeof update === "function" ? (update as (previous: T) => T)(previous) : update;
}

/**
 * State that is controlled when `value` is defined and uncontrolled otherwise. `onChange` fires for every
 * change requested through the setter, in both modes. The setter is stable.
 */
export function useControllableState<T>({
  value,
  defaultValue,
  onChange,
}: ControllableStateOptions<T>): [T, (next: StateUpdate<T>) => void] {
  const [inner, setInner] = useState(() => defaultValue);
  const pending = useRef(defaultValue);
  const controlled = value !== undefined;
  const current = controlled ? value : inner;
  const set = useEvent((next: StateUpdate<T>) => {
    const previous = controlled ? current : pending.current;
    const resolved = resolve(next, previous);
    if (Object.is(resolved, previous)) return;
    if (!controlled) {
      pending.current = resolved;
      setInner(() => resolved);
    }
    onChange?.(resolved);
  });
  return [current, set];
}
