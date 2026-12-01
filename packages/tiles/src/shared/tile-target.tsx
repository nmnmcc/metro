import { mergeRefs } from "@nmnmcc/metro-core";
import { useTilt } from "@nmnmcc/metro-motion";
import { createElement, useMemo } from "react";
import type { ComponentPropsWithRef, ReactElement } from "react";

/** The target's props: the link's props, `data-*` state attributes, and press tilt. */
export type TileTargetProps = ComponentPropsWithRef<"a"> & {
  readonly [attribute: `data-${string}`]: string | number | undefined;
  /** Tilt toward the press point (default `true`). */
  readonly tilt?: boolean;
};

/**
 * A tile's single target: a link when it has an `href`, otherwise a button, tilting toward the press point. Tiles
 * take the link's props either way; `createElement` picks the element at run time, so no cast is needed.
 */
export function TileTarget({ tilt = true, ref: forwardedRef, ...props }: TileTargetProps): ReactElement {
  const attachTilt = useTilt<HTMLElement>({ disabled: !tilt });
  // oxlint-disable-next-line react/refs -- merges ref callbacks for `createElement`; nothing reads `.current` here
  const attach = useMemo(() => mergeRefs<HTMLElement>(attachTilt, forwardedRef), [attachTilt, forwardedRef]);
  return props.href === undefined
    ? createElement("button", { ...props, ref: attach, type: "button" })
    : createElement("a", { ...props, ref: attach });
}
