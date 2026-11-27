import { accentTokens, useMetro } from "@nmnmcc/metro-core";
import { useCallback } from "react";
import type { ReactElement, ReactNode } from "react";

const accentNames = [
  "--metro-accent",
  "--metro-on-accent",
  "--metro-accent-text",
  "--metro-accent-hover",
  "--metro-accent-pressed",
] as const;

function isHexColor(value: string): value is `#${string}` {
  return /^#[\da-f]{6}$/iu.test(value);
}

/**
 * Light surface for desktop menus, flyouts and tooltips. On desktop these surfaces are always drawn white with a black
 * border, whatever the app theme, so they read as a layer above the canvas. The scope reuses the light theme tokens of
 * `@nmnmcc/metro-core` and recomputes the text-bearing accent tokens against the white surface (4.5:1).
 * `display: contents` keeps it out of layout; phone surfaces follow the app theme and render no scope.
 */
export function LightSurface({ enabled, children }: { enabled: boolean; children: ReactNode }): ReactElement {
  const { theme, platform, dir } = useMetro();
  const adjustAccent = useCallback(
    (element: HTMLDivElement | null) => {
      if (!element) return;
      const accent = getComputedStyle(element).getPropertyValue("--metro-accent").trim();
      if (!isHexColor(accent)) return;
      const tokens = accentTokens(accent, "light", platform);
      for (const name of accentNames) element.style.setProperty(name, tokens[name]);
    },
    [platform],
  );
  const light = !enabled || theme === "light";
  return (
    <div
      ref={light ? undefined : adjustAccent}
      dir={dir}
      data-metro-theme={light ? undefined : "light"}
      className={light ? "metro-theme-scope" : "metro-provider metro-theme-scope"}
    >
      {children}
    </div>
  );
}
