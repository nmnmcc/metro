import { useCallback } from "react";
import type { Ref, RefCallback, RefObject } from "react";

/** A callback ref that fills a local ref object and forwards the element to the caller's `ref` prop. */
export function useForwardedRef<T>(forwarded: Ref<T> | undefined, local: RefObject<T | null>): RefCallback<T> {
  return useCallback(
    (node: T | null) => {
      local.current = node;
      const cleanup = typeof forwarded === "function" ? forwarded(node) : undefined;
      if (forwarded && typeof forwarded !== "function") forwarded.current = node;
      return () => {
        local.current = null;
        if (typeof cleanup === "function") cleanup();
        else if (typeof forwarded === "function") forwarded(null);
        else if (forwarded) forwarded.current = null;
      };
    },
    [forwarded, local],
  );
}
