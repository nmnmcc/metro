/** Metro motion curves and durations. */
export const curves = {
  /** Decelerate: fast start, long settle. Metro's standard curve for entrances, panels, and moves. */
  decelerate: "cubic-bezier(0.1, 0.9, 0.2, 1)",
  /** Accelerate: slow start, fast finish. Used for exits. */
  accelerate: "cubic-bezier(0.7, 0, 1, 0.5)",
  /** Exponential ease-out with exponent 6. Used for turnstile and swivel entrances. */
  exponentialOut: "cubic-bezier(0.19, 1, 0.22, 1)",
  /** Exponential ease-in with exponent 6. Used for turnstile exits. */
  exponentialIn: "cubic-bezier(0.95, 0.05, 0.795, 0.035)",
  linear: "linear",
} as const;

/** Metro motion durations in ms. */
export const durations = {
  /** Press feedback, quick fades out, and cross-fades. */
  quick: 167,
  /** General fades and short moves. */
  standard: 333,
  /** A supporting element fading in. */
  fadeIn: 250,
  /** A popup's fade in and out. */
  popupFade: 83,
  /** A popup's slide from its anchor side. */
  popupMove: 367,
  /** An app bar or warning bar sliding through its top or bottom edge. */
  edge: 367,
  /** A side panel sliding through the start or end edge. */
  panel: 550,
  /** New content sliding in within a page. */
  contentMove: 550,
  /** New content fading in within a page. */
  contentFade: 170,
  /** Turnstile in. */
  turnstileIn: 350,
  /** Turnstile out. */
  turnstileOut: 250,
  /** Page entrance translation. */
  enter: 1000,
  /** Items moving to new places, or added items growing in, when a list changes. */
  listMove: 400,
  /** Removed list items fading and shrinking out. */
  listRemove: 120,
  /** Delay between page areas entering in reading order. */
  pageStagger: 83,
  /** Per-element stagger used by feathered and staggered sequences. */
  stagger: 33,
} as const;
