import { useEvent } from "@nmnmcc/metro-core";
import { useEffect, useLayoutEffect, useState } from "react";
import type { RefObject } from "react";

/** Calls `onReset` after the element's form is reset, once the browser has restored the default values. */
export function useFormReset(
  ref: RefObject<HTMLInputElement | HTMLTextAreaElement | null>,
  onReset: (element: HTMLInputElement | HTMLTextAreaElement) => void,
): void {
  const handler = useEvent(onReset);
  useEffect(() => {
    const root = ref.current?.getRootNode();
    if (!root) return;
    let frame = 0;
    const reset = (event: Event): void => {
      const field = ref.current;
      if (!field || field.form !== event.target) return;
      cancelAnimationFrame(frame);
      // The reset event fires before the browser restores the fields, and may be canceled.
      frame = requestAnimationFrame(() => {
        if (!event.defaultPrevented && ref.current === field) handler(field);
      });
    };
    root.addEventListener("reset", reset, true);
    return () => {
      cancelAnimationFrame(frame);
      root.removeEventListener("reset", reset, true);
    };
  }, [handler, ref]);
}

/**
 * Shows the browser's constraint validation message (`required`, `pattern`, `type`, `maxLength`…) as Metro inline
 * error text instead of the browser bubble (METRO.md §6.2). The message appears when the form is submitted or
 * `reportValidity()` runs, and goes away as soon as the value is valid again.
 */
export function useConstraintError(
  ref: RefObject<HTMLInputElement | HTMLTextAreaElement | null>,
  multiline = false,
): string {
  const [message, setMessage] = useState("");
  const refresh = useEvent(() => {
    const element = ref.current;
    setMessage((current) => (current && element?.willValidate ? element.validationMessage : ""));
  });
  useFormReset(ref, () => setMessage(""));
  // Controlled values or custom constraints can change between input events.
  useLayoutEffect(() => {
    if (message) refresh();
  });
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element || (element.localName === "textarea") !== multiline) return;
    const invalid = (event: Event): void => {
      event.preventDefault();
      setMessage(element.validationMessage);
      // The collection follows form order and includes associated controls outside the form.
      const form = element.form;
      const first =
        form &&
        Array.from(form.elements).find(
          (control) => "willValidate" in control && control.willValidate && control.matches(":invalid"),
        );
      if (!form || first === element) element.focus();
    };
    element.addEventListener("invalid", invalid);
    element.addEventListener("input", refresh);
    return () => {
      element.removeEventListener("invalid", invalid);
      element.removeEventListener("input", refresh);
    };
  }, [multiline, ref, refresh]);
  return message;
}
