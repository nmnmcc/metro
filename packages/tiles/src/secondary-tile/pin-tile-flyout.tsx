import { Button, IconButton } from "@nmnmcc/metro-controls";
import { classes, useEvent, useMetroPlatform } from "@nmnmcc/metro-core";
import { bindPopoverMotion, startPopoverMotion, useEnterTransition } from "@nmnmcc/metro-motion";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { ComponentPropsWithRef, ReactElement, RefObject } from "react";
import type { TileSize } from "../content/tile-content.js";
import { LiveTile } from "../live-tile/live-tile.js";
import { pinnedTiles } from "./pinned-tiles.js";
import type { PinnedTile, PinnedTileInput, PinnedTileStore } from "./pinned-tiles.js";

export interface PinTileFlyoutLabels {
  pin: string;
  unpin: string;
  name: string;
  previousSize: string;
  nextSize: string;
  sizes: Readonly<Record<TileSize, string>>;
}

const defaultLabels: PinTileFlyoutLabels = {
  pin: "Pin to Start",
  unpin: "Unpin from Start",
  name: "Tile name",
  previousSize: "Previous size",
  nextSize: "Next size",
  sizes: { small: "Small", medium: "Medium", wide: "Wide", large: "Large" },
};

export interface PinTileFlyoutProps extends Omit<ComponentPropsWithRef<"div">, "children" | "popover"> {
  /** The tile to pin (or, with `action="unpin"`, the tile to unpin). */
  tile: PinnedTileInput;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Default `pin`. */
  action?: "pin" | "unpin";
  /** The button that opened the flyout: the flyout attaches to it and focus returns to it. */
  anchor?: RefObject<HTMLElement | null>;
  /** Sizes the user can pick from (desktop). Default: medium, plus every size the tile has a logo for. */
  sizes?: readonly TileSize[];
  store?: PinnedTileStore;
  /** Called after the user confirms: `true` with the stored tile after pinning, `false` after unpinning. */
  onPinnedChange?: (pinned: boolean, tile: PinnedTile | undefined) => void;
  labels?: Partial<PinTileFlyoutLabels>;
}

/**
 * Pin to Start confirmation. On the desktop a light-dismiss flyout attached to the pin button (Popover API with
 * CSS anchor positioning) previews the tile, lets the user rename it and pick its size, and pins it with
 * "Pin to Start" ("Unpin from Start" to remove it); Escape or a click outside cancels and focus returns to the
 * button. On the phone, pinning and unpinning happen at once, without a confirmation.
 */
