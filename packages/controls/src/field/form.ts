import { useEvent } from "@nmnmcc/metro-core";
import { useEffect, useLayoutEffect, useState } from "react";
import type { RefObject } from "react";

type FormControl = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | HTMLFieldSetElement;

/** Calls `onReset` after the element's form is reset, once the browser has restored the default values. */
export function useFormReset<T extends FormControl>(ref: RefObject<T | null>, onReset: (element: T) => void): void {
  const handler = useEvent(onReset);
  useEffect(() => {
    const root = ref.current?.getRootNode();
    if (!root) return;
    let pending: ReturnType<typeof setTimeout> | undefined;
    const attempts = new Map<Event, T>();
    const reset = (event: Event): void => {
      const field = ref.current;
      if (!field || field.form !== event.target) return;
      attempts.set(event, field);
      if (pending !== undefined) return;
      // The browser finishes the reset and any listeners that cancel it before the next task.
      pending = setTimeout(() => {
        pending = undefined;
        const current = ref.current;
        const accepted = Array.from(attempts).some(
          ([attempt, owner]) => current === owner && attempt.target === owner.form && !attempt.defaultPrevented,
        );
        attempts.clear();
        if (current && accepted) handler(current);
      });
    };
    root.addEventListener("reset", reset, true);
    return () => {
      clearTimeout(pending);
      root.removeEventListener("reset", reset, true);
    };
  }, [handler, ref]);
}

/** Check form order, including controls associated from outside the form. */
export function isFirstInvalidControl(element: FormControl): boolean {
  const form = element.form;
  return (
    !form ||
    Array.from(form.elements).find(
      (control) => "willValidate" in control && control.willValidate && control.matches(":invalid"),
    ) === element
  );
}

/**
 * Show the browser’s validation message for rules such as `required`, `pattern`, `type`, and `maxLength` as text
 * next to the field. This replaces the browser bubble. The message shows on form submit or `reportValidity()` and
 * clears when the value is valid.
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
    let pending: ReturnType<typeof setTimeout> | undefined;
    const invalid = (event: Event): void => {
      event.preventDefault();
      setMessage(element.validationMessage);
      if (isFirstInvalidControl(element)) element.focus();
    };
    const input = (): void => {
      // React's change handler must see the native value before a validation render writes the controlled value.
      clearTimeout(pending);
      pending = setTimeout(refresh, 0);
    };
    element.addEventListener("invalid", invalid);
    element.addEventListener("input", input);
    return () => {
      clearTimeout(pending);
      element.removeEventListener("invalid", invalid);
      element.removeEventListener("input", input);
    };
  }, [multiline, ref, refresh]);
  return message;
}
