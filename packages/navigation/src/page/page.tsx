import { IconButton } from "@nmnmcc/metro-controls";
import { classes, mergeRefs, useMetroPlatform } from "@nmnmcc/metro-core";
import { enterPage } from "@nmnmcc/metro-motion";
import { createContext, isValidElement, useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ComponentPropsWithRef, Context, ReactElement, ReactNode } from "react";

/**
 * How a `HubHero` tells its page that it is there and whether the title lies over it. `null` means there is no
 * hero; `true` and `false` say whether the title covers the hero right now.
 */
export interface PageHeroState {
  readonly onHeroChange: (over: boolean | null) => void;
}

/** Lets a `HubHero` lay the page title over its photo. Internal to the navigation package. */
export const PageHeroContext: Context<PageHeroState | null> = createContext<PageHeroState | null>(null);

/** A Back command: a label and handler for the built-in round Back button, or a ready-made element (router). */
export type PageBack = { label: string; onBack: () => void } | ReactElement;

export interface PageHeaderProps extends Omit<ComponentPropsWithRef<"header">, "title"> {
  /** Page title: the `h1` that tells users where they are. */
  title: ReactNode;
  /**
   * Phone application title, shown in capitals above the page title. Not drawn on desktop, where the app's name
   * is in the window's title bar.
   */
  appTitle?: ReactNode;
  /**
   * Put Back before the desktop title only when there is a history entry to return to. On phones, the system Back
   * key handles this.
   */
  back?: PageBack | undefined;
  /** Commands and links aligned to the end of the header (settings, sign in, search). */
  utilities?: ReactNode;
}

/**
 * Metro page header. Desktop: round Back button and a Light title on the 120 px guide with its baseline at
 * 100 px. Phone: application title in capitals above a large page title.
 */
export function PageHeader({ title, appTitle, back, utilities, className, ...props }: PageHeaderProps): ReactElement {
  const platform = useMetroPlatform();
  const phone = platform === "phone";
  return (
    <header {...props} className={classes("metro-page-header", phone && "metro-page-header--phone", className)}>
      {!phone && back && (
        <span className="metro-page-back">
          {isValidElement(back) ? (
            back
          ) : (
            <IconButton icon="back" label={back.label} title={back.label} onClick={back.onBack} />
          )}
        </span>
      )}
      {phone && appTitle && <p className="metro-page-app-title">{appTitle}</p>}
      <h1 className="metro-page-title" tabIndex={-1} data-metro-page-heading="">
        {title}
      </h1>
      {utilities && <div className="metro-page-utilities">{utilities}</div>}
    </header>
  );
}

export interface PageProps extends Omit<ComponentPropsWithRef<"main">, "title"> {
  /** Page title: the `h1` that tells users where they are. */
  title: ReactNode;
  /** Phone application title, shown in capitals above the page title. */
  appTitle?: ReactNode;
  /** Back command for the desktop header. Pass it only when there is a history entry to return to. */
  back?: PageBack | undefined;
  /** Commands and links aligned to the end of the header. */
  utilities?: ReactNode;
  /**
   * With `vertical`, content scrolls down. With `responsive`, it runs edge to edge so `Hub` or `PanRegion` can pan
   * sideways in a wide view and keep the 120 px start guide.
   */
  axis?: "vertical" | "responsive";
  /** Names the content. On change, the new content enters and focus from the replaced content moves to the title. */
  pageKey?: string;
  /** Play the page entrance when `pageKey` changes. Turn off when a router runs its own page transition. */
  animate?: boolean;
}

/**
 * Put the header and content on the grid for this device. Wide desktop views use the 20 px grid, with the title at
 * x = 120 and baseline y = 100. Content starts at y = 140 with 50–130 px below. Medium views (48em to below 80em)
 * and narrow views (below 48em) use smaller margins and title sizes. Phone content uses the 24 px guide.
 */
export function Page({
  title,
  appTitle,
  back,
  utilities,
  axis = "vertical",
  pageKey,
  animate = true,
  children,
  className,
  ref,
  ...props
}: PageProps): ReactElement {
  const platform = useMetroPlatform();
  const root = useRef<HTMLElement>(null);
  const previousKey = useRef(pageKey);
  const contentHadFocus = useRef(false);
  const active = useRef<AbortController | null>(null);
  const [hero, setHero] = useState<boolean | null>(null);
  const heroState = useMemo<PageHeroState>(() => ({ onHeroChange: setHero }), []);
  const trackContentFocus = useCallback((node: HTMLDivElement | null) => {
    if (!node) return;
    return () => {
      contentHadFocus.current = node.contains(node.ownerDocument.activeElement);
    };
  }, []);
  useLayoutEffect(() => {
    const changed = previousKey.current !== pageKey;
    previousKey.current = pageKey;
    const element = root.current;
    if (changed && element && contentHadFocus.current) {
      contentHadFocus.current = false;
      const { activeElement, body } = element.ownerDocument;
      if (activeElement === body) {
        element
          .querySelector<HTMLElement>(":scope > .metro-page-header > .metro-page-title")
          ?.focus({ preventScroll: true });
      }
    }
    if (!animate || !element) {
      active.current?.abort();
      active.current = null;
      return;
    }
    if (!changed) return;
    const parts = element.querySelectorAll(":scope > .metro-page-header, :scope > .metro-page-content");
    const before = active.current;
    const controller = new AbortController();
    active.current = controller;
    void enterPage(parts, { signal: controller.signal });
    before?.abort();
  }, [pageKey, animate]);
  useLayoutEffect(() => () => active.current?.abort(), []);

  return (
    <main
      {...props}
      ref={mergeRefs(root, ref)}
      className={classes(
        "metro-page",
        platform === "phone" && "metro-page--phone",
        axis === "responsive" && "metro-page--responsive",
        className,
      )}
      data-hero={hero === null ? undefined : ""}
      data-over-hero={hero === true ? "" : undefined}
    >
      <PageHeader title={title} appTitle={appTitle} back={back} utilities={utilities} />
      <div ref={trackContentFocus} className="metro-page-content" key={pageKey} data-metro-page-content="">
        <PageHeroContext value={heroState}>{children}</PageHeroContext>
      </div>
    </main>
  );
}
