import type { ReactElement, ReactNode } from "react";
import { classes } from "../../internal/classes.js";
import { Button } from "../button/button.js";
import { Icon } from "../icon/icon.js";

export interface NoticeProps {
  open?: boolean;
  children: ReactNode;
  kind?: "error" | "warning" | "info" | "success";
  action?: ReactNode;
  close?: { label: string; onClose: () => void };
  className?: string;
}

export function Notice({ kind = "info", children, action, close, className, open = true }: NoticeProps): ReactElement {
  return (
    <div data-kind={kind} hidden={!open} inert={!open} className={classes("metro-notice", className)}>
      <div className="metro-notice-message" role={kind === "error" ? "alert" : "status"}>
        <Icon name={kind === "error" || kind === "warning" ? "warning" : kind === "success" ? "check" : "info"} />
        <div>{children}</div>
      </div>
      {(action || close) && (
        <div className="metro-notice-actions">
          {action}
          {close && (
            <Button variant="quiet" onClick={close.onClose}>
              {close.label}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
