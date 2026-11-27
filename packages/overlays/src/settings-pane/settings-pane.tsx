import { IconButton } from "@nmnmcc/metro-controls";
import { MetroPortal, classes, mergeRefs, useControllableState, useMetroPlatform } from "@nmnmcc/metro-core";
import type { MetroStyle } from "@nmnmcc/metro-core";
import { useId, useMemo, useRef, useState } from "react";
import type { ComponentPropsWithRef, MouseEvent, ReactElement, ReactNode } from "react";
import { domId, screenRect } from "../shared/dom.js";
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
  /** Header text and Back glyph color; defaults to the text color for the accent. */
  headerForeground?: string | undefined;
  /** Runs when Back is pressed, for example to return to the list of settings. Without it, Back closes the pane. */
  onBack?: (() => void) | undefined;
  /** Accessible name of the Back button. Defaults to "Back". */
  backLabel?: string | undefined;
  open?: boolean | undefined;
  defaultOpen?: boolean | undefined;
  onOpenChange?: ((open: boolean) => void) | undefined;
  /** Renders a button that opens the pane. */
  trigger?: ((props: SettingsPaneTriggerProps) => ReactNode) | undefined;
}

/**
 * Metro settings pane: a full-height panel that slides in from the end edge (right in left-to-right layouts) for app
 * settings, account, help and about. Its header carries Back, the title and the app logo on the app's brand color.
 * The content scrolls; changes apply at once, so there is no Save button. Tapping outside, Esc or Back closes it, and
 * focus returns to where it was.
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
  const dialog = useSlidingDialog(element, {
    open,
    onDismiss: () => setOpen(false),
    beforeOpen(pane) {
      const active = pane.ownerDocument.activeElement;
      if (!focusReturn.current && active instanceof HTMLElement) focusReturn.current = active;
      const screen = screenRect(pane.parentElement);
      pane.style.setProperty("--metro-screen-left", `${screen.left}px`);
      pane.style.setProperty("--metro-screen-top", `${screen.top}px`);
      pane.style.setProperty("--metro-screen-width", `${screen.width}px`);
      pane.style.setProperty("--metro-screen-height", `${screen.height}px`);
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
      {trigger?.({
        "aria-haspopup": "dialog",
        "aria-expanded": open,
        onClick(event) {
          if (event && !open) focusReturn.current = event.currentTarget;
          setOpen(true);
        },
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
          <div className="metro-settings-pane-content">{children}</div>
        </dialog>
      </MetroPortal>
    </>
  );
}
