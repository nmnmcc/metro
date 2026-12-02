import { IconButton } from "@nmnmcc/metro-controls";
import {
  MetroPortal,
  MetroPortalScope,
  classes,
  mergeRefs,
  useControllableState,
  useEvent,
  useMetroPlatform,
} from "@nmnmcc/metro-core";
import type { MetroStyle } from "@nmnmcc/metro-core";
import { useId, useMemo, useRef, useState } from "react";
import type { ComponentPropsWithRef, MouseEvent, ReactElement, ReactNode } from "react";

import { domId } from "../shared/dom.js";
import { renderTrigger } from "../shared/trigger.js";
import type { OverlayTrigger } from "../shared/trigger.js";
import { useDialogScreen } from "../shared/use-dialog-screen.js";
import { useSlidingDialog } from "../shared/use-sliding-dialog.js";

/** Props the optional trigger receives. Spread them on a `<button>`. */
export interface SettingsPaneTriggerProps {
  readonly "aria-haspopup": "dialog";
  readonly "aria-expanded": boolean;
  readonly onClick: (event?: MouseEvent<HTMLElement>) => void;
}

export interface SettingsPaneProps extends Omit<
  ComponentPropsWithRef<"dialog">,
  "title" | "open" | "children" | "onCancel"
> {
  /** The settings command that opened the pane ("Options", "Account", "About"). */
  title: ReactNode;
  children: ReactNode;
  /** `narrow` (346 px, the default) or `wide` (646 px). Phones use the full width. */
  width?: "narrow" | "wide" | undefined;
  /** The app's small logo (30 × 30), shown at the end of the header. Decorative. */
  icon?: ReactNode;
  /** Header fill; defaults to the accent. Use the app's brand color, the same as its launch tile. */
  headerBackground?: string | undefined;
  /** Header text and Back icon color; defaults to the text color for the accent. */
  headerForeground?: string | undefined;
  /** Runs when Back is pressed, for example to return to the list of settings. Without it, Back closes the pane. */
  onBack?: (() => void) | undefined;
  /** Name that assistive technology reads for the Back button. The default is "Back". */
  backLabel?: string | undefined;
  open?: boolean | undefined;
  defaultOpen?: boolean | undefined;
  onOpenChange?: ((open: boolean) => void) | undefined;
  /** A button that opens the pane: an element that receives the trigger props, or a function that renders one. */
  trigger?: OverlayTrigger<SettingsPaneTriggerProps> | undefined;
}

/**
 * Show app settings, account, help, or about in a full-height panel. It slides in from the end edge, on the right
 * for left-to-right writing. The header shows Back, the title, and the logo on the app’s brand color. The content
 * scrolls and changes take effect at once, without a Save button. Tap outside, press Esc, or use Back to close it
 * and return focus.
 */
export function SettingsPane({
  title,
  children,
  width = "narrow",
  icon,
  headerBackground,
  headerForeground,
  onBack,
  backLabel = "Back",
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  trigger,
  ref,
  className,
  style,
  onClick,
  onClose,
  onKeyDown,
  onPointerDown,
  ...props
}: SettingsPaneProps): ReactElement {
  const reactId = useId();
  const platform = useMetroPlatform();
  const titleId = domId(reactId, "title");
  const [open, setOpen] = useControllableState({ value: openProp, defaultValue: defaultOpen, onChange: onOpenChange });
  const [element, setElement] = useState<HTMLDialogElement | null>(null);
  const focusReturn = useRef<HTMLElement | null>(null);
  const mergedRef = useMemo(() => mergeRefs<HTMLDialogElement>(ref, setElement), [ref]);
  const openFromTrigger = useEvent((event?: MouseEvent<HTMLElement>) => {
    if (event && !open) focusReturn.current = event.currentTarget;
    setOpen(true);
  });
  useDialogScreen(element, platform === "phone", open);
  const dialog = useSlidingDialog(element, {
    open,
    onDismiss: () => setOpen(false),
    beforeOpen(pane) {
      const active = pane.ownerDocument.activeElement;
      if (!focusReturn.current && active instanceof HTMLElement) focusReturn.current = active;
    },
    onExited() {
      const destination = focusReturn.current;
      focusReturn.current = null;
      if (destination?.isConnected) destination.focus({ preventScroll: true });
    },
  });

  const colors: MetroStyle = {
    ...(headerBackground ? { "--metro-settings-header": headerBackground } : {}),
    ...(headerForeground ? { "--metro-settings-header-text": headerForeground } : {}),
    ...style,
  };

  return (
    <>
      {renderTrigger(trigger, {
        "aria-haspopup": "dialog",
        "aria-expanded": open,
        onClick: openFromTrigger,
      })}
      <MetroPortal>
        <dialog
          aria-labelledby={titleId}
          {...props}
          {...dialog}
          ref={mergedRef}
          data-width={width}
          data-platform={platform}
          className={classes("metro-settings-pane", className)}
          style={colors}
          onClick={(event) => {
            onClick?.(event);
            dialog.onClick?.(event);
          }}
          onClose={(event) => {
            if (event.target !== event.currentTarget) return;
            onClose?.(event);
            dialog.onClose?.(event);
          }}
          onKeyDown={(event) => {
            onKeyDown?.(event);
            dialog.onKeyDown?.(event);
          }}
          onPointerDown={(event) => {
            onPointerDown?.(event);
            dialog.onPointerDown?.(event);
          }}
        >
          <header className="metro-settings-pane-header">
            <IconButton
              icon="back"
              label={backLabel}
              className="metro-settings-pane-back"
              onClick={() => (onBack ? onBack() : setOpen(false))}
            />
            <h2 id={titleId} className="metro-settings-pane-title">
              {title}
            </h2>
            {icon && (
              <span aria-hidden="true" className="metro-settings-pane-icon">
                {icon}
              </span>
            )}
          </header>
          <div className="metro-settings-pane-content">
            <MetroPortalScope>{children}</MetroPortalScope>
          </div>
        </dialog>
      </MetroPortal>
    </>
  );
}
