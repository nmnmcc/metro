import { useEvent } from "@nmnmcc/metro-core";
import type { RefObject } from "react";
import { useEffect } from "react";

/**
 * Form participation for custom pickers that carry their value in a hidden native control: resets with the
 * form (including React's automatic reset after a `<form action>` completes) and reports constraint validation
 * failures so the visible control can show them and take focus.
 */
export function useFormParticipation(
  control: RefObject<HTMLInputElement | HTMLSelectElement | null>,
  { onReset, onInvalid }: { onReset: () => void; onInvalid: () => void },
): void {
  const reset = useEvent(onReset);
  const invalid = useEvent((event: Event) => {
    if (event.target !== control.current) return;
    event.preventDefault();
    onInvalid();
  });
  useEffect(() => {
    const element = control.current;
    if (!element) return;
    const root = element.getRootNode();
    let pending: ReturnType<typeof setTimeout> | undefined;
    const resets: Event[] = [];
    const handleReset = (event: Event): void => {
      if (event.target !== control.current?.form) return;
      resets.push(event);
      if (pending !== undefined) return;
      // The native reset and any listeners that cancel it finish before this task runs.
      pending = setTimeout(() => {
        pending = undefined;
        const owner = control.current?.form;
        const accepted = resets.some((attempt) => attempt.target === owner && !attempt.defaultPrevented);
        resets.length = 0;
        if (accepted) reset();
      });
    };
    root.addEventListener("reset", handleReset, true);
    root.addEventListener("invalid", invalid, true);
    return () => {
      clearTimeout(pending);
      root.removeEventListener("reset", handleReset, true);
      root.removeEventListener("invalid", invalid, true);
    };
  }, [control, reset, invalid]);
}
