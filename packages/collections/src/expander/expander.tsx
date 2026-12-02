import { classes, useControllableState, useEvent } from "@nmnmcc/metro-core";
import { useTilt } from "@nmnmcc/metro-motion";
import { bindPanel } from "@ui-sdk/core";
import { Children, useCallback, useLayoutEffect, useRef, useState } from "react";
import type { ComponentPropsWithRef, ReactElement, ReactNode } from "react";

export interface ExpanderProps extends Omit<ComponentPropsWithRef<"details">, "open" | "children"> {
  /** Title row (non-interactive content), for example, a conversation's subject. */
  header: ReactNode;
  /** Line under the header, beside the tree line, for example, "3 messages". */
  description?: ReactNode;
  /** Shown instead of the header and description when the expander cannot expand. */
  nonExpandableHeader?: ReactNode;
  /** Whether the items can be shown. The default is whether there are any. */
  expandable?: boolean | undefined;
  expanded?: boolean | undefined;
  defaultExpanded?: boolean | undefined;
  onExpandedChange?: ((expanded: boolean) => void) | undefined;
  /** The items revealed below the header. */
  children?: ReactNode;
}

/**
 * Metro Expander: a header that reveals a list of items, indented beside a vertical tree line, like a conversation
 * thread. Built on the native disclosure (`<details>`), so the header is a keyboard-usable button that exposes
 * its expanded state, and find-in-page opens it. Items unfold in 150 ms (quadratic ease-out) and fold away
 * rising 35 px as they fade; the header tilts when pressed.
 */
export function Expander({
  header,
  description,
  nonExpandableHeader,
  expandable,
  expanded: expandedProp,
  defaultExpanded = false,
  onExpandedChange,
  className,
  onToggle,
  children,
  ...props
}: ExpanderProps): ReactElement {
  const hasItems = Children.toArray(children).length > 0;
  const canExpand = expandable ?? hasItems;
  const [expanded, setExpanded] = useControllableState({
    value: expandedProp,
    defaultValue: defaultExpanded,
    onChange: onExpandedChange,
  });
  const tilt = useTilt<HTMLElement>({ disabled: !canExpand });
  const open = canExpand && expanded;
  const [retained, setRetained] = useState(open);
  if (open && !retained) setRetained(true);
  if (!canExpand && retained) setRetained(false);
  const present = open || retained;
  const state = useRef<{ open: boolean; opening: "mount" | "animate"; exiting: boolean }>({
    open,
    opening: "mount",
    exiting: false,
  });
  const notify = useRef<(() => void) | undefined>(undefined);
  const reveal = useEvent(() => setExpanded(true));
  const content = useCallback(
    (element: HTMLDivElement | null) => {
      if (!element) return;
      const unbind = bindPanel(element, {
        size: (panel, height) => {
          panel.style.setProperty("--metro-expander-size", height);
          panel.toggleAttribute("data-sizing", height !== "auto");
        },
        isOpen: () => state.current.open,
        isExiting: () => state.current.exiting,
        isFindable: () => false,
        opening: () => state.current.opening,
        reveal,
        trigger: () => element.parentElement?.querySelector("summary") ?? undefined,
        subscribe(listener) {
          notify.current = listener;
          return () => {
            notify.current = undefined;
          };
        },
        settled() {},
        exited() {
          state.current.exiting = false;
          setRetained(false);
        },
      });
      return () => {
        unbind();
        // Closed details hide their content natively and need it searchable for find-in-page.
        element.inert = false;
        element.style.removeProperty("--metro-expander-size");
        delete element.dataset["sizing"];
      };
    },
    [reveal],
  );
  useLayoutEffect(() => {
    if (open === state.current.open) return;
    state.current = { open, opening: "animate", exiting: !open };
    notify.current?.();
  }, [open]);

  if (!canExpand)
    return (
      <div className={classes("metro-expander", "metro-expander--static", className)}>
        {nonExpandableHeader ?? (
          <>
            <div className="metro-expander-header">{header}</div>
            {description && <div className="metro-expander-description">{description}</div>}
          </>
        )}
      </div>
    );

  return (
    <details
      {...props}
      className={classes("metro-expander", className)}
      open={present}
      onToggle={(event) => {
        if (event.target !== event.currentTarget) return;
        onToggle?.(event);
        // Find-in-page and other browser features can open the disclosure; keep state in step.
        const details = event.currentTarget;
        const next = details.open;
        if (next === present) return;
        // An exclusive native group may have closed this disclosure to open a sibling.
        if (expandedProp !== undefined && (next || !details.name)) details.open = present;
        setExpanded(next);
      }}
    >
      <summary
        ref={tilt}
        className="metro-expander-summary"
        aria-expanded={open}
        onClick={(event) => {
          if (event.defaultPrevented) return;
          event.preventDefault();
          setExpanded(!open);
        }}
        onKeyDown={(event) => {
          // Enter and Space toggle on key down for immediate feedback; the native activation is blocked.
          if (event.defaultPrevented || (event.key !== "Enter" && event.key !== " ")) return;
          event.preventDefault();
          if (!event.repeat) setExpanded(!open);
        }}
        onKeyUp={(event) => {
          if (event.key === " ") event.preventDefault();
        }}
      >
        <span className="metro-expander-header">{header}</span>
        {description && <span className="metro-expander-description">{description}</span>}
      </summary>
      <div ref={present ? content : undefined} className="metro-expander-content">
        <div className="metro-expander-items">{children}</div>
      </div>
    </details>
  );
}
