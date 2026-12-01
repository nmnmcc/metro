import { Icon, classes, composeHandlers } from "@nmnmcc/metro-core";
import { cloneElement, isValidElement } from "react";
import type { ComponentPropsWithRef, KeyboardEvent, MouseEvent, ReactElement, ReactNode, RefObject } from "react";

import { PanRegion } from "../pan-region/pan-region.js";
import type { PanOrientation } from "../pan-region/pan-region.js";
import { arrowSteps, nearestInDirection } from "./spatial.js";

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
  /**
   * Arrow keys move focus to the nearest link, button or other tab stop on screen in that direction, across
   * sections. Lists, grids, menus and fields inside the hub keep their own arrow keys. On by default.
   */
  arrowNavigation?: boolean;
  /**
   * `content` (the default) puts each section header just above its items. `title` puts the header text on the
   * page title's baseline and the items on the content top, for a hub that fills the page without a page title.
   */
  sectionHeaderAlign?: "content" | "title";
}

const headerSelector = ".metro-hub-section-header-link";
const panSelector = "[data-metro-pan]";
const stopSelector = "a[href],button,input,select,textarea,summary,[tabindex]";
/** Parts that use the arrow keys themselves. */
const ownArrowsSelector = [
  "input",
  "select",
  "textarea",
  "[contenteditable]:not([contenteditable='false'])",
  ...[
    "combobox",
    "grid",
    "listbox",
    "menu",
    "menubar",
    "radiogroup",
    "scrollbar",
    "separator",
    "slider",
    "spinbutton",
    "tablist",
    "textbox",
    "toolbar",
    "tree",
    "treegrid",
  ].map((role) => `[role='${role}']`),
].join(",");

/**
 * A Hub is the first level of Hub → Section → Detail. Wide views put sections side by side with 80 px between
 * them, and the wheel pans sideways. Narrow views stack the sections and scroll down. The focused item, or the
 * first visible item, keeps its place.
 *
 * - Left and Right move focus between section headers in a wide view and mirror in right-to-left layouts. In
 *   narrow views, use Up and Down. Page Up and Page Down also line the header up with the start guide.
 * - Arrow keys move focus to the nearest item on screen in that direction, from section to section.
 * - Home and End pan to the ends without moving focus.
 * - When the region itself has focus, Left, Right, Page Up, Page Down, Home, and End pan it.
 *
 * Put a `HubHero` first for a full-bleed photo with the page title over it.
 */
export function Hub({
  label,
  orientation = "responsive",
  scrollRef,
  arrowNavigation = true,
  sectionHeaderAlign = "content",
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
      className={classes("metro-hub", sectionHeaderAlign === "title" && "metro-hub--title-headers", className)}
      contentClassName="metro-hub-sections"
      onKeyDown={composeHandlers(onKeyDown, (event: KeyboardEvent<HTMLDivElement>) =>
        handleHubKeyDown(event, arrowNavigation),
      )}
    >
      {children}
    </PanRegion>
  );
}

function handleHubKeyDown(event: KeyboardEvent<HTMLDivElement>, arrowNavigation: boolean): void {
  const pan = event.currentTarget;
  if (!(event.target instanceof HTMLElement) || event.target.closest(panSelector) !== pan) return;
  const header = event.target.closest<HTMLElement>(headerSelector);
  if (!header || !pan.contains(header)) {
    if (arrowNavigation && moveSpatially(event, pan)) return;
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
  } else {
    if (arrowNavigation) moveSpatially(event, pan);
    return;
  }
  const align = event.key === "PageDown" || event.key === "PageUp";
  if (!target) {
    // No header that way (the first or last section): the arrow goes to the nearest item on screen instead.
    if (arrowNavigation && !align) moveSpatially(event, pan);
    return;
  }
  event.preventDefault();
  target.focus({ preventScroll: true });
  target.scrollIntoView({ block: "nearest", inline: align ? "start" : "nearest" });
}

/** Moves focus to the nearest tab stop on screen in the arrow's direction. Returns whether it handled the key. */
function moveSpatially(event: KeyboardEvent<HTMLDivElement>, pan: HTMLElement): boolean {
  const step = arrowSteps[event.key];
  const from = event.target;
  if (!step || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.defaultPrevented) return false;
  if (!(from instanceof HTMLElement) || from === pan || !from.matches(stopSelector)) return false;
  const own = from.closest(ownArrowsSelector);
  if (own && pan.contains(own)) return false;
  const stops = Array.from(pan.querySelectorAll<HTMLElement>(stopSelector)).filter(
    (element) =>
      element !== from &&
      element.tabIndex >= 0 &&
      element.closest(panSelector) === pan &&
      !element.closest("[hidden],[inert]") &&
      !element.matches(":disabled") &&
      !(element instanceof HTMLInputElement && element.type === "radio" && !element.checked),
  );
  const index = nearestInDirection(
    from.getBoundingClientRect(),
    stops.map((element) => element.getBoundingClientRect()),
    step,
  );
  const target = stops[index];
  if (!target) return false;
  event.preventDefault();
  target.focus({ preventScroll: true });
  target.scrollIntoView({ block: "nearest", inline: "nearest" });
  return true;
}

function pans(element: HTMLElement): boolean {
  return getComputedStyle(element).overflowX === "auto";
}

function editable(element: HTMLElement): boolean {
  return element.matches("input,textarea,select,[contenteditable]:not([contenteditable='false'])");
}

function headerContent(text: ReactNode): ReactElement {
  return (
    <>
      <span className="metro-hub-section-header-text">{text}</span>
      <Icon name="next" className="metro-hub-section-chevron" />
    </>
  );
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
  let title: ReactNode = header;
  if (headerLink && isValidElement(headerLink)) {
    // Text the link brings with it stays; otherwise it shows the header.
    const own = headerLink.props.children;
    title = cloneElement(headerLink, {
      className: classes("metro-hub-section-header-link", headerLink.props.className),
      children: headerContent(own === undefined || own === null || own === false || own === "" ? header : own),
    });
  } else if (onHeaderClick) {
    title = (
      <button type="button" className="metro-hub-section-header-link" onClick={onHeaderClick}>
        {headerContent(header)}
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
