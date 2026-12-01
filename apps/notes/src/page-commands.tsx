import { Icon } from "@nmnmcc/metro-core";
import type { MetroStyle } from "@nmnmcc/metro-core";
import { AppBar, AppBarButton, AppBarSeparator, AppBarToggleButton } from "@nmnmcc/metro-shell";
import type { ReactElement, RefObject } from "react";

import { Glyph } from "./glyphs.js";
import type { NotePage } from "./model.js";
import { highlightColors, penColors, penWidths } from "./model.js";
import type { InkRingActions } from "./rings.js";

export interface PageCommandsProps {
  readonly page: NotePage;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly canvasRef: RefObject<HTMLElement | null>;
  readonly ink: InkRingActions;
  readonly canRedo: boolean;
  readonly redo: () => void;
  readonly onDraw: (on: boolean) => void;
  readonly onPicture: () => void;
  readonly onTable: () => void;
  readonly onPin: () => void;
  readonly onDelete: () => void;
  readonly onNewPage: () => void;
}

function cycle<T>(list: readonly T[], value: T): T {
  return list[(list.indexOf(value) + 1) % list.length] ?? value;
}

/** The bottom app bar: history at the start; drawing, inserting, pinning and deleting at the end; New page last. */
export function PageCommands({
  page,
  open,
  onOpenChange,
  canvasRef,
  ink,
  canRedo,
  redo,
  onDraw,
  onPicture,
  onTable,
  onPin,
  onDelete,
  onNewPage,
}: PageCommandsProps): ReactElement {
  const drawing = ink.tool !== "type";
  const marker = ink.tool === "highlighter";
  const markers = highlightColors.filter((swatch) => swatch.value !== "transparent").map((swatch) => swatch.value);
  const color = marker ? ink.highlighterColor : ink.penColor;
  const swatch: MetroStyle = { "--swatch": color };
  const colorName = [...penColors, ...highlightColors].find((entry) => entry.value === color)?.name ?? "";

  const start = drawing ? (
    <>
      <AppBarButton icon={<Icon name="undo" />} label="Undo" disabled={!ink.canUndo} keepOpen onClick={ink.undo} />
      <AppBarToggleButton
        icon={<Icon name="pen" />}
        label="Pen"
        checked={ink.tool === "pen"}
        onCheckedChange={() => ink.onTool("pen")}
      />
      <AppBarToggleButton
        icon={<Icon name="highlighter" />}
        label="Highlighter"
        checked={marker}
        onCheckedChange={() => ink.onTool("highlighter")}
      />
      <AppBarToggleButton
        icon={<Icon name="eraser" />}
        label="Eraser"
        checked={ink.tool === "eraser"}
        onCheckedChange={() => ink.onTool("eraser")}
      />
      <AppBarButton
        icon={
          <span className="bar-swatch" style={swatch}>
            <Icon name="font-color" />
          </span>
        }
        label={`Color: ${colorName}`}
        keepOpen
        onClick={() => {
          if (marker) ink.onHighlighterColor(cycle(markers, ink.highlighterColor));
          else
            ink.onPenColor(
              cycle(
                penColors.map((entry) => entry.value),
                ink.penColor,
              ),
            );
        }}
      />
      <AppBarButton
        icon={<Glyph name="weight" />}
        label={`Thickness: ${ink.width}`}
        keepOpen
        onClick={() => ink.onWidth(cycle(penWidths, ink.width))}
      />
    </>
  ) : (
    <>
      <AppBarButton icon={<Icon name="undo" />} label="Undo" disabled={!ink.canUndo} keepOpen onClick={ink.undo} />
      <AppBarButton icon={<Icon name="redo" />} label="Redo" disabled={!canRedo} keepOpen onClick={redo} />
    </>
  );

  return (
    <AppBar
      label="Page commands"
      triggerLabel="Show page commands"
      moreLabel="More page commands"
      closeLabel="Close page commands"
      triggerClassName="notes-bar-trigger"
      open={open}
      onOpenChange={onOpenChange}
      canvasRef={canvasRef}
      minimized
      start={start}
      create={<AppBarButton icon="add" label="New page" onClick={onNewPage} />}
    >
      <AppBarToggleButton icon={<Icon name="pen" />} label="Draw" checked={drawing} onCheckedChange={onDraw} />
      <AppBarButton icon="image" label="Picture" aria-haspopup="dialog" onClick={onPicture} />
      <AppBarButton icon={<Icon name="table" />} label="Table" onClick={onTable} />
      <AppBarSeparator />
      <AppBarToggleButton icon="pin" label="Pin to Start" checked={page.pinned} onCheckedChange={onPin} />
      <AppBarButton icon="delete" label="Delete page" aria-haspopup="dialog" onClick={onDelete} />
    </AppBar>
  );
}
