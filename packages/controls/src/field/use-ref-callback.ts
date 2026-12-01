import { mergeRefs } from "@nmnmcc/metro-core";
import { useMemo } from "react";
import type { Ref, RefCallback, RefObject } from "react";

/**
 * A stable callback ref that fills a local ref object and forwards the element to the caller's `ref` prop. It
 * changes only when the caller passes a different `ref`.
 */
export function useForwardedRef<T>(forwarded: Ref<T> | undefined, local: RefObject<T | null>): RefCallback<T> {
  return useMemo(() => mergeRefs(local, forwarded), [forwarded, local]);
}
