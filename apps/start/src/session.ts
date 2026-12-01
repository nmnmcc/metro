import { useEvent, useToasts } from "@nmnmcc/metro";
import type { MotionPlayback } from "@nmnmcc/metro";
import { useRef, useState } from "react";
import type { RefObject } from "react";
import { flushSync } from "react-dom";

import { appUrl, entryOf } from "./catalog.js";
import { enterTiles, fadeSplash, flipToSplash, zoomIn, zoomOut } from "./motion.js";
import { countLaunch } from "./store.js";

export type StartView = "start" | "apps";

export interface Session {
  readonly view: StartView;
  readonly setView: (view: StartView) => void;
  readonly running: readonly string[];
  readonly current: string | null;
  readonly leaving: string | null;
  readonly splash: string | null;
  /** Start is fully covered by an app, so it can stop drawing. */
  readonly covered: boolean;
  readonly launch: (id: string, from?: HTMLElement | null) => void;
  readonly goStart: () => void;
  /** Start or the Apps view in front: toggle back to the last app (as the Start key does). */
  readonly toggle: () => void;
  readonly refs: {
    readonly start: RefObject<HTMLDivElement | null>;
    readonly splash: RefObject<HTMLDivElement | null>;
    readonly front: RefObject<HTMLDivElement | null>;
    readonly layer: (id: string, element: HTMLElement | null) => void;
    readonly frame: (id: string, element: HTMLIFrameElement | null) => void;
  };
  readonly onFrameLoad: (id: string, frame: HTMLIFrameElement) => void;
}

const loadTimeout = 12_000;

/** Running apps and the motion between Start and them. */
export function useSession(onFrameReady: (frame: HTMLIFrameElement) => void): Session {
  const toasts = useToasts();
  const [view, setView] = useState<StartView>("start");
  const [running, setRunning] = useState<readonly string[]>([]);
  const [current, setCurrent] = useState<string | null>(null);
  const [leaving, setLeaving] = useState<string | null>(null);
  const [splash, setSplash] = useState<string | null>(null);
  const [covered, setCovered] = useState(false);
  const start = useRef<HTMLDivElement>(null);
  const splashRef = useRef<HTMLDivElement>(null);
  const front = useRef<HTMLDivElement>(null);
  const layers = useRef(new Map<string, HTMLElement>());
  const frames = useRef(new Map<string, HTMLIFrameElement>());
  const loaded = useRef(new Set<string>());
  const waiting = useRef(new Map<string, () => void>());
  const motion = useRef<MotionPlayback | null>(null);
  const launchedFrom = useRef<string | null>(null);
  const generation = useRef(0);

  const waitForLoad = (id: string): Promise<void> =>
    loaded.current.has(id)
      ? Promise.resolve()
      : new Promise((resolve) => {
          const timer = window.setTimeout(resolve, loadTimeout);
          waiting.current.set(id, () => {
            window.clearTimeout(timer);
            resolve();
          });
        });

  const onFrameLoad = useEvent((id: string, frame: HTMLIFrameElement) => {
    loaded.current.add(id);
    waiting.current.get(id)?.();
    waiting.current.delete(id);
    onFrameReady(frame);
  });

  const focusApp = (id: string): void => {
    const frame = frames.current.get(id);
    frame?.focus();
    try {
      frame?.contentWindow?.focus();
    } catch {
      // A cross-origin frame still takes focus through the element.
    }
  };

  const remember = (id: string): void => {
    setRunning((list) => [id, ...list.filter((entry) => entry !== id)]);
  };

  const resume = (id: string): void => {
    const run = ++generation.current;
    motion.current?.cancel();
    flushSync(() => {
      remember(id);
      setCurrent(id);
      setLeaving(null);
    });
    const layer = layers.current.get(id);
    focusApp(id);
    if (!layer) return;
    const zoom = zoomIn(layer);
    motion.current = zoom;
    void (async () => {
      if ((await zoom.finished) && run === generation.current) setCovered(true);
    })();
  };

  const launch = useEvent((id: string, from?: HTMLElement | null) => {
    const entry = entryOf(id);
    if (!appUrl(entry)) {
      toasts.show({ title: entry.name, body: "This isn’t available in this demo. Try one of the app tiles." });
      return;
    }
    if (splash) return;
    countLaunch(id);
    launchedFrom.current = id;
    if (loaded.current.has(id)) {
      resume(id);
      return;
    }
    const run = ++generation.current;
    motion.current?.cancel();
    flushSync(() => {
      remember(id);
      setSplash(id);
      setCurrent(id);
      setLeaving(null);
    });
    const page = splashRef.current;
    const host = front.current;
    if (!page || !host) return;
    const box = from?.getBoundingClientRect() ?? new DOMRect(innerWidth / 2 - 75, innerHeight / 2 - 75, 150, 150);
    const copy = from?.cloneNode(true);
    let face: HTMLElement = page;
    if (copy instanceof HTMLElement && from) {
      copy.removeAttribute("id");
      delete copy.dataset["startTile"];
      const rtl = getComputedStyle(host).direction === "rtl";
      const edge = rtl ? host.ownerDocument.documentElement.clientWidth - box.right : box.left;
      copy.style.cssText += `position:fixed;inset-inline-start:${edge}px;inset-block-start:${box.top}px;inline-size:${box.width}px;block-size:${box.height}px;margin:0;scale:none;translate:none;`;
      host.replaceChildren(copy);
      from.style.visibility = "hidden";
      face = copy;
    }
    const flip = flipToSplash(face, page, box);
    motion.current = flip;
    void (async () => {
      await Promise.all([flip.finished, waitForLoad(id)]);
      if (run !== generation.current) return;
      host.replaceChildren();
      if (from) from.style.removeProperty("visibility");
      setCovered(true);
      focusApp(id);
      const fade = fadeSplash(page);
      motion.current = fade;
      await fade.finished;
      if (run !== generation.current) return;
      fade.cancel();
      setSplash(null);
    })();
  });

  const goStart = useEvent(() => {
    const id = current;
    if (!id) {
      setView("start");
      return;
    }
    generation.current++;
    motion.current?.cancel();
    front.current?.replaceChildren();
    for (const tile of start.current?.querySelectorAll<HTMLElement>("[style*='visibility']") ?? []) {
      tile.style.removeProperty("visibility");
    }
    flushSync(() => {
      setSplash(null);
      setCovered(false);
      setCurrent(null);
      setLeaving(id);
    });
    const run = generation.current;
    const root = start.current;
    if (root) enterTiles(root);
    const layer = layers.current.get(id);
    const back = launchedFrom.current;
    const tile = back ? root?.querySelector<HTMLElement>(`[data-start-tile="${CSS.escape(back)}"]`) : null;
    (tile ?? root)?.focus({ preventScroll: true });
    if (!layer) return;
    const zoom = zoomOut(layer);
    motion.current = zoom;
    void (async () => {
      await zoom.finished;
      if (run === generation.current) setLeaving(null);
    })();
  });

  const toggle = useEvent(() => {
    if (current) goStart();
    else if (running[0]) launch(running[0]);
  });

  return {
    view,
    setView,
    running,
    current,
    leaving,
    splash,
    covered,
    launch,
    goStart,
    toggle,
    refs: {
      start,
      splash: splashRef,
      front,
      layer: (id, element) => {
        if (element) layers.current.set(id, element);
        else layers.current.delete(id);
      },
      frame: (id, element) => {
        if (element) frames.current.set(id, element);
        else frames.current.delete(id);
      },
    },
    onFrameLoad,
  };
}
