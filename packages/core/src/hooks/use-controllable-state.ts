import { useState } from "react";
import { useEvent } from "./use-event.js";

export interface ControllableStateOptions<T> {
  value?: T | undefined;
  defaultValue: T;
  onChange?: ((value: T) => void) | undefined;
}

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
  const [inner, setInner] = useState(defaultValue);
  const controlled = value !== undefined;
  const current = controlled ? value : inner;
  const set = useEvent((next: StateUpdate<T>) => {
    const resolved = resolve(next, current);
    if (Object.is(resolved, current)) return;
    if (!controlled) setInner(resolved);
    onChange?.(resolved);
  });
  return [current, set];
}
