import { Flyout, Icon, IconButton, Slider, Tooltip } from "@nmnmcc/metro";
import type { MetroStyle } from "@nmnmcc/metro";
import { useRef, useState } from "react";
import type { CSSProperties, PointerEvent as ReactPointerEvent, ReactElement, RefObject } from "react";

import { mixPaint, rgbToHex } from "./engine/color.js";
import type { Dab, Rgb } from "./engine/color.js";
import { brushRadius } from "./engine/engine.js";
import type { EngineStatus, ToolId } from "./engine/engine.js";
import { DryerIcon, ToolArt } from "./icons.js";
import { paints, tool as toolOf, toolInfo } from "./palette.js";

export interface PaletteState {
  readonly tool: ToolId;
  readonly size: number;
  readonly color: Rgb;
  /** The well the color came from: a paint id, `mix`, or `null` for a color picked up elsewhere. */
  readonly source: string | null;
  readonly dabs: readonly Dab[];
}

export interface PaletteProps {
  readonly state: PaletteState;
  readonly status: EngineStatus;
  readonly compact: boolean;
  readonly onTool: (tool: ToolId) => void;
  readonly onSize: (size: number) => void;
  readonly onColor: (color: Rgb, source: string | null) => void;
  readonly onMix: (dabs: readonly Dab[]) => void;
  readonly onDry: () => void;
  readonly onUndo: () => void;
}

function wellStyle(color: Rgb): MetroStyle {
  return Object.fromEntries([["--paint-well", rgbToHex(color)]]);
}

function DryButton({ status, onDry }: { status: EngineStatus; onDry: () => void }): ReactElement {
  const wet = status.wet > 0;
  const state = status.drying ? "Drying" : wet ? "Wet" : "Dry";
  const circumference = 2 * Math.PI * 21;
  return (
    <Tooltip
      content={wet ? "Dry the painting (D)" : "The paint is dry"}
      trigger={
        <button
          type="button"
          className="paint-dry metro-press"
          aria-label={`Dry the painting. The paint is ${state.toLowerCase()}.`}
          aria-disabled={!wet || undefined}
          data-wet={wet || undefined}
          data-drying={status.drying || undefined}
          onClick={() => {
            if (wet) onDry();
          }}
        >
          <svg className="paint-dry-ring" viewBox="0 0 48 48" aria-hidden="true">
            <circle cx="24" cy="24" r="21" className="paint-dry-track" />
            <circle
              cx="24"
              cy="24"
              r="21"
              className="paint-dry-level"
              strokeDasharray={`${(status.wet * circumference).toFixed(1)} ${circumference.toFixed(1)}`}
            />
          </svg>
          <span className="paint-dry-glyph">
            <DryerIcon />
          </span>
          <span className="paint-dry-label" aria-hidden="true">
            {state}
          </span>
        </button>
      }
    />
  );
}

function ToolTray({ tool, color, onTool }: { tool: ToolId; color: Rgb; onTool: (tool: ToolId) => void }): ReactElement {
  const paint = rgbToHex(color);
  return (
    <ul className="paint-tray" aria-label="Brushes">
      {toolInfo.map((info) => (
        <li key={info.id}>
          <Tooltip
            content={`${info.name} (${info.key})`}
            trigger={
              <button
                type="button"
                className="paint-tool"
                aria-label={info.name}
                aria-pressed={info.id === tool}
                onClick={() => onTool(info.id)}
              >
                <ToolArt tool={info.id} paint={paint} />
              </button>
            }
          />
        </li>
      ))}
    </ul>
  );
}

function SizeControl({
  tool,
  size,
  color,
  onSize,
}: {
  tool: ToolId;
  size: number;
  color: Rgb;
  onSize: (size: number) => void;
}): ReactElement {
  const radius = brushRadius(size);
  const shown = Math.max(3, Math.min(44, radius * 0.9));
  const style: CSSProperties = { inlineSize: `${shown}px`, blockSize: `${shown}px`, backgroundColor: rgbToHex(color) };
  return (
    <div className="paint-size">
      <span className="paint-size-preview" aria-hidden="true">
        <span style={tool === "eraser" || tool === "knife" ? { ...style, backgroundColor: "transparent" } : style} />
      </span>
      <Slider
        className="paint-size-slider"
        aria-label="Brush size"
        min={1}
        max={100}
        value={size}
        onValueChange={onSize}
        formatValue={(value) => `${Math.round(brushRadius(value) * 2)} px`}
      />
    </div>
  );
}

interface DragState {
  readonly color: Rgb;
  readonly x: number;
  readonly y: number;
}

