import { inlineSign, useMediaQuery, useMetroPlatform } from "@nmnmcc/metro";
import type { MetroStyle, MotionPlayback } from "@nmnmcc/metro";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReactElement, RefObject } from "react";
import { flushSync } from "react-dom";

import { AppsView } from "./apps-view.js";
import { slideViews } from "./motion.js";
import type { Session, StartView as View } from "./session.js";
import { StartView } from "./start-view.js";
import { useStart } from "./store.js";

export interface ViewSwitch {
  readonly show: (next: View, invoker?: HTMLElement) => void;
  readonly sliding: boolean;
  readonly apps: RefObject<HTMLElement | null>;
  readonly pager: RefObject<HTMLElement | null>;
}

/** Start ⇄ Apps: both slide through the bottom edge on the desktop; the phone pager scrolls to the other page. */
export function useViewSwitch(session: Session): ViewSwitch {
  const platform = useMetroPlatform();
  const reduceMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [sliding, setSliding] = useState(false);
  const { apps } = session.refs;
  const pager = useRef<HTMLElement>(null);
  const playback = useRef<MotionPlayback | null>(null);
  const animatePager = useRef(false);
  const lastOnStart = useRef<HTMLElement | null>(null);
  const { setView, view } = session;

  useLayoutEffect(() => {
    const box = pager.current;
    if (!box || platform !== "phone") return;
    playback.current?.cancel();
    const left = view === "apps" ? box.clientWidth * inlineSign(box) : 0;
    box.scrollTo({ left, behavior: animatePager.current && !reduceMotion ? "smooth" : "instant" });
    animatePager.current = false;
  }, [platform, reduceMotion, view]);

  useEffect(() => {
    const box = pager.current;
    if (!box || platform !== "phone") return;
    const finishSwipe = (): void => {
      setView(Math.abs(box.scrollLeft) > box.clientWidth / 2 ? "apps" : "start");
    };
    box.addEventListener("scrollend", finishSwipe);
    return () => box.removeEventListener("scrollend", finishSwipe);
  }, [platform, setView]);

  useEffect(() => () => playback.current?.cancel(), []);

  const show = (next: View, invoker?: HTMLElement): void => {
    if (session.current) session.goStart();
    if (next === view) return;
    const start = session.refs.start.current;
    if (next === "apps") {
      const focused = invoker ?? start?.ownerDocument.activeElement;
      if (focused instanceof HTMLElement && start?.contains(focused)) lastOnStart.current = focused;
    }
    const outgoing = next === "apps" ? start : apps.current;
    const incoming = next === "apps" ? apps.current : start;
    const animate = platform === "desktop" && outgoing !== null && incoming !== null && !reduceMotion;
    animatePager.current = platform === "phone";
    flushSync(() => {
      setSliding(animate);
      setView(next);
    });
    if (next === "apps") {
      incoming?.querySelector<HTMLElement>("h1")?.focus({ preventScroll: true });
    } else {
      const last = lastOnStart.current;
      const target =
        last && incoming?.contains(last)
          ? last
          : (incoming?.querySelector<HTMLElement>("[data-start-tile][tabindex='0']") ??
            incoming?.querySelector<HTMLElement>(".start-apps-button"));
      target?.focus({ preventScroll: true });
    }
    const previous = playback.current;
    if (!animate) {
      playback.current = null;
      previous?.cancel();
      return;
    }
    const slide = slideViews(outgoing, incoming, next === "apps");
    playback.current = slide;
    previous?.cancel();
    void (async () => {
      await slide.finished;
      if (playback.current !== slide) return;
      slide.cancel();
      playback.current = null;
      setSliding(false);
    })();
  };
  return { show, sliding, apps, pager };
}

export interface ViewsProps {
  readonly session: Session;
  readonly views: ViewSwitch;
  readonly query: string;
  readonly onQueryChange: (query: string) => void;
}

export function Views({ session, views, query, onQueryChange }: ViewsProps): ReactElement {
  const platform = useMetroPlatform();
  const { personalization } = useStart();
  const style: MetroStyle = {
    "--start-background": personalization.background,
  };
  const onStart = session.view === "start" || views.sliding;
  const onApps = session.view === "apps" || views.sliding;
  return (
    <main
      ref={views.pager}
      className="start-views"
      style={style}
      data-covered={session.covered ? "" : undefined}
      inert={session.current !== null}
    >
      <div
        className="start-pane"
        data-hidden={platform === "desktop" && !onStart ? "" : undefined}
        inert={session.view !== "start"}
      >
        <StartView
          rootRef={session.refs.start}
          paused={session.covered || session.view !== "start"}
          onLaunch={session.launch}
          onShowApps={(button) => views.show("apps", button)}
        />
      </div>
      <div className="start-pane" data-hidden={platform === "desktop" && !onApps ? "" : undefined}>
        <AppsView
          rootRef={views.apps}
          active={session.view === "apps"}
          query={query}
          onQueryChange={onQueryChange}
          onLaunch={session.launch}
          onBack={() => views.show("start")}
        />
      </div>
    </main>
  );
}
