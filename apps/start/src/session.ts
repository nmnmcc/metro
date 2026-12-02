import { useEvent, useToasts } from "@nmnmcc/metro";
import type { MotionPlayback } from "@nmnmcc/metro";
import { useEffect, useRef, useState } from "react";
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
    readonly apps: RefObject<HTMLElement | null>;
    readonly splash: RefObject<HTMLDivElement | null>;
    readonly front: RefObject<HTMLDivElement | null>;
    readonly layer: (id: string, element: HTMLElement | null) => void;
    readonly frame: (id: string, element: HTMLIFrameElement | null) => void;
  };
  readonly onFrameLoad: (id: string, frame: HTMLIFrameElement) => void;
}

const loadTimeout = 12_000;

interface PendingLoad {
  readonly id: string;
  readonly finish: (ready: boolean) => void;
}

interface HiddenTile {
  readonly element: HTMLElement;
  readonly visibility: string;
  readonly priority: string;
}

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
  const apps = useRef<HTMLElement>(null);
  const splashRef = useRef<HTMLDivElement>(null);
  const front = useRef<HTMLDivElement>(null);
  const layers = useRef(new Map<string, HTMLElement>());
  const frames = useRef(new Map<string, HTMLIFrameElement>());
  const appFocus = useRef(new Map<string, HTMLElement | SVGElement>());
  const loaded = useRef(new Set<string>());
  const waiting = useRef<PendingLoad | null>(null);
  const hiddenTile = useRef<HiddenTile | null>(null);
  const motion = useRef<MotionPlayback | null>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const generation = useRef(0);

  const waitForLoad = (id: string): Promise<boolean> =>
    loaded.current.has(id)
      ? Promise.resolve(true)
      : new Promise((resolve) => {
          const finish = (ready: boolean): void => {
            window.clearTimeout(timer);
            waiting.current = null;
            resolve(ready);
          };
          const timer = window.setTimeout(() => finish(false), loadTimeout);
          waiting.current = { id, finish };
        });

  const onFrameLoad = useEvent((id: string, frame: HTMLIFrameElement) => {
    if (frames.current.get(id) !== frame) return;
    if (appFocus.current.get(id)?.ownerDocument !== frame.contentDocument) appFocus.current.delete(id);
    loaded.current.add(id);
    if (waiting.current?.id === id) waiting.current.finish(true);
    onFrameReady(frame);
  });

  const clearSplash = useEvent(() => {
    waiting.current?.finish(false);
    front.current?.replaceChildren();
    const tile = hiddenTile.current;
    tile?.element.style.setProperty("visibility", tile.visibility, tile.priority);
    hiddenTile.current = null;
  });

  useEffect(
    () => () => {
      generation.current++;
      motion.current?.cancel();
      clearSplash();
    },
    [clearSplash],
  );

  const focusApp = (id: string): void => {
    const frame = frames.current.get(id);
    frame?.focus({ preventScroll: true });
    try {
      frame?.contentWindow?.focus();
    } catch {
      // A cross-origin frame still takes focus through the element.
    }
    const target = appFocus.current.get(id);
    if (target?.isConnected) target.focus({ preventScroll: true });
  };

  const rememberAppFocus = (id: string | null): void => {
    if (!id) return;
    const doc = frames.current.get(id)?.contentDocument;
    const realm = doc?.defaultView;
    if (!realm) return;
    const target = doc.activeElement;
    if (target === doc.body || target === doc.documentElement) return;
    if (target instanceof realm.HTMLElement || target instanceof realm.SVGElement) appFocus.current.set(id, target);
  };

  const remember = (id: string): void => {
    setRunning((list) => [id, ...list.filter((entry) => entry !== id)]);
  };

  const resume = (id: string): void => {
    const run = ++generation.current;
    const previous = motion.current;
    clearSplash();
    flushSync(() => {
      remember(id);
      setCurrent(id);
      setLeaving(null);
      setSplash(null);
    });
    const layer = layers.current.get(id);
    focusApp(id);
    const zoom = layer ? zoomIn(layer) : null;
    previous?.cancel();
    motion.current = zoom;
    if (!zoom) {
      setCovered(true);
      return;
    }
    void (async () => {
      if ((await zoom.finished) && run === generation.current) setCovered(true);
    })();
  };

  const goStart = useEvent(() => {
    const id = current;
    if (!id) {
      setView("start");
      return;
    }
    const run = ++generation.current;
    const visible = splash && !covered ? leaving : id;
    rememberAppFocus(visible);
    const previous = motion.current;
    clearSplash();
    flushSync(() => {
      setSplash(null);
      setCovered(false);
      setCurrent(null);
      setLeaving(visible);
    });
    const root = view === "start" ? start.current : apps.current;
    if (root) enterTiles(root);
    const target = returnFocus.current;
    if (root?.contains(target)) target?.focus({ preventScroll: true });
    if (target !== root?.ownerDocument.activeElement) {
      const fallback = view === "start" ? "[data-start-tile][tabindex='0'], .start-apps-button" : "h1";
      root?.querySelector<HTMLElement>(fallback)?.focus({ preventScroll: true });
    }
    returnFocus.current = null;
    const layer = visible ? layers.current.get(visible) : undefined;
    const zoom = layer ? zoomOut(layer) : null;
    previous?.cancel();
    motion.current = zoom;
    if (!zoom) {
      setLeaving(null);
      return;
    }
    void (async () => {
      await zoom.finished;
      if (run !== generation.current) return;
      flushSync(() => setLeaving(null));
      zoom.cancel();
    })();
  });

  const launch = useEvent((id: string, from?: HTMLElement | null) => {
    if (id === current) return;
    const entry = entryOf(id);
    if (!appUrl(entry)) {
      toasts.show({ title: entry.name, body: "This isn’t available in this demo. Try one of the app tiles." });
      return;
    }
    const visible = splash && !covered ? leaving : current;
    rememberAppFocus(visible);
    countLaunch(id);
    if (!current) {
      const root = view === "start" ? start.current : apps.current;
      const source = from?.closest<HTMLElement>("button, a[href], [tabindex]") ?? root?.ownerDocument.activeElement;
      returnFocus.current = source instanceof HTMLElement && root?.contains(source) ? source : null;
    }
    if (loaded.current.has(id)) {
      resume(id);
      return;
    }
    const run = ++generation.current;
    motion.current?.cancel();
    clearSplash();
    flushSync(() => {
      remember(id);
      setSplash(id);
      setCurrent(id);
      setLeaving(visible);
      setCovered(false);
    });
    const page = splashRef.current;
    const host = front.current;
    if (!page || !host) return;
    const box = from?.getBoundingClientRect() ?? new DOMRect(innerWidth / 2 - 75, innerHeight / 2 - 75, 150, 150);
    const copy = from?.cloneNode(true);
    let face: HTMLElement = page;
    if (copy instanceof HTMLElement && from) {
      copy.removeAttribute("id");
      for (const child of copy.querySelectorAll("[id]")) child.removeAttribute("id");
      copy.inert = true;
      delete copy.dataset["startTile"];
      const rtl = getComputedStyle(host).direction === "rtl";
      const edge = rtl ? host.ownerDocument.documentElement.clientWidth - box.right : box.left;
      copy.style.cssText += `position:fixed;inset-inline-start:${edge}px;inset-block-start:${box.top}px;inline-size:${box.width}px;block-size:${box.height}px;margin:0;scale:none;translate:none;`;
      host.replaceChildren(copy);
      hiddenTile.current = {
        element: from,
        visibility: from.style.getPropertyValue("visibility"),
        priority: from.style.getPropertyPriority("visibility"),
      };
      from.style.visibility = "hidden";
      face = copy;
    }
    const flip = flipToSplash(face, page, box);
    motion.current = flip;
    void (async () => {
      const [, ready] = await Promise.all([flip.finished, waitForLoad(id)]);
      if (run !== generation.current) return;
      if (!ready && !loaded.current.has(id)) {
        setRunning((list) => list.filter((app) => app !== id));
        if (visible && loaded.current.has(visible)) resume(visible);
        else goStart();
        toasts.show({ title: entry.name, body: "The app took too long to start. Try opening it again." });
        return;
      }
      clearSplash();
      flip.cancel();
      flushSync(() => {
        setCovered(true);
        setLeaving(null);
      });
      const fade = fadeSplash(page);
      motion.current = fade;
      await fade.finished;
      if (run !== generation.current) return;
      flushSync(() => setSplash(null));
      fade.cancel();
      focusApp(id);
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
      apps,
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
