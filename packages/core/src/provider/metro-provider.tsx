import { bindPressMotion } from "@nmnmcc/metro-motion";
import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import type { ComponentPropsWithRef, ReactElement } from "react";
import { useMediaQuery } from "../hooks/use-media-query.js";
import { accentTokens } from "../theme/palette.js";
import type { Accent } from "../theme/accents.js";
import type { Direction, MetroStyle, PlatformPreference, ThemePreference } from "../types.js";
import { classes } from "../utils/classes.js";
import { MetroContext } from "./environment.js";

export interface MetroProviderProps extends Omit<ComponentPropsWithRef<"div">, "dir"> {
  /** Writing direction. Mirrors layout, navigation and directional motion. */
  dir?: Direction;
  /** Light or dark theme. `system` follows `prefers-color-scheme`. Defaults to `light`. */
  theme?: ThemePreference;
  /** A Metro accent name or hex color. Text-bearing variants are adjusted to 4.5:1. Defaults to `cobalt`. */
  accent?: Accent;
  /**
   * Wide desktop (`desktop`) or narrow phone (`phone`) metrics and behaviors.
   * `auto` picks `phone` for coarse-pointer viewports narrower than 40em.
   */
  platform?: PlatformPreference;
}

/**
 * Root of a Metro surface. Provides theme tokens, accent, platform, direction and an overlay host.
 * Nested providers may override any of them for a subtree.
 */
export function MetroProvider({
  dir = "ltr",
  theme: themePreference = "light",
  accent = "cobalt",
  platform: platformPreference = "desktop",
  className,
  style,
  children,
  ...props
}: MetroProviderProps): ReactElement {
  const [portal, setPortal] = useState<HTMLDivElement | null>(null);
  const prefersDark = useMediaQuery("(prefers-color-scheme: dark)");
  const narrowTouch = useMediaQuery("(pointer: coarse) and (max-width: 39.99em)");
  const theme = themePreference === "system" ? (prefersDark ? "dark" : "light") : themePreference;
  const platform = platformPreference === "auto" ? (narrowTouch ? "phone" : "desktop") : platformPreference;
  const tokens = useMemo(() => accentTokens(accent, theme, platform), [accent, theme, platform]);
  const environment = useMemo(() => ({ dir, theme, platform, portal }), [dir, theme, platform, portal]);

  useKeyboardOffset(portal);
  useLayoutEffect(() => {
    const root = portal?.parentElement;
    return root ? bindPressMotion(root) : undefined;
  }, [portal]);

  const merged: MetroStyle = { ...tokens, ...style };
  return (
    <MetroContext value={environment}>
      <div
        {...props}
        dir={dir}
        data-metro-theme={theme}
        data-metro-platform={platform}
        style={merged}
        className={classes("metro-provider", className)}
      >
        {children}
        <div ref={setPortal} className="metro-portal-host" />
      </div>
    </MetroContext>
  );
}

/** Keeps the focused field visible above the on-screen keyboard (METRO.md §7.2) via `--metro-keyboard-offset`. */
function useKeyboardOffset(portal: HTMLElement | null): void {
  useEffect(() => {
    const root = portal?.parentElement;
    const viewport = window.visualViewport;
    if (!root || !viewport) return;
    let frame = 0;
    const update = (): void => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const focused = document.activeElement;
        const editing =
          focused instanceof HTMLElement &&
          root.contains(focused) &&
          focused.matches(
            "textarea, input:not([type='checkbox'],[type='radio'],[type='button'],[type='submit'],[type='file']), [contenteditable]:not([contenteditable='false'])",
          );
        const inset =
          editing && viewport.scale === 1 ? Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop) : 0;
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
}
