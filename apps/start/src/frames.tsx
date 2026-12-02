import type { ReactElement, Ref } from "react";

import { appUrl, entryOf } from "./catalog.js";
import { Glyph } from "./glyphs.js";

export interface FramesProps {
  /** Apps that have been started, kept alive like suspended apps. */
  readonly running: readonly string[];
  /** The app in view, and the one leaving for Start. */
  readonly current: string | null;
  readonly leaving: string | null;
  /** The app whose splash is turning in: its frame stays hidden until the splash covers the screen. */
  readonly hidden: string | null;
  /** The app stays inert while the splash covers its input area. */
  readonly splash: string | null;
  readonly layerRef: (id: string, element: HTMLElement | null) => void;
  readonly frameRef: (id: string, element: HTMLIFrameElement | null) => void;
  readonly onLoad: (id: string, frame: HTMLIFrameElement) => void;
}

/** One full-screen frame per started app. Hidden frames stay loaded and keep their state. */
export function Frames({
  running,
  current,
  leaving,
  hidden,
  splash,
  layerRef,
  frameRef,
  onLoad,
}: FramesProps): ReactElement {
  const ordered = running.toSorted();
  return (
    <div className="start-frames">
      {ordered.map((id) => {
        const entry = entryOf(id);
        const shown = (id === current && id !== hidden) || id === leaving;
        return (
          <div
            key={id}
            ref={(element) => layerRef(id, element)}
            className="start-frame"
            data-shown={shown ? "" : undefined}
            data-front={id === current ? "" : undefined}
            inert={id !== current || id === splash}
            style={{ background: entry.color }}
          >
            {/* oxlint-disable-next-line react/iframe-missing-sandbox -- our own demo apps: they need scripts and their storage */}
            <iframe
              ref={(element) => frameRef(id, element)}
              src={appUrl(entry)}
              title={entry.name}
              allow="fullscreen; clipboard-write; autoplay"
              onLoad={(event) => onLoad(id, event.currentTarget)}
            />
          </div>
        );
      })}
    </div>
  );
}

export interface SplashProps {
  readonly id: string | null;
  readonly ref: Ref<HTMLDivElement>;
  readonly frontRef: Ref<HTMLDivElement>;
}

/** The launch layer: the turning copy of the tile, and the app's splash screen on its other side. */
export function Splash({ id, ref, frontRef }: SplashProps): ReactElement {
  const entry = id ? entryOf(id) : undefined;
  return (
    <>
      <div className="start-launch" data-active={entry ? "" : undefined} aria-hidden="true">
        <div ref={frontRef} className="start-launch-front" />
        <div ref={ref} className="start-splash" style={entry ? { background: entry.color } : undefined}>
          {entry && <Glyph name={entry.glyph} className="start-splash-logo" />}
        </div>
      </div>
      <output className="metro-visually-hidden">{entry ? `Starting ${entry.name}` : ""}</output>
    </>
  );
}