function Wells({
  state,
  mixer,
  onColor,
  onAddDab,
}: {
  state: PaletteState;
  mixer: RefObject<HTMLElement | null>;
  onColor: (color: Rgb, source: string) => void;
  onAddDab: (color: Rgb) => void;
}): ReactElement {
  const [drag, setDrag] = useState<DragState | null>(null);
  const start = useRef<{ id: number; x: number; y: number; moved: boolean } | null>(null);
  const dropped = useRef(false);
  const cancel = (pointerId: number): void => {
    if (start.current?.id !== pointerId) return;
    start.current = null;
    setDrag(null);
  };
  const overMixer = (x: number, y: number): boolean => {
    const box = mixer.current?.getBoundingClientRect();
    return box !== undefined && x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
  };
  return (
    <>
      <ul className="paint-wells" aria-label="Paints">
        {paints.map((entry) => (
          <li key={entry.id}>
            <button
              type="button"
              className="paint-well"
              aria-label={entry.name}
              aria-pressed={state.source === entry.id}
              title={entry.name}
              style={wellStyle(entry.color)}
              onPointerDown={(event: ReactPointerEvent<HTMLButtonElement>) => {
                if (event.button !== 0 || !event.isPrimary || start.current) return;
                dropped.current = false;
                start.current = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
                event.currentTarget.setPointerCapture(event.pointerId);
              }}
              onPointerMove={(event) => {
                const origin = start.current;
                if (!origin || origin.id !== event.pointerId) return;
                origin.moved ||= Math.hypot(event.clientX - origin.x, event.clientY - origin.y) > 8;
                if (origin.moved) setDrag({ color: entry.color, x: event.clientX, y: event.clientY });
              }}
              onPointerUp={(event) => {
                const origin = start.current;
                if (!origin || origin.id !== event.pointerId) return;
                dropped.current = origin.moved;
                cancel(event.pointerId);
                if (origin.moved && overMixer(event.clientX, event.clientY)) onAddDab(entry.color);
              }}
              onPointerCancel={(event) => cancel(event.pointerId)}
              onLostPointerCapture={(event) => cancel(event.pointerId)}
              onClick={(event) => {
                if (event.detail > 0 && dropped.current) {
                  dropped.current = false;
                  return;
                }
                onColor(entry.color, entry.id);
              }}
            />
          </li>
        ))}
      </ul>
      {drag && (
        <span
          className="paint-drag-dab"
          aria-hidden="true"
          data-over={overMixer(drag.x, drag.y) || undefined}
          style={{ ...wellStyle(drag.color), translate: `${drag.x}px ${drag.y}px` }}
        />
      )}
    </>
  );
}

function Mixer({
  state,
  mixer,
  onColor,
  onAddDab,
  onMix,
}: {
  state: PaletteState;
  mixer: RefObject<HTMLDivElement | null>;
  onColor: (color: Rgb, source: string) => void;
  onAddDab: (color: Rgb) => void;
  onMix: (dabs: readonly Dab[]) => void;
}): ReactElement {
  const mixed = mixPaint(state.dabs);
  const dabs = state.dabs.slice(-8);
  return (
    <div className="paint-mixer" ref={mixer} data-empty={!mixed || undefined}>
      <button
        type="button"
        className="paint-mix"
        aria-label={mixed ? "Use the mixed color" : "Mixing palette. Drag paint here or add the current color to mix."}
        aria-pressed={state.source === "mix"}
        disabled={!mixed}
        onClick={() => {
          if (mixed) onColor(mixed, "mix");
        }}
      >
        <svg viewBox="0 0 100 64" aria-hidden="true" className="paint-mix-art">
          {dabs.map((dab, index) => {
            const angle = (index / Math.max(dabs.length, 1)) * Math.PI * 2 - Math.PI / 2;
            return (
              <ellipse
                key={dab.id}
                cx={50 + Math.cos(angle) * 34}
                cy={32 + Math.sin(angle) * 20}
                rx={9}
                ry={7}
                fill={rgbToHex(dab.color)}
              />
            );
          })}
          {mixed && (
            <path d="M50 14c14 0 26 7 26 17 0 9-9 19-24 19-16 0-28-7-28-17 0-11 12-19 26-19z" fill={rgbToHex(mixed)} />
          )}
        </svg>
        {!mixed && <span className="paint-mix-hint">Mix</span>}
      </button>
      <div className="paint-mix-actions">
        <IconButton
          icon="add"
          label="Add the current color to the mix"
          title="Add to mix"
          onClick={() => onAddDab(state.color)}
        />
        <IconButton
          icon="refresh"
          label="Clean the mixing palette"
          title="Clean the palette"
          disabled={state.dabs.length === 0}
          onClick={() => onMix([])}
        />
      </div>
    </div>
  );
}

