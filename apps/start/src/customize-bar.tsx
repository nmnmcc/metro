import { AppBar, AppBarButton, Menu, MenuCheckboxItem } from "@nmnmcc/metro";
import type { PopoverTriggerProps, TileSize } from "@nmnmcc/metro";
import type { ReactElement, RefObject } from "react";

import { entryOf } from "./catalog.js";
import { hasLiveContent } from "./live.js";
import { resize, setLive, unpin, useStart } from "./store.js";

const sizeNames: Readonly<Record<TileSize, string>> = {
  large: "Large",
  wide: "Wide",
  medium: "Medium",
  small: "Small",
};
const order: readonly TileSize[] = ["large", "wide", "medium", "small"];

function resizeTrigger(props: PopoverTriggerProps): ReactElement {
  return <AppBarButton {...props} icon="full-screen" label="Resize" keepOpen />;
}

export interface CustomizeBarProps {
  readonly selected: readonly string[];
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly customizing: boolean;
  readonly onCustomize: () => void;
  readonly onClear: () => void;
  readonly canvasRef: RefObject<HTMLElement | null>;
}

/** Start's bottom app bar: commands for the selected tiles at the start edge, Customize at the end. */
export function CustomizeBar({
  selected,
  open,
  onOpenChange,
  customizing,
  onCustomize,
  onClear,
  canvasRef,
}: CustomizeBarProps): ReactElement {
  const { groups, quiet } = useStart();
  const tiles = groups.flatMap((group) => group.tiles);
  const [only] = selected.length === 1 ? selected : [];
  const single = only ? tiles.find((tile) => tile.id === only) : undefined;
  const liveOnes = selected.filter(hasLiveContent);
  const anyLive = liveOnes.some((id) => !quiet.includes(id));
  return (
    <AppBar
      label="Start commands"
      open={open}
      onOpenChange={onOpenChange}
      sticky={selected.length > 0}
      canvasRef={canvasRef}
      focusOnOpen={selected.length === 0}
      status={selected.length > 0 ? `${selected.length} selected` : undefined}
      start={
        selected.length > 0 && (
          <>
            <AppBarButton
              icon="unpin"
              label="Unpin from Start"
              onClick={() => {
                unpin(selected);
                onClear();
              }}
            />
            {single && (
              <Menu trigger={resizeTrigger}>
                {order
                  .filter((size) => entryOf(single.id).sizes.includes(size))
                  .map((size) => (
                    <MenuCheckboxItem
                      key={size}
                      checked={single.size === size}
                      onCheckedChange={() => resize(single.id, size)}
                    >
                      {sizeNames[size]}
                    </MenuCheckboxItem>
                  ))}
              </Menu>
            )}
            {liveOnes.length > 0 && (
              <AppBarButton
                icon={anyLive ? "hide" : "reveal"}
                label={anyLive ? "Turn live tile off" : "Turn live tile on"}
                keepOpen
                onClick={() => setLive(liveOnes, !anyLive)}
              />
            )}
            <AppBarButton icon="close" label="Clear selection" onClick={onClear} />
          </>
        )
      }
    >
      <AppBarButton
        icon={customizing ? "check" : "edit"}
        label={customizing ? "Done" : "Customize"}
        keepOpen
        onClick={onCustomize}
      />
    </AppBar>
  );
}
