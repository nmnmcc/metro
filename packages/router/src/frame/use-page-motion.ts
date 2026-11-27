import { curves, durations, reducedMotion, startMotion } from "@nmnmcc/metro-motion";
import { useLayoutEffect, useRef } from "react";

const outgoing = "::view-transition-old(metro-frame)";
const incoming = "::view-transition-new(metro-frame)";
const continuum = "::view-transition-group(metro-continuum)";

function animateSnapshots(
  root: HTMLElement,
  phone: boolean,
  back: boolean,
  dir: "ltr" | "rtl",
  signal: AbortSignal,
): void {
  const play = (pseudoElement: string, frames: Keyframe[], timing: KeyframeAnimationOptions): void => {
    startMotion(root, frames, { ...timing, fill: "both" }, { signal, pseudoElement });
  };
  const sign = dir === "rtl" ? -1 : 1;
  if (phone) {
    play(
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
    play(incoming, [{ transform: `rotateY(${sign * (back ? 50 : -80)}deg)` }, { transform: "rotateY(0deg)" }], {
      duration: durations.turnstileIn,
      delay: durations.turnstileOut,
      easing: curves.exponentialOut,
    });
    // The incoming snapshot must stay behind the outgoing page until the hinge opens.
    play(incoming, [{ opacity: 0 }, { opacity: 1 }], { duration: 1, delay: durations.turnstileOut });
  } else {
    play(outgoing, [{ opacity: 1 }, { opacity: 0 }], { duration: durations.quick });
    play(incoming, [{ opacity: 0 }, { opacity: 1 }], { duration: durations.standard, delay: durations.quick });
    play(incoming, [{ translate: `${sign * 100}px 0` }, { translate: "0 0" }], {
      duration: durations.enter,
      delay: durations.quick,
      easing: curves.decelerate,
    });
  }

  // The browser provides the captured geometry. Motion owns its duration and interruption.
  const geometry = root.ownerDocument
    .getAnimations()
    .find((animation) => animation.effect instanceof KeyframeEffect && animation.effect.pseudoElement === continuum);
  if (geometry?.effect instanceof KeyframeEffect) {
    play(continuum, geometry.effect.getKeyframes(), { duration: 450, easing: curves.exponentialOut });
    geometry.cancel();
  }
}

export function usePageMotion(pathname: string, platform: "desktop" | "phone", dir: "ltr" | "rtl"): void {
  const previous = useRef(pathname);
  const active = useRef<{ transition: ViewTransition; controller: AbortController } | null>(null);
  useLayoutEffect(() => {
    if (previous.current === pathname) return;
    previous.current = pathname;
    const transition = document.activeViewTransition;
    if (active.current?.transition === transition) return;
    active.current?.controller.abort();
    active.current?.transition.skipTransition();
    active.current = null;
    if (!transition) return;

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
        const root = document.documentElement;
        if (!root.matches(":active-view-transition-type(metro-forward, metro-back)")) return;
        if (reducedMotion()) {
          transition.skipTransition();
          return;
        }
        animateSnapshots(
          root,
          platform === "phone",
          root.matches(":active-view-transition-type(metro-back)"),
          dir,
          controller.signal,
        );
      } catch {
        finish();
        transition.skipTransition();
      }
    })();
    void transition.finished.then(finish, finish);
  }, [pathname, platform, dir]);
  useLayoutEffect(
    () => () => {
      active.current?.controller.abort();
      active.current?.transition.skipTransition();
      active.current = null;
    },
    [],
  );
}
