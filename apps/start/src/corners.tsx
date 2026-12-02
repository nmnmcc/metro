import { useEvent } from "@nmnmcc/metro";
import { RiPictureInPicture2Line } from "@remixicon/react";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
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
  const switcherId = useId();
  const switcher = useRef<HTMLElement>(null);
  const entry = useRef<HTMLButtonElement>(null);
  const pointerSwitcher = useRef(false);
  const returnFocus = useRef<HTMLElement | null>(null);
  const others = running.filter((id) => id !== current);
  const back = running[0];
  const closeSwitcher = useEvent(() => onSwitcherOpenChange(false));
  if (switcherOpen && peek !== null) setPeek(null);

  useLayoutEffect(() => {
    if (switcherOpen) {
      if (pointerSwitcher.current || !switcher.current) return;
      const active = document.activeElement;
      returnFocus.current = active instanceof HTMLElement ? active : null;
      (switcher.current.querySelector("button") ?? switcher.current).focus({ preventScroll: true });
      return;
    }
    pointerSwitcher.current = false;
    const target = returnFocus.current;
    returnFocus.current = null;
    if (document.activeElement === document.body && target?.isConnected) target.focus({ preventScroll: true });
  }, [switcherOpen]);

  useEffect(() => {
    if (!switcherOpen) return;
    const dismissOutside = (event: PointerEvent): void => {
      if (
        event.target instanceof Node &&
        !switcher.current?.contains(event.target) &&
        !entry.current?.contains(event.target)
      ) {
        returnFocus.current = null;
        closeSwitcher();
      }
    };
    const dismissWithKey = (event: KeyboardEvent): void => {
      if (
        event.key === "Escape" &&
        !event.defaultPrevented &&
        !event.ctrlKey &&
        !event.altKey &&
        !event.metaKey &&
        !event.shiftKey
      ) {
        event.preventDefault();
        closeSwitcher();
      }
    };
    document.addEventListener("pointerdown", dismissOutside, true);
    document.addEventListener("keydown", dismissWithKey);
    return () => {
      document.removeEventListener("pointerdown", dismissOutside, true);
      document.removeEventListener("keydown", dismissWithKey);
    };
  }, [switcherOpen, closeSwitcher]);

  return (
    <>
      <div
        className="start-corner start-corner--bottom"
        aria-hidden="true"
        onPointerEnter={(event) => {
          if (event.pointerType === "mouse" && !switcherOpen) setPeek("bottom");
        }}
      />
      <div
        className="start-corner start-corner--top"
        aria-hidden="true"
        onPointerEnter={(event) => {
          if (event.pointerType === "mouse" && !switcherOpen && others.length > 0) setPeek("top");
        }}
      />
      {running.length > 0 && (
        <button
          ref={entry}
          type="button"
          className="start-switcher-entry metro-target metro-press"
          aria-label="Recent apps"
          aria-expanded={switcherOpen}
          aria-controls={switcherOpen ? switcherId : undefined}
          onClick={() => {
            setPeek(null);
            onSwitcherOpenChange(!switcherOpen);
          }}
        >
          <RiPictureInPicture2Line aria-hidden="true" />
        </button>
      )}
      {!switcherOpen && peek === "top" && (
        <div
          className="start-edge"
          aria-hidden="true"
          onPointerEnter={(event) => {
            if (event.pointerType !== "mouse") return;
            setPeek(null);
            pointerSwitcher.current = true;
            onSwitcherOpenChange(true);
          }}
        />
      )}
      {!switcherOpen && peek === "bottom" && (current ?? back) && (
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
      {!switcherOpen && peek === "top" && others[0] && (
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
          id={switcherId}
          className="start-switcher"
          aria-label="Recent apps"
          tabIndex={-1}
          onBlur={(event) => {
            if (event.currentTarget.contains(event.relatedTarget) || event.relatedTarget === entry.current) return;
            returnFocus.current = null;
            closeSwitcher();
          }}
          onPointerLeave={(event) => {
            if (
              event.pointerType === "mouse" &&
              pointerSwitcher.current &&
              !event.currentTarget.contains(document.activeElement)
            ) {
              closeSwitcher();
            }
          }}
        >
          <ul>
            {others.map((id) => (
              <li key={id}>
                <button
                  type="button"
                  className="start-switcher-item"
                  onClick={() => {
                    returnFocus.current = null;
                    closeSwitcher();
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
                    returnFocus.current = null;
                    closeSwitcher();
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
