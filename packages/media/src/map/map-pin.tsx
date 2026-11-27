import { classes, mergeRefs, useMetroPlatform } from "@nmnmcc/metro-core";
import { useLayoutEffect, useMemo, useRef } from "react";
import type { ComponentPropsWithRef, ReactElement, ReactNode } from "react";
import { useMapContext } from "./context.js";
import { insideBox } from "./geo.js";
import type { GeoPoint } from "./geo.js";

export interface MapPinProps extends Omit<ComponentPropsWithRef<"button">, "children" | "title"> {
  location: GeoPoint;
  /** Text in the callout. */
  title?: string;
  /** Accessible name. Defaults to `title`. */
  label?: string;
  /** Custom callout content (replaces `title` visually). */
  children?: ReactNode;
}

function formatLocation(point: GeoPoint, locale: string | undefined): string {
  const format = new Intl.NumberFormat(locale, { maximumFractionDigits: 4, minimumFractionDigits: 4 });
  return `${format.format(point.latitude)}, ${format.format(point.longitude)}`;
}

/**
 * A Metro pushpin: an accent rectangle callout with its title and a square pointer under its start edge whose
 * tip marks the location. Pins are buttons in reading order, so they take focus, show the focus outline and
 * activate with Enter or Space. Pins that leave the view are removed from the tab order. Without a drawable map
 * they appear as a list of places.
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
      const point = map.project([longitude, latitude]);
      const canvas = map.getCanvas();
      const visible = insideBox(point.x, point.y, canvas.clientWidth, canvas.clientHeight, 0);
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
  const name = label ?? title;

  if (status !== "ready") {
    // No drawable map: the pin becomes an entry in the list of places.
    return (
      <div role="listitem" className="metro-map-place">
        <button
          {...props}
          ref={ref}
          type="button"
          className={classes("metro-map-place-button metro-target", className)}
          style={style}
        >
          <span className="metro-map-place-title">{name ?? formatLocation(location, undefined)}</span>
          {name && <span className="metro-map-place-location">{formatLocation(location, undefined)}</span>}
        </button>
      </div>
    );
  }

  return (
    <button
      {...props}
      ref={refs}
      type="button"
      aria-label={name ?? formatLocation(location, undefined)}
      className={classes("metro-map-pin", `metro-map-pin--${platform}`, className)}
      style={style}
    >
      <span className="metro-map-pin-callout" dir="auto">
        {children ?? title}
      </span>
      <span className="metro-map-pin-pointer" aria-hidden="true" />
    </button>
  );
}
