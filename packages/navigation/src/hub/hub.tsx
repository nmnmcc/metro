import { Icon, classes, composeHandlers } from "@nmnmcc/metro-core";
import { cloneElement, isValidElement } from "react";
import type { ComponentPropsWithRef, KeyboardEvent, MouseEvent, ReactElement, ReactNode, RefObject } from "react";
import { PanRegion } from "../pan-region/pan-region.js";
import type { PanOrientation } from "../pan-region/pan-region.js";

export interface HubProps extends ComponentPropsWithRef<"div"> {
  /** Accessible name of the hub's scroll region. */
  label: string;
  /**
   * `responsive` (default): sections pan sideways in wide views (≥ 80em) and stack in one column below that, as
   * the Metro hub does when a window is snapped or narrow (METRO.md §9.1, §11.2).
   */
  orientation?: PanOrientation;
  /** Receives the scrolling element (for view-state restore). */
  scrollRef?: RefObject<HTMLDivElement | null>;
}

const headerSelector = ".metro-hub-section-header-link";
const panSelector = "[data-metro-pan]";

/**
 * Metro hub: the top of a Hub → Section → Detail hierarchy (METRO.md §4, §11.1). Sections sit side by side with
 * 80 px between them and the page pans sideways; the wheel pans, and the keyboard moves between section headers:
 * - Left/Right (mirrored for right-to-left) in wide views and Up/Down in narrow views move focus between
 *   available section headers; Page Up/Page Down also line the header up with the horizontal start guide;
 * - Home/End pan to the start/end and leave focus where it is;
 * - on the region itself, Left/Right/Page Up/Page Down/Home/End pan.
 * In narrow views the sections stack and scroll down; the focused or first visible item keeps its place.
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
  /** Section title (26 px, METRO.md §3.1). */
  header: ReactNode;
  /**
   * Identifies the section: becomes its `data-metro-anchor`, so Semantic Zoom and view restore can find it.
   */
  value?: string;
  /**
   * Makes the header open the full section (METRO.md §4): pass a link element (an `<a href>` or a router link);
   * it receives the header text and the chevron that marks an interactive header.
   */
  headerLink?: ReactElement<{ className?: string; children?: ReactNode }>;
  /** Makes the header a button that opens the full section, with a chevron. Use `headerLink` for navigation. */
  onHeaderClick?: (event: MouseEvent<HTMLButtonElement>) => void;
  /** A "View all" cue at the end of the header, shown when the preview leaves out items (METRO.md §4). */
  viewAll?: ReactNode;
  /** Heading level of the header. */
  headingLevel?: 2 | 3 | 4 | 5 | 6;
}

/**
 * One hub section: a header and real items that represent the section (METRO.md §4). An interactive header ends
 * with a chevron and opens the section; a static header is plain text.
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
