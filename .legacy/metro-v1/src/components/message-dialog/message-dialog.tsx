import * as dialog from "@zag-js/dialog";
import type { PropTypes } from "@zag-js/react";
import { normalizeProps, useMachine } from "@zag-js/react";
import type { ReactElement, ReactNode } from "react";
import { useId, useRef } from "react";
import { useMetroDirection } from "../../internal/environment.js";
import { MetroPortal, MetroPortalScope } from "../../internal/portal.js";
import type { Trigger } from "../../internal/trigger.js";
import { Button } from "../button/button.js";
import { Text } from "../text/text.js";

export interface MessageDialogProps
  extends Omit<dialog.Props, "id" | "dir" | "modal" | "trapFocus" | "preventScroll" | "aria-label"> {
  title: ReactNode;
  description?: ReactNode;
  closeLabel: string;
  trigger?: Trigger<ReturnType<dialog.Api<PropTypes>["getTriggerProps"]>>;
  children?: ReactNode | ((close: () => void) => ReactNode);
}

export function MessageDialog({
  title,
  description,
  closeLabel,
  trigger,
  children,
  ...props
}: MessageDialogProps): ReactElement {
  const id = useId();
  const dir = useMetroDirection();
  const closeButton = useRef<HTMLButtonElement>(null);
  const service = useMachine(dialog.machine, {
    ...props,
    id,
    dir,
    modal: true,
    trapFocus: true,
    preventScroll: true,
    closeOnInteractOutside: props.closeOnInteractOutside ?? false,
    closeOnEscape: props.closeOnEscape ?? true,
    restoreFocus: props.restoreFocus ?? true,
    role: props.role ?? "dialog",
    initialFocusEl: props.initialFocusEl ?? (() => closeButton.current),
  });
  const api = dialog.connect(service, normalizeProps);

  return (
    <>
      {trigger?.(api.getTriggerProps())}
      <MetroPortal>
        <div {...api.getBackdropProps()} className="metro-overlay metro-dialog-backdrop" />
        <div {...api.getPositionerProps()} className="metro-dialog-positioner">
          <div {...api.getContentProps()} inert={!api.open} className="metro-overlay metro-dialog">
            <MetroPortalScope>
              <Text {...api.getTitleProps()} as="h2" roleStyle="section-title">
                {title}
              </Text>
              {description && (
                <Text {...api.getDescriptionProps()} as="p">
                  {description}
                </Text>
              )}
              <div className="metro-dialog-actions">
                {typeof children === "function" ? children(() => api.setOpen(false)) : children}
                <Button {...api.getCloseTriggerProps()} ref={closeButton}>
                  {closeLabel}
                </Button>
              </div>
            </MetroPortalScope>
          </div>
        </div>
      </MetroPortal>
    </>
  );
}
