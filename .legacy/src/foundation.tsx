import { Portal } from "@zag-js/react";
import { createContext, useContext, useEffect, useState } from "react";
import type { ComponentPropsWithRef, ComponentPropsWithoutRef, CSSProperties, ReactElement, ReactNode } from "react";

import { createPortal } from "react-dom";

export type Direction = "ltr" | "rtl";
export type TextRole = "page-title" | "section-title" | "item-title" | "body" | "supporting" | "action";

interface MetroEnvironment {
  readonly dir: Direction;
  readonly portal: HTMLDivElement | null;
}

const Environment = createContext<MetroEnvironment | null>(null);

export interface MetroProviderProps extends Omit<ComponentPropsWithRef<"div">, "dir"> {
  dir?: Direction;
}

export function MetroProvider({ dir = "ltr", className, children, ...props }: MetroProviderProps): ReactElement {
  const [portal, setPortal] = useState<HTMLDivElement | null>(null);

  useEffect(() => {
    const root = portal?.parentElement;
    const viewport = window.visualViewport;
    if (!root || !viewport) return;
    let frame = 0;
    const update = (): void => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const focused = document.activeElement;
        const editing = focused instanceof HTMLElement && root.contains(focused)
          && focused.matches("textarea, input:not([type='checkbox'],[type='radio'],[type='button'],[type='submit'],[type='file']), [contenteditable]:not([contenteditable='false'])");
        const inset = editing && viewport.scale === 1 ? Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop) : 0;
        root.style.setProperty("--metro-keyboard-offset", `${inset}px`);
        if (inset && editing && focused.getBoundingClientRect().bottom > viewport.height + viewport.offsetTop - 10) {
          focused.scrollIntoView({ block: "center", inline: "nearest" });
        }
      });
    };

    viewport.addEventListener("resize", update);
    root.addEventListener("focusin", update);
    root.addEventListener("focusout", update);
    return () => {
      viewport.removeEventListener("resize", update);
      root.removeEventListener("focusin", update);
      root.removeEventListener("focusout", update);
      cancelAnimationFrame(frame);
      root.style.removeProperty("--metro-keyboard-offset");
    };
  }, [portal]);

  return (
    <Environment value={{ dir, portal }}>
      <div {...props} dir={dir} className={classes("metro-provider", className)}>
        {children}
        <div ref={setPortal} className="metro-portal-host" />
      </div>
    </Environment>
  );
}

export function useMetroDirection(): Direction {
  return useContext(Environment)?.dir ?? "ltr";
}

export function MetroPortal({ children }: { children: ReactNode }): ReactElement | null {
  const environment = useContext(Environment);
  if (!environment) return <Portal>{children}</Portal>;
  return environment.portal ? createPortal(children, environment.portal) : null;
}

export function MetroPortalScope({ children }: { children: ReactNode }): ReactElement {
  const dir = useMetroDirection();
  const [portal, setPortal] = useState<HTMLDivElement | null>(null);

  return (
    <Environment value={{ dir, portal }}>
      {children}
      <div ref={setPortal} className="metro-portal-host" />
    </Environment>
  );
}

export function classes(...values: readonly (string | false | undefined)[]): string {
  return values.filter(Boolean).join(" ");
}

interface TextProps extends ComponentPropsWithoutRef<"span"> {
  as?: "span" | "p" | "h1" | "h2" | "h3" | "h4";
  roleStyle?: TextRole;
  truncate?: boolean;
}

export function Text({ as: Element = "span", roleStyle = "body", truncate, children, className, ...props }: TextProps): ReactElement {
  return (
    <Element {...props} tabIndex={truncate ? props.tabIndex ?? 0 : props.tabIndex} className={classes("metro-text", `metro-text--${roleStyle}`, truncate && "metro-truncate", className)}>
      {children}
    </Element>
  );
}

export interface ButtonProps extends ComponentPropsWithRef<"button"> {
  variant?: "default" | "primary" | "quiet" | "danger";
}

export function Button({ className, variant = "default", type = "button", ...props }: ButtonProps): ReactElement {
  return <button {...props} type={type} className={classes("metro-target", "metro-button", `metro-button--${variant}`, className)} />;
}

export interface LinkProps extends ComponentPropsWithRef<"a"> {
  externalLabel?: string;
}

export function Link({ className, children, externalLabel, ...props }: LinkProps): ReactElement {
  return (
    <a {...props} rel={props.rel ?? (props.target === "_blank" ? "noopener" : undefined)}
      className={classes("metro-target", "metro-link", className)}>
      {children}
      {externalLabel && <><Icon name="external" /><span className="metro-visually-hidden"> {externalLabel}</span></>}
    </a>
  );
}

