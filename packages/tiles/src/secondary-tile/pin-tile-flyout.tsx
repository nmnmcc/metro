import { Button, IconButton } from "@nmnmcc/metro-controls";
import { classes, mergeRefs, useEvent, useMetroPlatform } from "@nmnmcc/metro-core";
import { bindPopoverMotion, startPopoverMotion, useEnterTransition } from "@nmnmcc/metro-motion";
import { useEffect, useId, useLayoutEffect, useMemo, useReducer, useRef, useState } from "react";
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
  /** Sizes the user can pick from (desktop). Defaults to medium, the supplied size, and sizes with a logo. */
  sizes?: readonly TileSize[];
  store?: PinnedTileStore;
  /** Runs after the user confirms: `true` with the stored tile after pinning, `false` after unpinning. */
  onPinnedChange?: (pinned: boolean, tile: PinnedTile | undefined) => void;
  labels?: Partial<PinTileFlyoutLabels>;
}

/**
 * On desktop, the Popover API and CSS anchor positioning place the confirmation by the pin button. Preview the
 * tile, change its name or size, and choose "Pin to Start" or "Unpin from Start". Escape or an outside click
 * cancels and returns focus to the pin button. On phone, pinning and unpinning take effect at once.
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
  ref,
  ...props
}: PinTileFlyoutProps): ReactElement | null {
  const formFactor = useMetroPlatform();
  const descriptionId = useId();
  const labels = { ...defaultLabels, ...labelOverrides, sizes: { ...defaultLabels.sizes, ...labelOverrides?.sizes } };
  const [surface, setSurface] = useState<HTMLDivElement | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const confirm = useRef<HTMLButtonElement>(null);
  const surfaceRef = useMemo(() => mergeRefs<HTMLDivElement>(setSurface, ref), [ref]);
  const choices =
    sizes ??
    (["small", "medium", "wide", "large"] as const).filter(
      (size) => size === "medium" || size === tile.size || tile.logo?.[size] !== undefined,
    );
  const initialSize = tile.size !== undefined && choices.includes(tile.size) ? tile.size : (choices[0] ?? "medium");
  const [draft, setDraft] = useState({ open, tileId: tile.id, formFactor, name: tile.name, size: initialSize });
  if (open !== draft.open || (open && tile.id !== draft.tileId)) {
    setDraft(open ? { open, tileId: tile.id, formFactor, name: tile.name, size: initialSize } : { ...draft, open });
  }
  const name = draft.name;
  const size = choices.includes(draft.size) ? draft.size : initialSize;
  const bypassConfirmation = draft.formFactor === "phone";
  const committedOnPhone = useRef(false);
  const previousFocus = useRef<Element | null>(null);
  const restoreFocus = useRef<(() => void) | null>(null);
  const [, reconcileNativeDismissal] = useReducer((count: number) => count + 1, 0);

  const commit = useEvent((nextName: string, nextSize: TileSize) => {
    if (action === "pin") {
      const pinned = store.pin({ ...tile, name: nextName.trim() || tile.name, size: nextSize });
      onPinnedChange?.(true, pinned);
    } else {
      store.unpin(tile.id);
      // oxlint-disable-next-line unicorn/no-useless-undefined -- Unpinning reports an absent tile as the second argument.
      onPinnedChange?.(false, undefined);
    }
    onOpenChange(false);
  });

  useEffect(() => {
    if (!open) {
      committedOnPhone.current = false;
    } else if (bypassConfirmation && !committedOnPhone.current) {
      // An open request is one operation, including when React re-runs the mounting effect.
      committedOnPhone.current = true;
      commit(tile.name, tile.size ?? "medium");
    }
  }, [open, bypassConfirmation, commit, tile.name, tile.size]);

  const animateEnter = useEnterTransition(open);
  const play = useEvent((element: HTMLElement, opening: boolean) => {
    const document = element.ownerDocument;
    if (opening) {
      previousFocus.current = document.activeElement;
      restoreFocus.current = null;
    } else if (element.contains(document.activeElement)) {
      const previous = previousFocus.current;
      restoreFocus.current = () => {
        const active = document.activeElement;
        if (active === document.body || active === previous || element.contains(active)) {
          const target = anchor?.current;
          if (target?.isConnected) target.focus({ preventScroll: true });
          else if (previous instanceof HTMLElement) previous.focus({ preventScroll: true });
        }
      };
    }
    if (opening && !animateEnter) return;
    return startPopoverMotion(element, opening, { from: "0 3.125rem" });
  });
  const onToggle = useEvent((shown: boolean) => {
    if (shown) return;
    restoreFocus.current?.();
    restoreFocus.current = null;
    if (!open) return;
    // A native light dismiss can happen before the controlled owner accepts it.
    onOpenChange(false);
    reconcileNativeDismissal();
  });
  useLayoutEffect(() => {
    if (!surface) return;
    return bindPopoverMotion(surface, {
      play: (opening) => play(surface, opening),
      onToggle,
    });
  }, [surface, onToggle, play]);

  // A desktop edit stays open if the host changes the device layout mid-session.
  useLayoutEffect(() => {
    if (!surface) return;
    const target = anchor?.current ?? null;
    if (open && !surface.matches(":popover-open")) {
      surface.toggleAttribute("data-anchored", target !== null);
      surface.showPopover(target ? { source: target } : {});
      const initialFocus = action === "pin" ? field.current : confirm.current;
      initialFocus?.focus({ preventScroll: true });
      initialFocus?.scrollIntoView({ block: "nearest", inline: "nearest" });
    } else if (!open && surface.matches(":popover-open")) {
      surface.hidePopover();
    }
  });

  if (bypassConfirmation) return null;
  const index = Math.max(0, choices.indexOf(size));
  const title = action === "pin" ? labels.pin : labels.unpin;
  const preview = action === "unpin" && open ? (store.get(tile.id) ?? tile) : tile;
  return (
    <div
      {...props}
      ref={surfaceRef}
      popover="auto"
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- The native popover owns this nonmodal surface.
      role="dialog"
      aria-label={title}
      aria-describedby={props["aria-describedby"] ?? (action === "unpin" ? descriptionId : undefined)}
      className={classes("metro-pin-flyout", className)}
    >
      {action === "unpin" && (
        <span id={descriptionId} className="metro-visually-hidden">
          {preview.name}
        </span>
      )}
      <div className="metro-pin-flyout-preview" inert>
        <LiveTile
          name={action === "pin" ? name.trim() || tile.name : preview.name}
          size={action === "pin" ? size : (preview.size ?? "medium")}
          {...(preview.logo ? { logo: preview.logo } : {})}
          {...(preview.brandLogo ? { brandLogo: preview.brandLogo } : {})}
          {...(preview.background ? { background: preview.background } : {})}
          showName={preview.showName ?? true}
          tilt={false}
          className="metro-pin-flyout-tile"
        />
      </div>
      {action === "pin" && choices.length > 1 && (
        <div className="metro-pin-flyout-sizes">
          <IconButton
            icon="previous"
            label={labels.previousSize}
            aria-disabled={index === 0}
            onClick={() => {
              const previous = choices[index - 1];
              if (previous) setDraft({ ...draft, size: previous });
            }}
          />
          <span className="metro-type--caption" aria-live="polite">
            {labels.sizes[size]}
          </span>
          <IconButton
            icon="next"
            label={labels.nextSize}
            aria-disabled={index === choices.length - 1}
            onClick={() => {
              const next = choices[index + 1];
              if (next) setDraft({ ...draft, size: next });
            }}
          />
        </div>
      )}
      <form
        className="metro-pin-flyout-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (open && surface?.matches(":popover-open")) commit(name, size);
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
              onChange={(event) => setDraft({ ...draft, name: event.target.value })}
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