function ColorPicker({ state, onColor, onMix }: Pick<PaletteProps, "state" | "onColor" | "onMix">): ReactElement {
  const mixer = useRef<HTMLDivElement>(null);
  const addDab = (color: Rgb): void => {
    onMix([...state.dabs, { id: String(state.dabs.length), color, amount: 1 }]);
  };
  return (
    <div className="paint-colors">
      <Wells state={state} mixer={mixer} onColor={onColor} onAddDab={addDab} />
      <Mixer state={state} mixer={mixer} onColor={onColor} onAddDab={addDab} onMix={onMix} />
    </div>
  );
}

function colorName(state: PaletteState): string {
  if (state.source === "mix") return "mixed color";
  return paints.find((entry) => entry.id === state.source)?.name ?? "picked color";
}

export function ToolPalette(props: PaletteProps): ReactElement {
  const { state, status, compact, onTool, onSize, onDry, onUndo } = props;
  const info = toolOf(state.tool);
  if (compact) {
    return (
      <section className="paint-palette paint-palette--compact" aria-label="Tools">
        <Flyout
          aria-label="Brushes"
          className="paint-flyout"
          placement="top"
          trigger={
            <button type="button" className="paint-compact-button metro-press" aria-label={`Brush: ${info.name}`}>
              <span className="paint-compact-tool">
                <ToolArt tool={state.tool} paint={rgbToHex(state.color)} />
              </span>
            </button>
          }
        >
          <div className="paint-flyout-body">
            <ToolTray tool={state.tool} color={state.color} onTool={onTool} />
            <SizeControl tool={state.tool} size={state.size} color={state.color} onSize={onSize} />
          </div>
        </Flyout>
        <Flyout
          aria-label="Colors"
          className="paint-flyout"
          placement="top"
          trigger={
            <button
              type="button"
              className="paint-compact-button metro-press"
              aria-label={`Colors: ${colorName(state)}`}
            >
              <span className="paint-compact-color" style={wellStyle(state.color)} />
            </button>
          }
        >
          <div className="paint-flyout-body">
            <ColorPicker {...props} />
          </div>
        </Flyout>
        <span className="paint-compact-spacer" />
        <button
          type="button"
          className="paint-round metro-press"
          aria-label="Undo"
          disabled={!status.canUndo}
          onClick={onUndo}
        >
          <Icon name="undo" />
        </button>
        <DryButton status={status} onDry={onDry} />
      </section>
    );
  }
  return (
    <section className="paint-palette" aria-label="Tools">
      <div className="paint-palette-group paint-palette-start">
        <DryButton status={status} onDry={onDry} />
        <Tooltip
          content="Undo (Ctrl+Z)"
          trigger={
            <button
              type="button"
              className="paint-round metro-press"
              aria-label="Undo"
              disabled={!status.canUndo}
              onClick={onUndo}
            >
              <Icon name="undo" />
            </button>
          }
        />
      </div>
      <ToolTray tool={state.tool} color={state.color} onTool={onTool} />
      <SizeControl tool={state.tool} size={state.size} color={state.color} onSize={onSize} />
      <ColorPicker {...props} />
      <span className="paint-visually-hidden" aria-live="polite">
        {`${info.name}, ${colorName(state)}`}
      </span>
    </section>
  );
}

export function initialPalette(): PaletteState {
  const blue = paints.find((entry) => entry.id === "ultramarine");
  return {
    tool: "oil",
    size: toolOf("oil").size,
    color: blue?.color ?? [0.12, 0.25, 0.6],
    source: blue?.id ?? null,
    dabs: [],
  };
}

/** The size each tool starts at; each tool remembers its own size. */
export function toolSizes(): Record<ToolId, number> {
  return {
    oil: toolOf("oil").size,
    watercolor: toolOf("watercolor").size,
    pastel: toolOf("pastel").size,
    pencil: toolOf("pencil").size,
    knife: toolOf("knife").size,
    eraser: toolOf("eraser").size,
  };
}

export function toolForKey(key: string): ToolId | undefined {
  return toolInfo.find((info) => info.key === key)?.id;
}

/** New dabs on the mixing palette; the brush takes the mix when paint was added or the mix was already in use. */
export function withMix(current: PaletteState, dabs: readonly Dab[]): PaletteState {
  const mixed = mixPaint(dabs);
  const follow = current.source === "mix" || dabs.length > current.dabs.length;
  if (mixed && follow) return { ...current, dabs, color: mixed, source: "mix" };
  return { ...current, dabs, source: current.source === "mix" ? null : current.source };
}
