import { useEffect, useRef, useState } from "react";
import type { ReactElement } from "react";

import { entryOf } from "./catalog.js";
import { Glyph } from "./glyphs.js";
import { useStart } from "./store.js";

export interface CornersProps {
  /** Running apps, most recent first. */
  readonly running: readonly string[];
  readonly current: string | null;
  readonly switcherOpen: boolean;
  readonly onSwitcherOpenChange: (open: boolean) => void;
  readonly onStart: () => void;
  readonly onSwitch: (id: string) => void;
}

/** A miniature Start: its background with its tiles drawn as coloured blocks. */
function StartThumbnail(): ReactElement {
  const { groups, personalization } = useStart();
  const tiles = groups.flatMap((group) => group.tiles).slice(0, 12);
  return (
    <span className="start-thumb-start" style={{ background: personalization.background }} aria-hidden="true">
      {tiles.map((tile) => (
        <span key={tile.id} data-size={tile.size} style={{ background: entryOf(tile.id).color }} />
      ))}
    </span>
  );
}

function AppThumbnail({ id }: { id: string }): ReactElement {
  const entry = entryOf(id);
  return (
    <span className="start-thumb-app" style={{ background: entry.color }} aria-hidden="true">
      <Glyph name={entry.glyph} />
    </span>
  );
}

/**
 * The screen corners at the start edge. Bottom: a Start thumbnail that goes to Start (or back to the last app from
 * Start). Top: the last app's thumbnail; moving down the edge opens the switcher with every running app.
 */
export function Corners({
  running,
  current,
  switcherOpen,
  onSwitcherOpenChange,
  onStart,
  onSwitch,
}: CornersProps): ReactElement {
  const [peek, setPeek] = useState<"bottom" | "top" | null>(null);
  const switcher = useRef<HTMLElement>(null);
  const others = running.filter((id) => id !== current);
  const back = running[0];

  useEffect(() => {
    if (!switcherOpen) return;
    switcher.current?.querySelector<HTMLElement>("button")?.focus();
    const close = (event: KeyboardEvent): void => {
      if (event.key === "Escape") onSwitcherOpenChange(false);
    };
    addEventListener("keydown", close);
    return () => removeEventListener("keydown", close);
  }, [switcherOpen, onSwitcherOpenChange]);

  return (
    <>
      <div className="start-corner start-corner--bottom" aria-hidden="true" onPointerEnter={() => setPeek("bottom")} />
      <div
        className="start-corner start-corner--top"
        aria-hidden="true"
        onPointerEnter={() => {
          if (others.length > 0) setPeek("top");
        }}
      />
      {peek === "top" && (
        <div
          className="start-edge"
          aria-hidden="true"
          onPointerEnter={() => {
            setPeek(null);
            onSwitcherOpenChange(true);
          }}
        />
      )}
      {peek === "bottom" && (current ?? back) && (
        <div className="start-peek start-peek--bottom" onPointerLeave={() => setPeek(null)}>
          <button
            type="button"
            className="start-peek-button"
            aria-label={current ? "Start" : `Back to ${entryOf(back ?? "").name}`}
            onClick={() => {
              setPeek(null);
              if (current) onStart();
              else if (back) onSwitch(back);
            }}
          >
            {current ? <StartThumbnail /> : back && <AppThumbnail id={back} />}
          </button>
        </div>
      )}
      {peek === "top" && others[0] && (
        <div className="start-peek start-peek--top" onPointerLeave={() => setPeek(null)}>
          <button
            type="button"
            className="start-peek-button"
            aria-label={`Switch to ${entryOf(others[0]).name}`}
            onClick={() => {
              setPeek(null);
              if (others[0]) onSwitch(others[0]);
            }}
          >
            <AppThumbnail id={others[0]} />
          </button>
        </div>
      )}
      {switcherOpen && (
        <nav
          ref={switcher}
          className="start-switcher"
          aria-label="Recent apps"
          onPointerLeave={(event) => {
            if (event.pointerType === "mouse") onSwitcherOpenChange(false);
          }}
        >
          <ul>
            {others.map((id) => (
              <li key={id}>
                <button
                  type="button"
                  className="start-switcher-item"
                  onClick={() => {
                    onSwitcherOpenChange(false);
                    onSwitch(id);
                  }}
                >
                  <AppThumbnail id={id} />
                  <span>{entryOf(id).name}</span>
                </button>
              </li>
            ))}
            {current && (
              <li>
                <button
                  type="button"
                  className="start-switcher-item"
                  onClick={() => {
                    onSwitcherOpenChange(false);
                    onStart();
                  }}
                >
                  <StartThumbnail />
                  <span>Start</span>
                </button>
              </li>
            )}
          </ul>
          {others.length === 0 && !current && <p className="start-switcher-empty">No apps are running.</p>}
        </nav>
      )}
    </>
  );
}
