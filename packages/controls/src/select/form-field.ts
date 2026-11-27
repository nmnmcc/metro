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
    event.preventDefault();
    onInvalid();
  });
  useEffect(() => {
    const element = control.current;
    const form = element?.form;
    if (!element) return;
    const handleReset = (): void => {
      // The form restores native defaults after the reset event; apply ours on the next task.
      setTimeout(reset);
    };
    form?.addEventListener("reset", handleReset);
    element.addEventListener("invalid", invalid);
    return () => {
      form?.removeEventListener("reset", handleReset);
      element.removeEventListener("invalid", invalid);
    };
  }, [control, reset, invalid]);
}
