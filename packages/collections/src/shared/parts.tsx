import { Icon } from "@nmnmcc/metro-core";
import { useCallback, useState } from "react";
import type { ReactElement } from "react";

/**
 * Desktop selection visuals of list and grid items: a 4 px accent border and a 40 × 40 accent triangle in the top
 * end corner carrying a white check mark. The check also serves as the cross-slide "selecting" icon and the
 * press-and-hold hint.
 */
export function SelectionCorner(): ReactElement {
  return (
    <>
      <span className="metro-selection-border" aria-hidden="true" />
      <span className="metro-selection-earmark" aria-hidden="true">
        <Icon name="check" className="metro-selection-glyph" />
      </span>
    </>
  );
}

/** Phone selection check box, shown by phone lists and grids in `multiple` or `extended` selection mode. */
export function SelectionCheck(): ReactElement {
  return (
    <span className="metro-selection-check" aria-hidden="true">
      <Icon name="check" />
    </span>
  );
}

/** Polite live region for collection changes (reorder, drag start and cancel). */
export function Announcer({ message }: { message: string }): ReactElement {
  return (
    <output className="metro-visually-hidden" aria-live="polite">
      {message}
    </output>
  );
}

/** Message state that re-announces identical text by alternating an invisible suffix. */
export function useAnnouncer(): [string, (message: string) => void] {
  const [message, setMessage] = useState("");
  const announce = useCallback((next: string) => {
    setMessage((previous) => (previous === next ? `${next}​` : next));
  }, []);
  return [message, announce];
}
