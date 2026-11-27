import { useEffect, useState } from "react";
import type { RefObject } from "react";
import { useEvent } from "@nmnmcc/metro-core";

/** Calls `onReset` after the element's form is reset, once the browser has restored the default values. */
export function useFormReset(
  ref: RefObject<HTMLInputElement | HTMLTextAreaElement | null>,
  onReset: (element: HTMLInputElement | HTMLTextAreaElement) => void,
): void {
  const handler = useEvent(onReset);
  useEffect(() => {
    const form = ref.current?.form;
    if (!form) return;
    let frame = 0;
    const reset = (): void => {
      // The reset event fires before the fields change; read them on the next frame.
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (ref.current) handler(ref.current);
      });
    };
    form.addEventListener("reset", reset);
    return () => {
      cancelAnimationFrame(frame);
      form.removeEventListener("reset", reset);
    };
  });
}

/**
 * Shows the browser's constraint validation message (`required`, `pattern`, `type`, `maxLength`…) as Metro inline
 * error text instead of the browser bubble (METRO.md §6.2). The message appears when the form is submitted or
 * `reportValidity()` runs, and goes away as soon as the value is valid again.
 */
export function useConstraintError(ref: RefObject<HTMLInputElement | HTMLTextAreaElement | null>): string {
  const [message, setMessage] = useState("");
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const invalid = (event: Event): void => {
      event.preventDefault();
      setMessage(element.validationMessage);
      // Without the browser bubble, move focus to the first field that needs fixing.
      if (element.form?.querySelector(":invalid") === element) element.focus();
    };
    const input = (): void =>
      setMessage((current) => (current && !element.validity.valid ? element.validationMessage : ""));
    const reset = (): void => setMessage("");
    const form = element.form;
    element.addEventListener("invalid", invalid);
    element.addEventListener("input", input);
    form?.addEventListener("reset", reset);
    return () => {
      element.removeEventListener("invalid", invalid);
      element.removeEventListener("input", input);
      form?.removeEventListener("reset", reset);
    };
  }, [ref]);
  return message;
}
