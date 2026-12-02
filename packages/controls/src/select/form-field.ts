import { useEvent } from "@nmnmcc/metro-core";
import type { RefObject } from "react";
import { useEffect } from "react";

import { isFirstInvalidControl, useFormReset } from "../field/form.js";

/**
 * Form participation for custom pickers that carry their value in a hidden native control: resets with the
 * form (including React's automatic reset after a `<form action>` completes) and reports constraint validation
 * failures so the visible control can show them and take focus.
 */
export function useFormParticipation(
  control: RefObject<HTMLInputElement | HTMLSelectElement | HTMLFieldSetElement | null>,
  { onReset, onInvalid }: { onReset: () => void; onInvalid?: (focus: boolean) => void },
): void {
  useFormReset(control, onReset);
  const invalid = useEvent((event: Event) => {
    const element = control.current;
    if (!element || event.target !== element || !onInvalid) return;
    event.preventDefault();
    onInvalid(isFirstInvalidControl(element));
  });
  useEffect(() => {
    const element = control.current;
    if (!element) return;
    const root = element.getRootNode();
    root.addEventListener("invalid", invalid, true);
    return () => root.removeEventListener("invalid", invalid, true);
  }, [control, invalid]);
}
