import { Icon, classes } from "@nmnmcc/metro-core";
import type { IconName } from "@nmnmcc/metro-core";
import { useEnterTransition } from "@nmnmcc/metro-motion";
import type { ReactElement, ReactNode } from "react";
import { Button } from "../button/button.js";

export interface NoticeProps {
  /** Shows the bar. Closed bars stay mounted but hidden and inert. `true` by default. */
  open?: boolean;
  children: ReactNode;
  /** `error` is announced at once (`role="alert"`); the others politely (`role="status"`). */
  kind?: "error" | "warning" | "info" | "success";
  /** The action that fixes or follows up on the issue, for example, a "Retry sync" button. */
  action?: ReactNode;
  /** A close control with a text label. */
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
 * A bar at the top of the page for an error, warning, status, or success that lets work go on. Show the action
 * users can take and a close control with a text label. The bar slides in and out at the top.
 */
export function Notice({ kind = "info", children, action, close, className, open = true }: NoticeProps): ReactElement {
  const animateEnter = useEnterTransition(open);
  return (
    <div
      data-kind={kind}
      data-animate-enter={animateEnter ? "" : undefined}
      hidden={!open}
      inert={!open}
      className={classes("metro-notice", className)}
    >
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
