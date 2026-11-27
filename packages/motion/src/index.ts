"use client";

export { curves, durations } from "./primitives/timing.js";
export {
  clearMotion,
  groupMotion,
  inlineSign,
  readingOrder,
  reducedMotion,
  run,
  startMotion,
} from "./primitives/run.js";
export type { MotionOptions, MotionPlayback } from "./primitives/run.js";
export { createMotionController } from "./primitives/controller.js";
export type { MotionController } from "./primitives/controller.js";
export { animatePosition, observeScroll, scheduleMotionFrame } from "./primitives/scroll.js";
export { bindPressMotion } from "./primitives/press.js";
export { bindPopoverMotion, startPopoverMotion } from "./primitives/popover.js";
export {
  crossFade,
  enterContent,
  enterPage,
  exit,
  fadeIn,
  fadeOut,
  hidePanel,
  hidePopup,
  showPanel,
  showPopup,
  startPanelMotion,
} from "./primitives/entrance.js";
export type { Edge, EnterOptions } from "./primitives/entrance.js";
export { turnstile } from "./primitives/turnstile.js";
export type { TurnstileMode, TurnstileOptions } from "./primitives/turnstile.js";
export { captureContinuum, landContinuum, releaseContinuum } from "./primitives/continuum.js";
export type { ContinuumSnapshot } from "./primitives/continuum.js";
export { startSwivelMotion, swivelIn, swivelOut } from "./primitives/swivel.js";
export type { SwivelOptions } from "./primitives/swivel.js";
export { attachTilt } from "./primitives/tilt.js";
export type { TiltOptions } from "./primitives/tilt.js";
export { animateCollectionChange, cancelCollectionMotion, moveItem } from "./primitives/collection.js";
export { useEnterTransition, useFadePresence, useMotionChange, useOpenMotion, useTilt } from "./react/hooks.js";
