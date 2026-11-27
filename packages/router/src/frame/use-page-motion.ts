import { curves, durations, groupMotion, reducedMotion, startMotion } from "@nmnmcc/metro-motion";
import type { MotionPlayback } from "@nmnmcc/metro-motion";
import { useLayoutEffect, useRef } from "react";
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
        easing: curves.accelerate,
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

  // The browser provides the captured geometry. Keep only the geometry tracks and apply Metro timing.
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
  pathname: string,
  platform: "desktop" | "phone",
  dir: "ltr" | "rtl",
): void {
  const previous = useRef(pathname);
  const active = useRef<{ transition: ViewTransition; controller: AbortController } | null>(null);
  useLayoutEffect(() => {
    if (previous.current === pathname) return;
    previous.current = pathname;
    const view = viewRef.current;
    const transition = view?.ownerDocument.activeViewTransition;
    if (active.current?.transition === transition) return;
    active.current?.controller.abort();
    active.current?.transition.skipTransition();
    active.current = null;
    if (!view || !transition) return;
    const root = view.ownerDocument.documentElement;
    const back = transition.types.has("metro-back");
    if (!back && !transition.types.has("metro-forward")) return;

    // The previous page has been captured. Keep the incoming page live and hit-testable.
    transition.types.add("metro-frame-updated");
    const controller = new AbortController();
    const session = { transition, controller };
    active.current = session;
    const finish = (): void => {
      controller.abort();
      if (active.current === session) active.current = null;
    };
    void (async () => {
      try {
        await transition.ready;
        if (controller.signal.aborted) return;
        if (reducedMotion()) {
          transition.skipTransition();
        } else {
          const playback = animatePage(view, root, platform === "phone", back, dir, controller.signal);
          await playback.finished;
        }
        await transition.finished;
      } catch {
        transition.skipTransition();
      } finally {
        finish();
      }
    })();
  }, [viewRef, pathname, platform, dir]);
  useLayoutEffect(
    () => () => {
      active.current?.controller.abort();
      active.current?.transition.skipTransition();
      active.current = null;
    },
    [],
  );
}