export function PinTileFlyout({
  tile,
  open,
  onOpenChange,
  action = "pin",
  anchor,
  sizes,
  store = pinnedTiles,
  onPinnedChange,
  labels: labelOverrides,
  className,
  style,
  ...props
}: PinTileFlyoutProps): ReactElement | null {
  const formFactor = useMetroPlatform();
  const labels = { ...defaultLabels, ...labelOverrides, sizes: { ...defaultLabels.sizes, ...labelOverrides?.sizes } };
  const popover = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const confirm = useRef<HTMLButtonElement>(null);
  const anchorName = `--metro-pin-${useId().replace(/[^a-zA-Z0-9-]/g, "")}`;
  const choices =
    sizes ??
    (["small", "medium", "wide", "large"] as const).filter(
      (size) => size === "medium" || tile.logo?.[size] !== undefined,
    );
  const [name, setName] = useState(tile.name);
  const [size, setSize] = useState<TileSize>(
    tile.size && choices.includes(tile.size) ? tile.size : (choices[0] ?? "medium"),
  );
  const latest = useRef({ onOpenChange, onPinnedChange });
  latest.current = { onOpenChange, onPinnedChange };

  const commit = (): void => {
    if (action === "pin") {
      const pinned = store.pin({ ...tile, name: name.trim() || tile.name, size });
      latest.current.onPinnedChange?.(true, pinned);
    } else {
      store.unpin(tile.id);
      latest.current.onPinnedChange?.(false, undefined);
    }
    latest.current.onOpenChange(false);
  };

  // Reset the form each time the flyout opens.
  useLayoutEffect(() => {
    if (!open) return;
    setName(tile.name);
    setSize(tile.size && choices.includes(tile.size) ? tile.size : (choices[0] ?? "medium"));
    // biome-ignore lint/correctness/useExhaustiveDependencies: reset only when opening
  }, [open]);

  // Phone: no confirmation.
  // biome-ignore lint/correctness/useExhaustiveDependencies: run once per opening
  useEffect(() => {
    if (open && formFactor === "phone") commit();
  }, [open, formFactor]);

  const animateEnter = useEnterTransition(open);
  const play = useEvent((element: HTMLElement, opening: boolean) =>
    opening && !animateEnter ? undefined : startPopoverMotion(element, opening, { from: "0 0.75rem" }),
  );
  const onToggle = useEvent((element: HTMLElement, shown: boolean) => {
    if (shown) return;
    onOpenChange(false);
    const target = anchor?.current;
    if (target && (document.activeElement === document.body || element.contains(document.activeElement))) target.focus();
  });
  useLayoutEffect(() => {
    const element = popover.current;
    if (!element || formFactor === "phone") return;
    return bindPopoverMotion(element, {
      play: (opening) => play(element, opening),
      onToggle: (shown) => onToggle(element, shown),
    });
  }, [formFactor, onToggle, play]);

  // Desktop: show as a popover attached to the anchor; return focus on close.
  useLayoutEffect(() => {
    const element = popover.current;
    if (!element || formFactor === "phone") return;
    const target = anchor?.current ?? null;
    target?.style.setProperty("anchor-name", anchorName);
    if (open && !element.matches(":popover-open")) {
      element.showPopover(target ? { source: target } : undefined);
      (action === "pin" ? field.current : confirm.current)?.focus();
    } else if (!open && element.matches(":popover-open")) {
      element.hidePopover();
    }
    return () => {
      target?.style.removeProperty("anchor-name");
    };
  }, [open, formFactor, anchor, anchorName, action]);

  if (formFactor === "phone") return null;
  const index = Math.max(0, choices.indexOf(size));
  const title = action === "pin" ? labels.pin : labels.unpin;
  return (
    <div
      {...props}
      ref={popover}
      popover="auto"
      role="dialog"
      aria-label={title}
      style={{ ...style, positionAnchor: anchor ? anchorName : undefined } as never}
      data-anchored={anchor ? "" : undefined}
      className={classes("metro-pin-flyout", className)}
    >
      <div className="metro-pin-flyout-preview" inert>
        <LiveTile
          name={action === "pin" ? name.trim() || tile.name : tile.name}
          size={size}
          {...(tile.logo ? { logo: tile.logo } : {})}
          {...(tile.brandLogo ? { brandLogo: tile.brandLogo } : {})}
          {...(tile.background ? { background: tile.background } : {})}
          showName={tile.showName ?? true}
          tilt={false}
          className="metro-pin-flyout-tile"
        />
      </div>
      {action === "pin" && choices.length > 1 && (
        <div className="metro-pin-flyout-sizes">
          <IconButton
            icon="previous"
            label={labels.previousSize}
            disabled={index === 0}
            onClick={() => setSize(choices[index - 1] as TileSize)}
          />
          <span className="metro-type--caption" aria-live="polite">
            {labels.sizes[size]}
          </span>
          <IconButton
            icon="next"
            label={labels.nextSize}
            disabled={index === choices.length - 1}
            onClick={() => setSize(choices[index + 1] as TileSize)}
          />
        </div>
      )}
      <form
        className="metro-pin-flyout-form"
        onSubmit={(event) => {
          event.preventDefault();
          commit();
        }}
      >
        {action === "pin" && (
          <label className="metro-pin-flyout-field">
            <span className="metro-type--caption">{labels.name}</span>
            <input
              ref={field}
              className="metro-target metro-pin-flyout-input"
              value={name}
              maxLength={256}
              required
              onChange={(event) => setName(event.target.value)}
            />
          </label>
        )}
        <Button ref={confirm} type="submit" variant="accent">
          {title}
        </Button>
      </form>
    </div>
  );
}
