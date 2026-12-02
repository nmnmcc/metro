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
 * Return `true` when `active` stays true for `delay` ms within the wait named by `episode`. Progress uses this to
 * appear only when a wait lasts more than about 500 ms.
 */
export function useDelayedFlag(active: boolean, episode: string | number, delay = 500): boolean {
  const [shownFor, setShownFor] = useState<string | number | null>(null);
  if (!active && shownFor !== null) setShownFor(null);
  useEffect(() => {
    if (!active) return;
    const timer = setTimeout(() => setShownFor(episode), delay);
    return () => clearTimeout(timer);
  }, [active, episode, delay]);
  return active && shownFor === episode;
}
