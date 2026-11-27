import { useEffect, useState } from "react";

/**
 * Returns `value`, keeping the previous reference while its JSON form is unchanged, so inline objects and arrays
 * can be effect dependencies.
 */
export function useStableValue<T>(value: T): T {
  const key = JSON.stringify(value);
  const [stable, setStable] = useState({ key, value });
  if (stable.key !== key) {
    const next = { key, value };
    setStable(next);
    return next.value;
  }
  return stable.value;
}

/**
 * `true` once `active` has stayed true for `delay` ms within the episode named `episode`. Progress indicators use
 * it to appear only for waits longer than about 500 ms (METRO.md §6.3).
 */
export function useDelayedFlag(active: boolean, episode: string | number, delay = 500): boolean {
  const [shownFor, setShownFor] = useState<string | number | null>(null);
  useEffect(() => {
    if (!active) return;
    const timer = setTimeout(() => setShownFor(episode), delay);
    return () => clearTimeout(timer);
  }, [active, episode, delay]);
  return active && shownFor === episode;
}
