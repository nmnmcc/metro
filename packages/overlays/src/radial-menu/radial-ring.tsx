import type { MetroStyle } from "@nmnmcc/metro-core";
import type { MouseEvent, ReactElement, ReactNode, Ref } from "react";

import { hasBoth, innerRadius, itemRadius, outerRadius, polar, rimRadius, slotAngle, wedgePath } from "./geometry.js";
import type { RadialMenuItemData, RadialRing as Ring, RadialStop } from "./geometry.js";

interface RadialRingProps {
  ref: Ref<HTMLDivElement>;
  ring: Ring;
  menuId: string;
  highlight: number | null;
  focusStop: RadialStop | null;
  moreLabel: (label: string) => string;
  onActivate: (event: MouseEvent<HTMLButtonElement>, stop: RadialStop) => void;
  onFocusStop: (stop: RadialStop) => void;
}

const o = outerRadius;

const arrow = (
  <svg viewBox="0 0 12 12" aria-hidden="true">
    <path d="M2 8 6 3.5 10 8z" />
  </svg>
);

function pointStyle(angle: number, radius: number): MetroStyle {
  const point = polar(angle, radius);
  return { "--x": `${point.x}px`, "--y": `${point.y}px`, "--turn": `${angle + 90}deg` };
}

/** Draws a swatch; `transparent` draws "none" as a struck-through square. */
export function Swatch({ color, center = false }: { color: string; center?: boolean }): ReactElement {
  return (
    <span
      className={center ? "metro-radial-menu-swatch metro-radial-menu-swatch--center" : "metro-radial-menu-swatch"}
      data-none={color === "transparent" ? "" : undefined}
      style={{ background: color }}
    />
  );
}

function glyphOf(item: RadialMenuItemData): ReactNode {
  if (item.swatch) return <Swatch color={item.swatch} />;
  if (item.text) return <span className="metro-radial-menu-text">{item.text}</span>;
  return item.icon;
}

/** The open ring: the drawn face, and one menu item button per wedge with a rim arrow where a wedge has a ring. */
export function RadialRing({
  ref,
  ring,
  menuId,
  highlight,
  focusStop,
  moreLabel,
  onActivate,
  onFocusStop,
}: RadialRingProps): ReactElement {
  const count = ring.items.length;
  const step = 360 / count;
  return (
    <div ref={ref} className="metro-radial-menu-ring" data-dial={ring.dial ? "" : undefined}>
      <svg className="metro-radial-menu-face" viewBox={`0 0 ${o * 2} ${o * 2}`} aria-hidden="true">
        <circle className="metro-radial-menu-disc" cx={o} cy={o} r={o - 1} />
        {ring.items.map((item, slot) => {
          if (!item) return null;
          const start = slotAngle(slot, count) - step / 2;
          const end = start + step;
          return (
            <g
              key={item.id}
              data-hot={highlight === slot ? "" : undefined}
              data-checked={item.checked ? "" : undefined}
            >
              <path className="metro-radial-menu-wedge" d={wedgePath(start, end, innerRadius, rimRadius)} />
              <path
                className="metro-radial-menu-rim"
                d={wedgePath(start + 1, end - 1, rimRadius, o - 2)}
                data-more={item.items ? "" : undefined}
              />
              {item.swatch && ring.dial && (
                <path
                  className="metro-radial-menu-band"
                  d={wedgePath(start + 1.5, end - 1.5, rimRadius + 6, o - 8)}
                  style={{ fill: item.swatch }}
                />
              )}
            </g>
          );
        })}
        {ring.items.map((item, slot) => {
          const angle = slotAngle(slot, count) - step / 2;
          const a = polar(angle, innerRadius);
          const b = polar(angle, o);
          return (
            <line
              key={item?.id ?? `gap-${angle}`}
              className="metro-radial-menu-divider"
              x1={a.x + o}
              y1={a.y + o}
              x2={b.x + o}
              y2={b.y + o}
            />
          );
        })}
      </svg>
      <div id={menuId} role="menu" aria-label={ring.label} className="metro-radial-menu-items">
        {ring.items.map((item, slot) => {
          if (!item) return null;
          const angle = slotAngle(slot, count);
          let role: "menuitem" | "menuitemcheckbox" | "menuitemradio" = "menuitem";
          if (ring.dial) role = "menuitemradio";
          else if (item.checked !== undefined) role = "menuitemcheckbox";
          const focused = focusStop?.slot === slot ? focusStop.part : null;
          const both = hasBoth(item);
          return (
            <div key={item.id} className="metro-radial-menu-slot" role="none">
              <button
                type="button"
                role={role}
                className="metro-radial-menu-item"
                data-stop={`${slot}-item`}
                tabIndex={focused === "item" ? 0 : -1}
                aria-label={item.label}
                aria-checked={role === "menuitem" ? undefined : Boolean(item.checked)}
                aria-haspopup={item.items && !both ? "menu" : undefined}
                aria-disabled={item.disabled ? true : undefined}
                data-hot={highlight === slot ? "" : undefined}
                style={pointStyle(angle, itemRadius)}
                onClick={(event) => onActivate(event, { slot, part: "item" })}
                onFocus={() => onFocusStop({ slot, part: "item" })}
              >
                {glyphOf(item)}
              </button>
              {item.items && both && (
                <button
                  type="button"
                  role="menuitem"
                  className="metro-radial-menu-more"
                  data-stop={`${slot}-more`}
                  tabIndex={focused === "more" ? 0 : -1}
                  aria-label={moreLabel(item.label)}
                  aria-haspopup="menu"
                  aria-disabled={item.disabled ? true : undefined}
                  style={pointStyle(angle, (rimRadius + o) / 2)}
                  onClick={(event) => onActivate(event, { slot, part: "more" })}
                  onFocus={() => onFocusStop({ slot, part: "more" })}
                >
                  {arrow}
                </button>
              )}
              {item.items && !both && (
                <span
                  className="metro-radial-menu-more"
                  style={pointStyle(angle, (rimRadius + o) / 2)}
                  aria-hidden="true"
                >
                  {arrow}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
