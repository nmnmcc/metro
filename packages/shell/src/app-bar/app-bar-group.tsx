import { useControllableState, useEvent } from "@nmnmcc/metro-core";
import { use, useLayoutEffect, useMemo, useRef } from "react";
import type { ReactElement, ReactNode } from "react";

import { AppBarGroupContext } from "./command-context.js";
import type { AppBarGroupContextValue, AppBarGroupState } from "./command-context.js";

export type { AppBarGroupState } from "./command-context.js";

/** Props of `AppBarGroup`. */
export interface AppBarGroupProps {
  /** Whether the bars are open. */
  open?: boolean;
  /** Initial open state when `open` is not controlled. The default is `false`. */
  defaultOpen?: boolean;
  /** Called with the next open state when any bar in the group opens or closes. */
  onOpenChange?: (open: boolean) => void;
  /** The page, with its top navigation bar and bottom app bar anywhere inside. */
  children?: ReactNode;
}

/**
 * Opens and closes the app bars inside it together, as Metro shows the top navigation bar with the bottom app bar. A
 * trigger, right-click, Win+Z or edge swipe on any bar in the group opens them all. A bar with its own `open` prop
 * keeps its own state. Renders no element.
 */
export function AppBarGroup({ open, defaultOpen = false, onOpenChange, children }: AppBarGroupProps): ReactElement {
  const [isOpen, setOpen] = useControllableState({ value: open, defaultValue: defaultOpen, onChange: onOpenChange });
  const opener = useRef<HTMLElement | null | undefined>(undefined);
  useLayoutEffect(() => {
    if (!isOpen) opener.current = undefined;
  }, [isOpen]);
  // Every bar in the group hears the same shortcut, swipe or outside press; report each change once per event.
  const pending = useRef<boolean | null>(null);
  const setGroupOpen = useEvent((next: boolean) => {
    if (next === pending.current) return;
    pending.current = next;
    setTimeout(() => {
      pending.current = null;
    });
    setOpen(next);
  });
  const value = useMemo<AppBarGroupContextValue>(
    () => ({
      open: isOpen,
      setOpen: setGroupOpen,
      getOpener: () => opener.current,
      rememberOpener(target) {
        opener.current = target;
      },
    }),
    [isOpen, setGroupOpen],
  );
  return <AppBarGroupContext value={value}>{children}</AppBarGroupContext>;
}

/**
 * The shared state of the enclosing `AppBarGroup`, for app commands and gestures that open or close the bars
 * together. `null` outside a group.
 */
export function useAppBarGroup(): AppBarGroupState | null {
  return use(AppBarGroupContext);
}
