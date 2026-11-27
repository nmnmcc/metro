import { Icon, classes, composeHandlers } from "@nmnmcc/metro-core";
import { cloneElement, isValidElement } from "react";
import type { ComponentPropsWithRef, KeyboardEvent, MouseEvent, ReactElement, ReactNode, RefObject } from "react";
import { PanRegion } from "../pan-region/pan-region.js";
import type { PanOrientation } from "../pan-region/pan-region.js";

export interface HubProps extends ComponentPropsWithRef<"div"> {
  /** Name that assistive technology reads for the hub's scroll region. */
  label: string;
  /**
   * With `responsive` (the default), sections pan sideways at 80em and wider. Below that they stack in one column,
   * including when the window is snapped.
   */
  orientation?: PanOrientation;
  /** Receives the scrolling element (for view-state restore). */
  scrollRef?: RefObject<HTMLDivElement | null>;
}

const headerSelector = ".metro-hub-section-header-link";
const panSelector = "[data-metro-pan]";

/**
 * A Hub is the first level of Hub → Section → Detail. Wide views put sections side by side with 80 px between
 * them, and the wheel pans sideways. Narrow views stack the sections and scroll down. The focused item, or the
 * first visible item, keeps its place.
 *
 * - Left and Right move focus between section headers in a wide view and mirror in right-to-left layouts. In
 *   narrow views, use Up and Down. Page Up and Page Down also line the header up with the start guide.
 * - Home and End pan to the ends without moving focus.
 * - When the region itself has focus, Left, Right, Page Up, Page Down, Home, and End pan it.
 */
export function Hub({
  label,
  orientation = "responsive",
  scrollRef,
  className,
  children,
  onKeyDown,
  ...props
}: HubProps): ReactElement {
  return (
    <PanRegion
      {...props}
      label={label}
      orientation={orientation}
      {...(scrollRef && { scrollRef })}
      className={classes("metro-hub", className)}
      contentClassName="metro-hub-sections"
      onKeyDown={composeHandlers(onKeyDown, handleHubKeyDown)}
    >
      {children}
    </PanRegion>
  );
}

function handleHubKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
  const pan = event.currentTarget;
  if (!(event.target instanceof HTMLElement) || event.target.closest(panSelector) !== pan) return;
  const header = event.target.closest<HTMLElement>(headerSelector);
  if (!header || !pan.contains(header)) {
    if ((event.key === "Home" || event.key === "End") && event.target !== pan && pans(pan) && !editable(event.target)) {
      event.preventDefault();
      const rtl = getComputedStyle(pan).direction === "rtl";
      pan.scrollTo({ left: event.key === "Home" ? 0 : (rtl ? -1 : 1) * (pan.scrollWidth - pan.clientWidth) });
    }
    return;
  }
  const headers = Array.from(pan.querySelectorAll<HTMLElement>(headerSelector)).filter(
    (element) =>
      element.closest(panSelector) === pan &&
      !element.closest("[hidden],[inert]") &&
      !element.matches(":disabled,[aria-disabled='true']") &&
      element.getClientRects().length > 0 &&
      getComputedStyle(element).visibility === "visible",
  );
  const index = headers.indexOf(header);
  if (index < 0) return;
  const rtl = getComputedStyle(pan).direction === "rtl";
  const horizontal = pans(pan);
  const forward = horizontal ? (rtl ? "ArrowLeft" : "ArrowRight") : "ArrowDown";
  const backward = horizontal ? (rtl ? "ArrowRight" : "ArrowLeft") : "ArrowUp";
  let target: HTMLElement | undefined;
  if (event.key === forward || event.key === "PageDown") target = headers[index + 1];
  else if (event.key === backward || event.key === "PageUp") target = headers[index - 1];
  else if (event.key === "Home" || event.key === "End") {
    if (!horizontal) return;
    event.preventDefault();
    pan.scrollTo({ left: event.key === "Home" ? 0 : (rtl ? -1 : 1) * (pan.scrollWidth - pan.clientWidth) });
    return;
  } else return;
  const align = event.key === "PageDown" || event.key === "PageUp";
  if (!target) return;
  event.preventDefault();
  target.focus({ preventScroll: true });
  target.scrollIntoView({ block: "nearest", inline: align ? "start" : "nearest" });
}

function pans(element: HTMLElement): boolean {
  return getComputedStyle(element).overflowX === "auto";
}

function editable(element: HTMLElement): boolean {
  return element.matches("input,textarea,select,[contenteditable]:not([contenteditable='false'])");
}

export interface HubSectionProps extends Omit<ComponentPropsWithRef<"section">, "title"> {
  /** Title of the section in 26 px type. */
  header: ReactNode;
  /** Names the section: becomes its `data-metro-anchor`, so Semantic Zoom and view restore can find it. */
  value?: string;
  /**
   * Pass an `<a href>` or router link to make the header open the full section. The link gets the header text and
   * a chevron to show that users can open it.
   */
  headerLink?: ReactElement<{ className?: string; children?: ReactNode }>;
  /** Makes the header a button that opens the full section, with a chevron. Use `headerLink` for navigation. */
  onHeaderClick?: (event: MouseEvent<HTMLButtonElement>) => void;
  /** A "View all" cue at the end of the header, shown when the preview leaves out items. */
  viewAll?: ReactNode;
  /** Heading level of the header. */
  headingLevel?: 2 | 3 | 4 | 5 | 6;
}

/**
 * A hub section shows a header and real items from the section. An interactive header ends with a chevron and
 * opens the full section. A static header is plain text.
 */
export function HubSection({
  header,
  value,
  headerLink,
  onHeaderClick,
  viewAll,
  headingLevel = 2,
  className,
  children,
  ...props
}: HubSectionProps): ReactElement {
  const Heading = `h${headingLevel}` as const;
  const content = (
    <>
      <span className="metro-hub-section-header-text">{header}</span>
      <Icon name="next" className="metro-hub-section-chevron" />
    </>
  );
  let title: ReactNode = header;
  if (headerLink && isValidElement(headerLink)) {
    title = cloneElement(headerLink, {
      className: classes("metro-hub-section-header-link", headerLink.props.className),
      children: content,
    });
  } else if (onHeaderClick) {
    title = (
      <button type="button" className="metro-hub-section-header-link" onClick={onHeaderClick}>
        {content}
      </button>
    );
  }
  return (
    <section
      {...props}
      {...(value === undefined ? {} : { "data-metro-anchor": value })}
      className={classes("metro-hub-section", className)}
    >
      <header className="metro-hub-section-header">
        <Heading className="metro-hub-section-title">{title}</Heading>
        {viewAll && <span className="metro-hub-section-view-all">{viewAll}</span>}
      </header>
      {children}
    </section>
  );
}
