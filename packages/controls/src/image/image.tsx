import { classes } from "@nmnmcc/metro-core";
import { curves, durations, startMotion, useMotionChange } from "@nmnmcc/metro-motion";
import { useLayoutEffect, useRef, useState } from "react";
import type { ComponentPropsWithRef, ReactElement, ReactNode } from "react";

import { useForwardedRef } from "../field/use-ref-callback.js";

export interface ImageProps extends Omit<ComponentPropsWithRef<"img">, "alt" | "children"> {
  /**
   * Describe an image that gives information. Pass `""` for a decorative image to leave it out of the reading
   * order.
   */
  alt: string;
  /**
   * How the picture fills its box (CSS `object-fit`): `contain` (default) shows all of it, `cover` fills the box
   * and crops, `fill` stretches, `none` keeps its natural size.
   */
  fit?: "contain" | "cover" | "fill" | "none";
  /** Shown on the placeholder surface when loading fails. The default is the image description. */
  fallback?: ReactNode;
  /** Class name for the outer box. `className` applies to the `<img>`. */
  frameClassName?: string;
}

function imageDimension(value: string | number | undefined): number | undefined {
  const dimension = Number(value);
  if (value === "" || !Number.isFinite(dimension) || dimension < 0) return undefined;
  return dimension;
}

/**
 * Metro image: a picture on a flat placeholder surface that fades in once it has loaded, and keeps the surface
 * with an optional fallback when it fails. `onLoad` and `onError` are the native events.
 */
export function Image({
  alt,
  fit = "contain",
  onLoad,
  onError,
  fallback,
  className,
  frameClassName,
  src,
  srcSet,
  style,
  hidden,
  ref,
  ...props
}: ImageProps): ReactElement {
  const hasSource = Boolean(src) || Boolean(srcSet);
  const [state, setState] = useState<"loading" | "loaded" | "failed">(hasSource ? "loading" : "failed");
  const [shownSource, setShownSource] = useState({ src, srcSet });
  // A new source starts over (state adjusted during render, so the old picture never shows as the new one).
  if (shownSource.src !== src || shownSource.srcSet !== srcSet) {
    setShownSource({ src, srcSet });
    setState(hasSource ? "loading" : "failed");
  }
  const image = useRef<HTMLImageElement>(null);
  const attach = useForwardedRef(ref, image);
  useLayoutEffect(() => {
    // An image in server-rendered markup can settle before React attaches its native events.
    const element = image.current;
    if (element?.complete && element.currentSrc) setState(element.naturalWidth > 0 ? "loaded" : "failed");
  }, []);
  useMotionChange(image, state, (element, next) => {
    if (next !== "loaded") return;
    return startMotion(element, [{ opacity: 0 }, { opacity: 1 }], {
      duration: durations.standard,
      easing: curves.decelerate,
    });
  });

  const showFallback = state === "failed" && (fallback !== undefined || alt !== "");
  const frameStyle = {
    inlineSize: imageDimension(props.width),
    blockSize: imageDimension(props.height),
    ...style,
  };
  return (
    <span
      className={classes("metro-image", frameClassName)}
      data-fit={fit}
      data-state={state}
      style={frameStyle}
      hidden={hidden}
    >
      {showFallback && (
        <span
          className="metro-image-fallback"
          {...(alt === "" ? { "aria-hidden": true } : { role: "img", "aria-label": alt })}
        >
          {fallback === undefined ? alt : fallback}
        </span>
      )}
      <img
        {...props}
        ref={attach}
        src={src}
        srcSet={srcSet}
        alt={alt}
        hidden={showFallback ? true : undefined}
        className={classes("metro-image-element", className)}
        onLoad={(event) => {
          setState("loaded");
          onLoad?.(event);
        }}
        onError={(event) => {
          setState("failed");
          onError?.(event);
        }}
      />
    </span>
  );
}
