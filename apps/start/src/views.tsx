import { useMetroPlatform } from "@nmnmcc/metro";
import type { MetroStyle } from "@nmnmcc/metro";
import { useRef, useState } from "react";
import type { ReactElement, RefObject } from "react";
import { flushSync } from "react-dom";

import { AppsView } from "./apps-view.js";
import { slideViews } from "./motion.js";
import type { Session, StartView as View } from "./session.js";
import { StartView } from "./start-view.js";
import { useStart } from "./store.js";

export interface ViewSwitch {
  readonly show: (next: View) => void;
  readonly sliding: boolean;
  readonly apps: RefObject<HTMLElement | null>;
}

/** Start ⇄ Apps: both slide through the bottom edge on the desktop; the phone pager scrolls to the other page. */
export function useViewSwitch(session: Session): ViewSwitch {
  const platform = useMetroPlatform();
  const [sliding, setSliding] = useState(false);
  const apps = useRef<HTMLElement>(null);
  const show = (next: View): void => {
    if (session.current) session.goStart();
    if (next === session.view) return;
    const start = session.refs.start.current;
    if (platform === "phone") {
      (next === "apps" ? apps.current : start)?.scrollIntoView({
        behavior: "smooth",
        inline: "start",
        block: "nearest",
      });
      session.setView(next);
      return;
    }
    const outgoing = next === "apps" ? start : apps.current;
    const incoming = next === "apps" ? apps.current : start;
    flushSync(() => {
      setSliding(true);
      session.setView(next);
    });
    if (!outgoing || !incoming) return;
    incoming
      .querySelector<HTMLElement>(next === "apps" ? "input" : "[data-start-tile][tabindex='0']")
      ?.focus({ preventScroll: true });
    const slide = slideViews(outgoing, incoming, next === "apps");
    void (async () => {
      await slide.finished;
      slide.cancel();
      setSliding(false);
    })();
  };
  return { show, sliding, apps };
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
    <div
      className="start-views"
      style={style}
      data-covered={session.covered ? "" : undefined}
      inert={session.current !== null}
      onScroll={(event) => {
        if (platform !== "phone") return;
        const box = event.currentTarget;
        const next: View = Math.abs(box.scrollLeft) > box.clientWidth / 2 ? "apps" : "start";
        if (next !== session.view) session.setView(next);
      }}
    >
      <div className="start-pane" data-hidden={platform === "desktop" && !onStart ? "" : undefined}>
        <StartView
          rootRef={session.refs.start}
          paused={session.covered || session.view !== "start"}
          onLaunch={session.launch}
          onShowApps={() => views.show("apps")}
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
    </div>
  );
}
