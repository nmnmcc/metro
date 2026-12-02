import { classes, Icon, mergeRefs, useMetroPlatform } from "@nmnmcc/metro-core";
import type { IconName } from "@nmnmcc/metro-core";
import { curves, groupMotion, startMotion, useMotionChange } from "@nmnmcc/metro-motion";
import { useMemo, useRef } from "react";
import type { ComponentPropsWithRef, ReactElement } from "react";

import { badgeDisplay, badgeGlyphLabels } from "./badge-content.js";
import type { BadgeContent, BadgeDisplay, BadgeGlyph } from "./badge-content.js";

/** Accessible descriptions for each status icon and for counts. */
export interface BadgeLabels extends Partial<Record<BadgeGlyph, string>> {
  /** Describes a count (default: the translated number, "99+" above 99). */
  count?: (count: number, text: string) => string;
}

export interface BadgeProps extends Omit<ComponentPropsWithRef<"span">, "children"> {
  /** A count (0 hides it; above 99 shows "99+") or a status icon. `null` / `undefined`: no badge. */
  badge: BadgeContent | null | undefined;
  /** Accessible descriptions (localize them with the app). */
  labels?: BadgeLabels;
  /** Hide from assistive technology when the parent's accessible name already includes the badge. */
  decorative?: boolean;
  /** Animate a new value in (default `true`). */
  animate?: boolean;
}

const stroke = { fill: "none", stroke: "currentColor" } as const;

const icon = (name: IconName): ReactElement => <Icon name={name} />;

const local = (shape: ReactElement): ReactElement => (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className="metro-icon">
    {shape}
  </svg>
);

/**
 * Draws a status icon. Icons with a core icon use it; the rest are drawn here in the same flat 24 × 24 style.
 */
function BadgeIcon({ glyph }: { glyph: BadgeGlyph }): ReactElement {
  switch (glyph) {
    case "activity":
      return icon("sync");
    case "away":
      return icon("clock");
    case "error":
      return icon("close");
    case "new-message":
      return icon("comment");
    case "paused":
      return icon("pause");
    case "playing":
      return icon("play");
    case "alarm":
      return local(
        <>
          <circle cx="12" cy="13" r="7" {...stroke} strokeWidth="2" />
          <path d="M12 9v4.5l3 1.8M3 6.5 6.5 3M21 6.5 17.5 3M7 20l-1.5 1.5M17 20l1.5 1.5" {...stroke} strokeWidth="2" />
        </>,
      );
    case "alert":
      return local(<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9" {...stroke} strokeWidth="3" />);
    case "attention":
      return local(
        <path d="M10.5 3h3l-.5 12h-2zM12 17.5a1.75 1.75 0 1 1 0 3.5 1.75 1.75 0 0 1 0-3.5z" fill="currentColor" />,
      );
    case "available":
      return local(<circle cx="12" cy="12" r="7" fill="currentColor" />);
    case "busy":
      return local(
        <path fillRule="evenodd" d="M12 5a7 7 0 1 1 0 14 7 7 0 0 1 0-14zM7.5 10.75v2.5h9v-2.5z" fill="currentColor" />,
      );
    case "unavailable":
      return local(
        <>
          <circle cx="12" cy="12" r="7" {...stroke} strokeWidth="2.5" />
          <path d="M7 17 17 7" stroke="currentColor" strokeWidth="2.5" />
        </>,
      );
  }
}

/** Accessible description of a badge, or `""` for none. */
export function badgeLabel(
  badge: BadgeContent | null | undefined,
  formFactor: "desktop" | "phone",
  labels: BadgeLabels = {},
  locale?: string,
): string {
  const display = badgeDisplay(badge, formFactor, locale);
  return display ? labelForDisplay(display, labels) : "";
}

function labelForDisplay(display: BadgeDisplay, labels: BadgeLabels = {}): string {
  if (display.kind === "number") return labels.count ? labels.count(display.count, display.text) : display.text;
  return labels[display.glyph] ?? badgeGlyphLabels[display.glyph];
}

/**
 * Tile badge: a count from 1 to 99 (larger counts read "99+") or a status icon, in the end corner of a tile —
 * bottom on the desktop, top on the phone, which shows only the alert and attention icons. Renders nothing for no
 * badge. A new value fades in over 367 ms while rising 24 px over 1333 ms on the decelerate curve.
 */
export function Badge({
  badge,
  labels,
  decorative = false,
  animate = true,
  className,
  ref: forwardedRef,
  lang,
  "aria-label": ariaLabel,
  ...props
}: BadgeProps): ReactElement | null {
  const formFactor = useMetroPlatform();
  const display = badgeDisplay(badge, formFactor, lang);
  const ref = useRef<HTMLSpanElement>(null);
  /** What the badge shows; the entrance plays each time it changes. */
  const shown = display ? (display.kind === "number" ? display.text : display.glyph) : "";
  const refs = useMemo(() => mergeRefs(ref, forwardedRef), [forwardedRef]);

  useMotionChange(ref, shown, (element) => {
    if (!animate) return;
    return groupMotion([
      startMotion(element, [{ opacity: 0 }, { opacity: 1 }], { duration: 367, easing: curves.decelerate }),
      startMotion(element, [{ translate: "0 24px" }, { translate: "0 0" }], {
        duration: 1333,
        easing: curves.decelerate,
      }),
    ]);
  });

  if (!display) return null;
  return (
    <span
      {...props}
      lang={lang}
      ref={refs}
      {...(decorative
        ? { "aria-hidden": true }
        : { role: "img", "aria-label": ariaLabel ?? labelForDisplay(display, labels) })}
      data-kind={display.kind}
      className={classes("metro-badge", className)}
    >
      {display.kind === "number" ? (
        <bdi dir="ltr" className="metro-badge-count">
          {display.text}
        </bdi>
      ) : (
        <BadgeIcon glyph={display.glyph} />
      )}
    </span>
  );
}
