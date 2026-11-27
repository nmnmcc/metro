import { Icon, classes } from "@nmnmcc/metro-core";
import type { IconName } from "@nmnmcc/metro-core";
import { curves, durations, startMotion, useOpenMotion } from "@nmnmcc/metro-motion";
import { useRef } from "react";
import type { ReactElement, ReactNode } from "react";
import { Button } from "../button/button.js";

export interface NoticeProps {
  /** Shows the bar. Closed bars stay mounted but hidden and inert. Defaults to `true`. */
  open?: boolean;
  children: ReactNode;
  /** `error` is announced at once (`role="alert"`); the others politely (`role="status"`). */
  kind?: "error" | "warning" | "info" | "success";
  /** The action that fixes or follows up on the issue, e.g. a "Retry sync" button. */
  action?: ReactNode;
  /** A close control with a text label (METRO.md §6.2). */
  close?: { label: string; onClose: () => void };
  className?: string;
}

const glyphs: Readonly<Record<NonNullable<NoticeProps["kind"]>, IconName>> = {
  error: "alert",
  warning: "warning",
  info: "info",
  success: "check",
};

/**
 * Page-level message bar (METRO.md §6.2): an inline error, warning, information or success bar at the top of the
 * page for problems that still let work continue, with the relevant action and a close control that has a text
 * label. It slides through the top edge when toggled.
 */
export function Notice({ kind = "info", children, action, close, className, open = true }: NoticeProps): ReactElement {
  const root = useRef<HTMLDivElement>(null);
  useOpenMotion(root, open, (element, showing) => {
    const shown = { translate: "0 0", opacity: 1 };
    const hidden = { translate: "0 -100%", opacity: 0 };
    return startMotion(element, showing ? [hidden, shown] : [shown, hidden], {
      duration: showing ? durations.standard : durations.quick,
      easing: showing ? curves.decelerate : curves.accelerate,
    });
  });
  return (
    <div data-kind={kind} ref={root} hidden={!open} inert={!open} className={classes("metro-notice", className)}>
      <div className="metro-notice-message" role={kind === "error" ? "alert" : "status"}>
        <Icon name={glyphs[kind]} />
        <div className="metro-notice-text">{children}</div>
      </div>
      {(action !== undefined || close !== undefined) && (
        <div className="metro-notice-actions">
          {action}
          {close && (
            <Button className="metro-notice-close" onClick={close.onClose}>
              {close.label}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
