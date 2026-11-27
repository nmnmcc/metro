/** Metro motion curves and durations. */
export const curves = {
  /** Decelerate: fast start, long settle. Used for entrances. */
  decelerate: "cubic-bezier(0.1, 0.9, 0.2, 1)",
  /** Exponential ease-in for exits (exponential). */
  accelerate: "cubic-bezier(0.7, 0, 1, 0.5)",
  /** Exponential ease-out (exponential, exponent 6). */
  exponentialOut: "cubic-bezier(0.19, 1, 0.22, 1)",
  linear: "linear",
} as const;

export const durations = {
  /** Feedback on press and popup exits. */
  quick: 167,
  /** Popups, flyouts and panels entering. */
  standard: 333,
  /** Turnstile in. */
  turnstileIn: 350,
  /** Turnstile out. */
  turnstileOut: 250,
  /** Page and content entrance translation. */
  enter: 1000,
  /** Per-element stagger used by feathered and staggered sequences. */
  stagger: 33,
} as const;
