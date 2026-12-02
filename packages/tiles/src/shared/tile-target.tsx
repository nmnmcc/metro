import { mergeRefs } from "@nmnmcc/metro-core";
import { useTilt } from "@nmnmcc/metro-motion";
import { createElement, useMemo } from "react";
import type { ComponentPropsWithRef, MouseEvent, ReactElement } from "react";

/** The target's props: the link's props, `data-*` state attributes, and press tilt. */
export type TileTargetProps = ComponentPropsWithRef<"a"> & {
  readonly [attribute: `data-${string}`]: string | number | undefined;
  /** Tilt toward the press point (default `true`). */
  readonly tilt?: boolean;
};

function preventActivation(event: MouseEvent<HTMLElement>): void {
  event.preventDefault();
  event.stopPropagation();
}

/**
 * A tile's single target: a link when it has an `href`, otherwise a button, tilting toward the press point. Tiles
 * take the link's props either way; `createElement` picks the element at run time, so no cast is needed.
 */
export function TileTarget({
  tilt = true,
  ref: forwardedRef,
  "aria-disabled": ariaDisabled,
  href,
  role,
  onClickCapture,
  onAuxClickCapture,
  ...props
}: TileTargetProps): ReactElement {
  const disabled = ariaDisabled === true || ariaDisabled === "true";
  const attachTilt = useTilt<HTMLElement>({ disabled: !tilt || disabled });
  // oxlint-disable-next-line react/refs -- merges ref callbacks for `createElement`; nothing reads `.current` here
  const attach = useMemo(() => mergeRefs<HTMLElement>(attachTilt, forwardedRef), [attachTilt, forwardedRef]);
  const target = {
    ...props,
    ref: attach,
    role,
    "aria-disabled": ariaDisabled,
    onClickCapture: disabled ? preventActivation : onClickCapture,
    onAuxClickCapture: disabled ? preventActivation : onAuxClickCapture,
  };
  return href === undefined
    ? createElement("button", { ...target, disabled, type: "button" })
    : createElement("a", {
        ...target,
        href: disabled ? undefined : href,
        role: role ?? (disabled ? "link" : undefined),
      });
}
