/**
 * Where an anchored surface opens relative to its anchor. `start` and `end` follow the writing direction, so they
 * mirror in right-to-left layouts. The surface moves to the opposite side when there is no room.
 */
export type Placement = "top" | "bottom" | "start" | "end";
