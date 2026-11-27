/**
 * Where an anchored surface opens relative to its anchor. `start` and `end` follow the writing direction, so they
 * mirror in right-to-left layouts. `full` centers the surface in the window instead of anchoring it.
 */
export type Placement = "top" | "bottom" | "start" | "end";
