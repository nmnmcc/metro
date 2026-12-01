import { AppBarButton, PinTileFlyout, usePinnedTiles } from "@nmnmcc/metro";
import { useRef, useState } from "react";
import type { ReactElement, RefObject } from "react";

interface PinTarget {
  /** Tile id: letters, digits, '.', '_' or '-'. */
  id: string;
  name: string;
  /** The app path the tile opens. */
  path: string;
}

interface Pin {
  /** The Pin to Start command for the bottom app bar. */
  command: ReactElement;
  /** The confirmation flyout; render it outside the app bar. */
  flyout: ReactElement;
  /** Whether the flyout is open (keep the bar open meanwhile). */
  open: boolean;
}

function PinFlyout({
  target,
  anchor,
  open,
  onOpenChange,
  pinned,
}: {
  target: PinTarget;
  anchor: RefObject<HTMLButtonElement | null>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pinned: boolean;
}): ReactElement {
  return (
    <PinTileFlyout
      tile={{ id: target.id, name: target.name.slice(0, 256), arguments: target.path }}
      action={pinned ? "unpin" : "pin"}
      open={open}
      onOpenChange={onOpenChange}
      anchor={anchor}
      sizes={["medium", "wide"]}
    />
  );
}

/** Pin to Start (or Unpin from Start) for the bottom app bar, with its confirmation flyout above the button. */
export function usePin(target: PinTarget): Pin {
  const anchor = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const pinned = usePinnedTiles().some((tile) => tile.id === target.id);
  return {
    open,
    command: (
      <AppBarButton
        key="pin"
        ref={anchor}
        icon={pinned ? "unpin" : "pin"}
        label={pinned ? "Unpin from Start" : "Pin to Start"}
        keepOpen
        onClick={() => setOpen(!open)}
      />
    ),
    flyout: <PinFlyout target={target} anchor={anchor} open={open} onOpenChange={setOpen} pinned={pinned} />,
  };
}
