import { classes, mergeRefs, useMetroPlatform } from "@nmnmcc/metro-core";
import { IconButton } from "@nmnmcc/metro-controls";
import { enterPage } from "@nmnmcc/metro-motion";
import { isValidElement, useCallback, useLayoutEffect, useRef } from "react";
import type { ComponentPropsWithRef, ReactElement, ReactNode } from "react";

/** A Back command: a label and handler for the built-in round Back button, or a ready-made element (router). */
export type PageBack = { label: string; onBack: () => void } | ReactElement;

export interface PageHeaderProps extends Omit<ComponentPropsWithRef<"header">, "title"> {
  /** Page title: the `h1` that tells users where they are (METRO.md §4). */
  title: ReactNode;
  /**
   * Phone application title, shown in capitals above the page title. Not drawn on desktop, where the app's name
   * is in the window's title bar.
   */
  appTitle?: ReactNode;
  /**
   * Desktop Back button before the title. Render it only while there is a valid history entry (METRO.md §4).
   * On phone the system Back key goes back, so no on-screen button is drawn.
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
  title: ReactNode;
  appTitle?: ReactNode;
  back?: PageBack | undefined;
  utilities?: ReactNode;
  /**
   * `vertical`: content scrolls down the page. `responsive`: content runs edge to edge so a {@link Hub} or
   * `PanRegion` can pan sideways in wide views (METRO.md §9.1) and keep the 120 px start guide itself.
   */
  axis?: "vertical" | "responsive";
  /** Identifies the content. On change, the new content enters and focus from the replaced content moves to the title. */
  pageKey?: string;
  /** Play the page entrance when `pageKey` changes. Turn off when a router runs its own page transition. */
  animate?: boolean;
}

/**
 * A Metro page: header and content on the platform's grid. Wide desktop views use the 20 px grid: title at x = 120 with its baseline at y = 100, content from y = 140 and 50–130
 * px of space at the bottom (METRO.md §2.1). Medium (48–80em) and narrow (< 48em) views reduce the margins and
 * title size; phone pages use the 24 px guide.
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
    >
      <PageHeader title={title} appTitle={appTitle} back={back} utilities={utilities} />
      <div ref={trackContentFocus} className="metro-page-content" key={pageKey} data-metro-page-content="">
        {children}
      </div>
    </main>
  );
}
