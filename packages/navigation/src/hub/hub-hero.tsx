import { classes, mergeRefs, useMetroPlatform } from "@nmnmcc/metro-core";
import { use, useEffect, useLayoutEffect, useRef } from "react";
import type { ComponentPropsWithRef, ReactElement } from "react";

import { PageHeroContext } from "../page/page.js";

export interface HubHeroProps extends ComponentPropsWithRef<"section"> {
  /** Names the hero for assistive technology, since it has no visible header. */
  label: string;
  /** Names the hero as a place to return to: becomes its `data-metro-anchor`. */
  value?: string;
}

/** Whether the middle of the title lies over the hero. */
function titleOverHero(title: HTMLElement, hero: HTMLElement): boolean {
  const heroBox = hero.getBoundingClientRect();
  const titleBox = title.getBoundingClientRect();
  const x = titleBox.left + titleBox.width / 2;
  const y = titleBox.top + titleBox.height / 2;
  return heroBox.left < x && x < heroBox.right && heroBox.top < y && y < heroBox.bottom;
}

/**
 * A full-bleed lead section without a header: a photo, a rotating story, or a destination. Put it first in a
 * `Hub`. It runs to the window's start edge and, while the hub pans sideways, fills the hub's height. Inside a
 * `Page`, the page title moves over the hero and turns light while it lies over it; the title returns to the
 * theme's text color once the hero pans or scrolls away. Desktop only: phones keep the title above the hub.
 */
export function HubHero({ label, value, className, children, ref, ...props }: HubHeroProps): ReactElement {
  const page = use(PageHeroContext);
  const phone = useMetroPlatform() === "phone";
  const root = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    if (!page || phone) return;
    page.onHeroChange(false);
    return () => page.onHeroChange(null);
  }, [page, phone]);

  useEffect(() => {
    const hero = root.current;
    const pageElement = hero?.closest<HTMLElement>(".metro-page");
    const title = pageElement?.querySelector<HTMLElement>(":scope > .metro-page-header .metro-page-title");
    if (!page || phone || !hero || !title) return;
    const pan = hero.closest<HTMLElement>("[data-metro-pan]");
    let frame = 0;
    const measure = (): void => {
      frame = 0;
      page.onHeroChange(titleOverHero(title, hero));
    };
    const schedule = (): void => {
      if (frame === 0) frame = requestAnimationFrame(measure);
    };
    measure();
    const resize = new ResizeObserver(schedule);
    resize.observe(hero);
    resize.observe(title);
    pan?.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("scroll", schedule, { passive: true });
    return () => {
      if (frame !== 0) cancelAnimationFrame(frame);
      resize.disconnect();
      pan?.removeEventListener("scroll", schedule);
      window.removeEventListener("scroll", schedule);
    };
  }, [page, phone]);

  return (
    <section
      aria-label={label}
      {...props}
      {...(value === undefined ? {} : { "data-metro-anchor": value })}
      ref={mergeRefs(root, ref)}
      className={classes("metro-hub-hero", className)}
    >
      {children}
    </section>
  );
}