export type IconName =
  | "back" | "next" | "up" | "down" | "add" | "close" | "check" | "mixed" | "menu"
  | "grid" | "sort" | "search" | "settings" | "share" | "more" | "warning" | "info"
  | "image" | "external" | "remove" | "select" | "zoom-in" | "zoom-out" | "upload" | "print" | "grip";

const paths: Readonly<Record<IconName, string>> = {
  back: "M19 12H5m6-6-6 6 6 6",
  next: "m9 5 7 7-7 7",
  up: "m6 15 6-6 6 6",
  down: "m6 9 6 6 6-6",
  add: "M12 5v14M5 12h14",
  close: "m6 6 12 12M18 6 6 18",
  check: "m5 12 4 4L19 6",
  mixed: "M6 12h12",
  menu: "M4 6h16M4 12h16M4 18h16",
  grid: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
  sort: "M4 7h16M4 12h11M4 17h6",
  search: "M16 16l4 4M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z",
  settings: "M4 6h6m4 0h6M4 12h11m4 0h1M4 18h2m4 0h10M10 4v4m5 2v4M6 16v4",
  share: "M12 16V3m-4 4 4-4 4 4M5 12v8h14v-8",
  more: "M5 12h.1m6.9 0h.1m6.9 0h.1",
  warning: "M12 3 2 21h20L12 3Zm0 7v5m0 2v1",
  info: "M12 10v7m0-10v.1M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
  image: "M3 4h18v16H3zM3 16l5-5 5 5 3-3 5 5m-5-9h.1",
  external: "M13 5h6v6m0-6-9 9m0-8H5v13h13v-5",
  remove: "M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13M10 10v7m4-7v7",
  select: "M4 4h16v16H4zM7 12l3 3 6-6",
  "zoom-in": "M16 16l4 4M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0ZM8 11h6m-3-3v6",
  "zoom-out": "M16 16l4 4M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0ZM8 11h6",
  upload: "M12 16V4m-5 5 5-5 5 5M4 16v4h16v-4",
  print: "M7 8V3h10v5M7 16H4V8h16v8h-3M7 13h10v8H7zM16 10h1",
  grip: "M9 5h.1m5.9 0h.1M9 12h.1m5.9 0h.1M9 19h.1m5.9 0h.1",
};

export function Icon({ name, className }: { name: IconName; className?: string }): ReactElement {
  return (
    <svg className={classes("metro-icon", (name === "back" || name === "next") && "metro-icon--directional", className)}
      viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"
      aria-hidden="true" focusable="false">
      <path d={paths[name]} />
    </svg>
  );
}

export interface IconButtonProps extends Omit<ButtonProps, "children" | "aria-label"> {
  icon: IconName;
  label: string;
  showLabel?: boolean;
}

export function IconButton({ icon, label, showLabel = false, className, ...props }: IconButtonProps): ReactElement {
  return (
    <Button {...props} variant={props.variant ?? "quiet"} aria-label={label}
      className={classes("metro-icon-button", showLabel && "metro-icon-button--labeled", className)}>
      <span className="metro-icon-button-glyph"><Icon name={icon} /></span>
      {showLabel && <span>{label}</span>}
    </Button>
  );
}

export interface PageProps extends Omit<ComponentPropsWithRef<"main">, "title"> {
  title: ReactNode;
  back?: { label: string; onBack: () => void };
  utilities?: ReactNode;
  axis?: "vertical" | "responsive";
  pageKey?: string;
}

export function Page({ title, back, utilities, axis = "vertical", pageKey, children, className, ...props }: PageProps): ReactElement {
  return (
    <main {...props} className={classes("metro-page", axis === "responsive" && "metro-page--responsive", className)}>
      <header className="metro-page-header">
        {back && <IconButton className="metro-page-back" icon="back" label={back.label} title={back.label} onClick={back.onBack} />}
        <h1 className="metro-text metro-text--page-title metro-page-title" tabIndex={-1} data-metro-page-heading="">
          {title}
        </h1>
        {utilities && <div className="metro-page-utilities">{utilities}</div>}
      </header>
      <div className="metro-page-content" key={pageKey} data-metro-page-content="">{children}</div>
    </main>
  );
}

export interface ContentTileProps extends Omit<ComponentPropsWithRef<"a">, "title" | "media"> {
  title: ReactNode;
  description?: ReactNode;
  media?: ReactNode;
}

export function ContentTile({ title, description, media, className, children, ...props }: ContentTileProps): ReactElement {
  return (
    <a {...props} className={classes("metro-target", "metro-tile", className)}>
      {media && <div className="metro-tile-media">{media}</div>}
      <span className="metro-tile-caption">
        <Text roleStyle="item-title">{title}</Text>
        {description && <Text roleStyle="supporting" className="metro-muted">{description}</Text>}
      </span>
      {children}
    </a>
  );
}

export type MetroStyle = CSSProperties & { [key: `--${string}`]: string | number | undefined };
