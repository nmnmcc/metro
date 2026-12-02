import { useEvent } from "@nmnmcc/metro-core";
import { curves, durations, groupMotion, reducedMotion, startMotion } from "@nmnmcc/metro-motion";
import type { MotionPlayback } from "@nmnmcc/metro-motion";
import { useRouter } from "@tanstack/react-router";
import { useLayoutEffect } from "react";
import type { RefObject } from "react";

const outgoing = "::view-transition-old(metro-frame)";
const continuum = "::view-transition-group(metro-continuum)";

function animatePage(
  view: HTMLElement,
  root: HTMLElement,
  phone: boolean,
  back: boolean,
  dir: "ltr" | "rtl",
  signal: AbortSignal,
): MotionPlayback {
  const playSnapshot = (pseudoElement: string, frames: Keyframe[], timing: KeyframeAnimationOptions): void => {
    startMotion(root, frames, { ...timing, fill: "both" }, { signal, pseudoElement });
  };
  const incoming: MotionPlayback[] = [];
  const playLive = (frames: Keyframe[], timing: KeyframeAnimationOptions): void => {
    incoming.push(startMotion(view, frames, { ...timing, fill: "backwards" }, { signal }));
  };
  const sign = dir === "rtl" ? -1 : 1;
  const { opacity, pointerEvents } = getComputedStyle(view);
  const delay = phone ? durations.turnstileOut : durations.quick;
  // The live content is only a pointer target once it starts appearing.
  playLive([{ pointerEvents: "none" }, { pointerEvents }], { duration: 1, delay });

  if (phone) {
    playSnapshot(
      outgoing,
      [
        { transform: "rotateY(0deg)", opacity: 1 },
        { transform: `rotateY(${sign * (back ? -80 : 50)}deg)`, opacity: 0 },
      ],
      {
        duration: durations.turnstileOut,
        easing: curves.exponentialIn,
      },
    );
    const transformOrigin = dir === "rtl" ? "right center" : "left center";
    playLive([{ transformOrigin }, { transformOrigin }], { duration: durations.turnstileIn, delay });
    playLive(
      [
        { transform: `perspective(1000px) rotateY(${sign * (back ? 50 : -80)}deg)` },
        { transform: "perspective(1000px) rotateY(0deg)" },
      ],
      { composite: "add", duration: durations.turnstileIn, delay, easing: curves.exponentialOut },
    );
    playLive([{ opacity: 0 }, { opacity }], { duration: 1, delay });
  } else {
    playSnapshot(outgoing, [{ opacity: 1 }, { opacity: 0 }], { duration: durations.quick });
    playLive([{ opacity: 0 }, { opacity }], { duration: durations.standard, delay });
    playLive([{ translate: `${sign * 100}px 0` }, { translate: "0 0" }], {
      composite: "add",
      duration: durations.enter,
      delay,
      easing: curves.decelerate,
    });
  }

  // The browser gives the captured geometry. Keep only the geometry tracks and apply Metro timing.
  const geometry = root.ownerDocument
    .getAnimations()
    .find((animation) => animation.effect instanceof KeyframeEffect && animation.effect.pseudoElement === continuum);
  if (geometry?.effect instanceof KeyframeEffect) {
    const frames = geometry.effect.getKeyframes().map(({ offset, transform, width, height }) => ({
      offset,
      transform,
      width,
      height,
    }));
    const duration = 450;
    // Keep the title at its landing point until the live frame reaches the same position.
    const endDelay = delay + (phone ? durations.turnstileIn : durations.enter) - duration;
    playSnapshot(continuum, frames, { duration, endDelay, easing: curves.exponentialOut });
    geometry.cancel();
  }
  return groupMotion(incoming);
}

export function usePageMotion(
  viewRef: RefObject<HTMLElement | null>,
  platform: "desktop" | "phone",
  dir: "ltr" | "rtl",
): void {
  const router = useRouter();
  const play = useEvent((view: HTMLElement, back: boolean, signal: AbortSignal): MotionPlayback =>
    animatePage(view, view.ownerDocument.documentElement, platform === "phone", back, dir, signal),
  );
  useLayoutEffect(() => {
    let active: { transition: ViewTransition; controller: AbortController } | undefined;
    const interrupt = (): void => {
      active?.controller.abort();
      active?.transition.skipTransition();
      active = undefined;
    };
    const unsubscribe = router.subscribe("onRendered", ({ fromLocation, toLocation, hrefChanged, pathChanged }) => {
      if (
        !fromLocation ||
        (!pathChanged && !hrefChanged && fromLocation.state["__TSR_key"] === toLocation.state["__TSR_key"])
      )
        return;
      interrupt();
      if (!pathChanged) return;
      const view = viewRef.current;
      const transition = view?.ownerDocument.activeViewTransition;
      if (!view || !transition) return;
      const back = transition.types.has("metro-back");
      if (!back && !transition.types.has("metro-forward")) return;

      // The router acknowledges the new content before the browser captures its snapshot.
      // Keep the new Frame live, including when a fallback route shares the old match's pathname.
      transition.types.add("metro-frame-updated");
      const controller = new AbortController();
      const session = { transition, controller };
      active = session;
      void (async () => {
        try {
          await transition.ready;
          if (controller.signal.aborted) return;
          if (reducedMotion()) {
            transition.skipTransition();
          } else {
            await play(view, back, controller.signal).finished;
          }
          await transition.finished;
        } catch {
          transition.skipTransition();
        } finally {
          controller.abort();
          if (active === session) active = undefined;
        }
      })();
    });
    return () => {
      unsubscribe();
      interrupt();
    };
  }, [play, router, viewRef]);
}
