import { classes, useControllableState } from "@nmnmcc/metro-core";
import { groupMotion, startMotion, useOpenMotion, useTilt } from "@nmnmcc/metro-motion";
import { Children, useRef, useState } from "react";
import type { ComponentPropsWithRef, ReactElement, ReactNode } from "react";

export interface ExpanderProps extends Omit<ComponentPropsWithRef<"details">, "open" | "children"> {
  /** Title row, e.g. a conversation's subject. */
  header: ReactNode;
  /** Line under the header, beside the tree line, e.g. "3 messages". */
  description?: ReactNode;
  /** Shown instead of the header and description when the expander cannot expand. */
  nonExpandableHeader?: ReactNode;
  /** Whether the items can be shown. Defaults to whether there are any. */
  expandable?: boolean | undefined;
  expanded?: boolean | undefined;
  defaultExpanded?: boolean | undefined;
  onExpandedChange?: ((expanded: boolean) => void) | undefined;
  /** The items revealed below the header. */
  children?: ReactNode;
}

/**
 * Metro Expander: a header that reveals a list of items, indented beside a vertical tree line, like a
 * conversation thread. Built on the native disclosure (`<details>`), so the header is a keyboard-operable
 * button that exposes its expanded state, and find-in-page opens it. Items unfold in 150 ms (quadratic
 * ease-out) and fold away rising 35 px as they fade; the header tilts when pressed.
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
  const content = useRef<HTMLDivElement>(null);
  const items = useRef<HTMLDivElement>(null);
  useOpenMotion(content, open, (element, opening) => {
    const body = items.current;
    if (!body) return;
    const full = `${body.offsetHeight}px`;
    const sizing = startMotion(
      element,
      [{ blockSize: opening ? "0px" : full }, { blockSize: opening ? full : "0px" }],
      {
        duration: 150,
        easing: opening ? "cubic-bezier(0.25, 0.46, 0.45, 0.94)" : "cubic-bezier(0.455, 0.03, 0.515, 0.955)",
        fill: opening ? "none" : "forwards",
      },
    );
    const visible = { opacity: 1, translate: "0 0" };
    const hidden = { opacity: 0, translate: "0 calc(-35 * var(--metro-wp))" };
    const slide = opening
      ? startMotion(body, [visible, visible], { duration: 150 })
      : startMotion(body, [visible, hidden], { duration: 150, easing: "ease-in-out", fill: "forwards" });
    const playback = groupMotion([sizing, slide]);
    if (!opening)
      void (async () => {
        if (await playback.finished) setRetained(false);
      })();
    return playback;
  });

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
      open={open || retained}
      onToggle={(event) => {
        onToggle?.(event);
        // Find-in-page and other browser features can open the disclosure; keep state in step.
        const next = event.currentTarget.open;
        if (next !== (open || retained)) setExpanded(next);
      }}
    >
      <summary
        ref={tilt}
        className="metro-expander-summary"
        aria-expanded={open}
        onClick={(event) => {
          event.preventDefault();
          setExpanded(!open);
        }}
        onKeyDown={(event) => {
          // Enter and Space toggle on key down for immediate feedback; the native activation is suppressed.
          if (event.key !== "Enter" && event.key !== " ") return;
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
      <div ref={content} className="metro-expander-content" inert={!open && retained}>
        <div ref={items} className="metro-expander-items">
          {children}
        </div>
      </div>
    </details>
  );
}
