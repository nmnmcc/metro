import { curves, durations, groupMotion, inlineSign, startMotion } from "@nmnmcc/metro";
import type { MotionPlayback } from "@nmnmcc/metro";

const perspective = 1600;
const flipOut = 210;
const flipIn = 450;

/**
 * The launch flip. The tile turns a quarter around its vertical axis while it grows toward the centre; at the
 * edge-on moment the splash takes over, turning the last quarter while it grows to fill the screen. Both faces are
 * scaled evenly, so the tile's content and the splash logo never stretch, and only transform changes.
 */
export function flipToSplash(front: HTMLElement, splash: HTMLElement, from: DOMRect): MotionPlayback {
  // Search and the switcher can launch without an on-screen tile to turn.
  if (front === splash || from.width <= 0 || from.height <= 0) return zoomIn(splash);
  const view = splash.ownerDocument.documentElement;
  const width = view.clientWidth;
  const height = view.clientHeight;
  if (width <= 0 || height <= 0) return zoomIn(splash);
  const sign = inlineSign(splash);
  const center = { x: from.left + from.width / 2, y: from.top + from.height / 2 };
  const middle = { x: center.x + (width / 2 - center.x) * 0.35, y: center.y + (height / 2 - center.y) * 0.35 };
  const fill = Math.min(width / from.width, height / from.height);
  const growth = 1 + (fill - 1) * 0.22;
  const turn = (degrees: number): string => `rotateY(${degrees * sign}deg)`;
  const lens = `perspective(${perspective}px)`;

  const tile = startMotion(
    front,
    [
      { transform: `${lens} translate(0px, 0px) scale(1) ${turn(0)}` },
      {
        transform: `${lens} translate(${middle.x - center.x}px, ${middle.y - center.y}px) scale(${growth}) ${turn(90)}`,
      },
    ],
    { duration: flipOut, easing: curves.accelerate, fill: "forwards" },
  );
  const start = (from.height * growth) / height;
  const page = startMotion(
    splash,
    [
      {
        transform: `${lens} translate(${middle.x - width / 2}px, ${middle.y - height / 2}px) scale(${start}) ${turn(-90)}`,
      },
      { transform: `${lens} translate(0px, 0px) scale(1) ${turn(0)}` },
    ],
    { duration: flipIn, delay: flipOut, easing: curves.decelerate, fill: "backwards" },
  );
  return groupMotion([tile, page]);
}

/** The app is ready: its splash fades away. */
export function fadeSplash(splash: HTMLElement): MotionPlayback {
  return startMotion(splash, [{ opacity: 1 }, { opacity: 0 }], {
    duration: durations.standard,
    easing: curves.linear,
    fill: "forwards",
  });
}

/** A running app comes back: it zooms in from slightly smaller without a splash. */
export function zoomIn(app: HTMLElement): MotionPlayback {
  return groupMotion([
    startMotion(app, [{ transform: "scale(0.84)" }, { transform: "scale(1)" }], {
      duration: durations.contentMove,
      easing: curves.decelerate,
    }),
    startMotion(app, [{ opacity: 0 }, { opacity: 1 }], { duration: durations.fadeIn, easing: curves.linear }),
  ]);
}

/** Leaving an app for Start: it shrinks back and fades while the tiles fly in. */
export function zoomOut(app: HTMLElement): MotionPlayback {
  return groupMotion([
    startMotion(app, [{ transform: "scale(1)" }, { transform: "scale(0.84)" }], {
      duration: durations.standard,
      easing: curves.accelerate,
      fill: "forwards",
    }),
    startMotion(app, [{ opacity: 1 }, { opacity: 0 }], {
      duration: durations.standard,
      easing: curves.accelerate,
      fill: "forwards",
    }),
  ]);
}

/**
 * Start's entrance: tiles fly in against the reading direction, a column at a time from the start edge, the way
 * Start fills when it appears. Off-screen tiles are left alone.
 */
export function enterTiles(root: HTMLElement): void {
  const view = root.ownerDocument.documentElement;
  const faces = [...root.querySelectorAll<HTMLElement>(".metro-start-face, [data-start-enter]")];
  const sign = inlineSign(root);
  const visible = faces
    .map((face) => ({ face, box: face.getBoundingClientRect() }))
    .filter(({ box }) => box.right > 0 && box.left < view.clientWidth && box.bottom > 0 && box.top < view.clientHeight);
  const edge = (box: DOMRect): number => (sign > 0 ? box.left : view.clientWidth - box.right);
  const first = Math.min(...visible.map(({ box }) => edge(box)));
  for (const { face, box } of visible) {
    const delay = Math.min(Math.round((edge(box) - first) / 80) * 24 + Math.round(box.top / 160) * 8, 360);
    startMotion(face, [{ transform: `translateX(${260 * sign}px)` }, { transform: "translateX(0px)" }], {
      duration: 700,
      delay,
      easing: curves.exponentialOut,
      fill: "backwards",
    });
    startMotion(face, [{ opacity: 0 }, { opacity: 1 }], {
      duration: durations.fadeIn,
      delay,
      easing: curves.linear,
      fill: "backwards",
    });
  }
}

/** Start and the Apps view slide together through the bottom edge. */
export function slideViews(outgoing: HTMLElement, incoming: HTMLElement, up: boolean): MotionPlayback {
  const height = outgoing.ownerDocument.documentElement.clientHeight;
  const timing = { duration: durations.contentMove, easing: curves.decelerate };
  const distance = up ? height : -height;
  return groupMotion([
    startMotion(outgoing, [{ transform: "translateY(0px)" }, { transform: `translateY(${-distance}px)` }], {
      ...timing,
      fill: "forwards",
    }),
    startMotion(incoming, [{ transform: `translateY(${distance}px)` }, { transform: "translateY(0px)" }], timing),
  ]);
}
