import { useCallback, useInsertionEffect, useRef } from "react";

/** A stable callback that always calls the latest `handler` (useEffectEvent polyfill for event handlers). */
export function useEvent<Args extends unknown[], Result>(
  handler: (...args: Args) => Result,
): (...args: Args) => Result {
  const ref = useRef(handler);
  useInsertionEffect(() => {
    ref.current = handler;
  });
  return useCallback((...args: Args) => ref.current(...args), []);
}
