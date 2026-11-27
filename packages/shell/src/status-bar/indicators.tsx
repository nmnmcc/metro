import { Icon } from "@nmnmcc/metro-core";
import type { ReactElement } from "react";
import { SIGNAL_BARS } from "./status.js";

/** Signal strength bars (cellular), rising left to right like the Windows Phone indicator. */
export function SignalGlyph({ bars }: { bars: number }): ReactElement {
  return (
    <svg viewBox="0 0 20 16" className="metro-status-bar-glyph" aria-hidden="true" focusable="false">
      {Array.from({ length: SIGNAL_BARS }, (_, index) => {
        const height = 3 + index * 3;
        return (
          <rect
            // biome-ignore lint/suspicious/noArrayIndexKey: bars are positional.
            key={index}
            x={index * 4}
            y={16 - height}
            width="3"
            height={height}
            fill="currentColor"
            opacity={index < bars ? 1 : 0.35}
          />
        );
      })}
    </svg>
  );
}

/** Battery outline filled to the level, with a bolt while charging. */
export function BatteryGlyph({ level, charging }: { level: number; charging: boolean }): ReactElement {
  const width = Math.round(Math.min(1, Math.max(0, level)) * 22);
  return (
    <svg
      viewBox="0 0 28 14"
      className="metro-status-bar-glyph metro-status-bar-battery"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="1" y="1" width="24" height="12" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <rect x="25.5" y="4.5" width="2" height="5" fill="currentColor" />
      <rect x="2" y="2" width={width} height="10" fill="currentColor" />
      {charging && (
        <path
          d="M14 1.5 9 7.5h4l-1.5 5 5.5-6.5h-4z"
          fill="currentColor"
          stroke="var(--metro-status-bar-background)"
          strokeWidth="0.75"
        />
      )}
    </svg>
  );
}

/** Wi‑Fi glyph; the strength is announced, the glyph keeps the Metro icon. */
export function WifiGlyph(): ReactElement {
  return <Icon name="wifi" className="metro-status-bar-glyph" />;
}
