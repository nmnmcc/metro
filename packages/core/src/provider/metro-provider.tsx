import { bindPressMotion } from "@nmnmcc/metro-motion";
import { useContext, useEffect, useLayoutEffect, useMemo, useState } from "react";
import type { ComponentPropsWithRef, ReactElement } from "react";

import { useMediaQuery } from "../hooks/use-media-query.js";
import type { Accent } from "../theme/accents.js";
import { accentTokens } from "../theme/palette.js";
import type { Direction, MetroStyle, PlatformPreference, ThemePreference } from "../types.js";
import { classes } from "../utils/classes.js";
import { MetroContext } from "./environment.js";

export interface MetroProviderProps extends Omit<ComponentPropsWithRef<"div">, "dir"> {
  /** Writing direction. Mirrors layout, navigation and directional motion. Defaults to the parent's, or `ltr`. */
  dir?: Direction;
  /**
   * Set a light or dark theme. `system` follows `prefers-color-scheme`. By default the provider uses its parent
   * theme at a nested level and the system theme at the root.
   */
  theme?: ThemePreference;
  /**
   * A Metro accent name or hex color. Text-bearing variants are adjusted to 4.5:1. Defaults to the parent's accent,
   * or `cobalt` at the root.
   */
  accent?: Accent;
  /**
   * Set `desktop` or `phone` for the matching layout and controls. `auto` picks a phone layout for a coarse
   * pointer in a view narrower than 40em. The default is `desktop`.
   */
  platform?: PlatformPreference;
}

/**
 * Root of a Metro surface. Gives theme tokens, accent, platform, direction and an overlay host. Nested providers
 * may override any of them for a subtree.
 */
export function MetroProvider({
  dir: dirProp,
  theme: themePreference,
  accent: accentProp,
  platform: platformPreference = "desktop",
  className,
  style,
  children,
  ...props
}: MetroProviderProps): ReactElement {
  const [portal, setPortal] = useState<HTMLDivElement | null>(null);
  const prefersDark = useMediaQuery("(prefers-color-scheme: dark)");
  const narrowTouch = useMediaQuery("(pointer: coarse) and (max-width: 39.99em)");
  const parent = useContext(MetroContext);
  const dir = dirProp ?? parent?.dir ?? "ltr";
  const accent = accentProp ?? parent?.accent ?? "cobalt";
  const preference = themePreference ?? (parent ? undefined : "system");
  const systemTheme = prefersDark ? "dark" : "light";
  const theme = preference === "system" ? systemTheme : (preference ?? parent?.theme ?? systemTheme);
  const platform = platformPreference === "auto" ? (narrowTouch ? "phone" : "desktop") : platformPreference;
  const tokens = useMemo<MetroStyle>(() => {
    const { "--metro-accent-text": light, ...shared } = accentTokens(accent, "light", platform);
    const { "--metro-accent-text": dark } = accentTokens(accent, "dark", platform);
    return { ...shared, "--metro-accent-text-light": light, "--metro-accent-text-dark": dark };
  }, [accent, platform]);
  const environment = useMemo(() => ({ dir, theme, platform, accent, portal }), [dir, theme, platform, accent, portal]);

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
        data-metro-theme-preference={preference}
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

/** Keeps the focused field visible above the on-screen keyboard through `--metro-keyboard-offset`. */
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
