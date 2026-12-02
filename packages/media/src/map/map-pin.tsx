import { classes, mergeRefs, useMetroPlatform } from "@nmnmcc/metro-core";
import { useLayoutEffect, useMemo, useRef } from "react";
import type { ComponentPropsWithRef, ReactElement, ReactNode } from "react";

import { useMapContext } from "./context.js";
import { insideBox } from "./geo.js";
import type { GeoPoint } from "./geo.js";
import { projectOverlayPoint } from "./map-layers.js";

export interface MapPinProps extends Omit<ComponentPropsWithRef<"button">, "children" | "title"> {
  location: GeoPoint;
  /** Text in the callout. */
  title?: string;
  /** Accessible name. The default is `title`. */
  label?: string;
  /** Custom callout content (replaces `title` visually). */
  children?: ReactNode;
}

function formatLocation(point: GeoPoint): string {
  const format = new Intl.NumberFormat(undefined, { maximumFractionDigits: 4, minimumFractionDigits: 4 });
  return `${format.format(point.latitude)}, ${format.format(point.longitude)}`;
}

/**
 * Use an accent-colored rectangle with the place name. The tip of the square pointer under its start edge marks
 * the place. The pins are buttons in reading order. They take focus, show a focus outline, and work with Enter or
 * Space. Pins out of view leave the tab order. If the map cannot draw, show the pins as a list of places.
 */
export function MapPin({
  location,
  title,
  label,
  children,
  className,
  style,
  ref,
  ...props
}: MapPinProps): ReactElement | null {
  const { map, status } = useMapContext("MapPin");
  const platform = useMetroPlatform();
  const pinRef = useRef<HTMLButtonElement>(null);
  const refs = useMemo(() => mergeRefs(pinRef, ref), [ref]);
  const { latitude, longitude } = location;

  useLayoutEffect(() => {
    if (!map) return;
    const place = (): void => {
      const pin = pinRef.current;
      if (!pin) return;
      const point = projectOverlayPoint(map, longitude, latitude);
      const canvas = map.getCanvas();
      const width = canvas.clientWidth;
      const visible = point.x < width && point.y > 0 && insideBox(point.x, point.y, width, canvas.clientHeight, 0);
      if (!visible && pin.ownerDocument.activeElement === pin) canvas.focus({ preventScroll: true });
      pin.style.translate = `${point.x}px ${point.y}px`;
      pin.toggleAttribute("data-offscreen", !visible);
      pin.inert = !visible;
    };
    place();
    map.on("move", place);
    map.on("resize", place);
    return () => {
      map.off("move", place);
      map.off("resize", place);
    };
  }, [map, latitude, longitude]);

  if (status === "loading") return null;
  const coordinates = formatLocation(location);
  const content = children ?? title;
  const hasContent = content !== undefined;
  const name = props["aria-label"] ?? label ?? title ?? (hasContent ? undefined : coordinates);

  if (status !== "ready") {
    // No drawable map: the pin becomes an entry in the list of places.
    return (
      <li className="metro-map-place">
        <button
          {...props}
          ref={ref}
          type="button"
          aria-label={props["aria-label"] ?? label}
          className={classes("metro-map-place-button metro-target", className)}
          style={style}
        >
          <span className="metro-map-place-title">{content ?? label ?? coordinates}</span>
          {(hasContent || label) && <span className="metro-map-place-location">{coordinates}</span>}
        </button>
      </li>
    );
  }

  return (
    <button
      {...props}
      ref={refs}
      type="button"
      aria-label={name}
      className={classes("metro-map-pin", `metro-map-pin--${platform}`, className)}
      style={style}
    >
      <span className="metro-map-pin-callout" dir="auto">
        {content}
      </span>
      <span className="metro-map-pin-pointer" aria-hidden="true" />
    </button>
  );
}
