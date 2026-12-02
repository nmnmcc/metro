import { describe, expect, it } from "vitest";

import { keepsControlsVisible, liftedCueLine, nextMediaState } from "./state.js";
import type { MediaSnapshot } from "./state.js";

const media = (overrides: Partial<MediaSnapshot> = {}): MediaSnapshot => ({
  paused: true,
  readyState: 4,
  hasSource: true,
  ...overrides,
});

describe("media player state", () => {
  it("opens a source and settles paused or playing", () => {
    expect(nextMediaState("empty", "loadstart", media())).toBe("loading");
    expect(nextMediaState("empty", "loadstart", media({ hasSource: false }))).toBe("empty");
    expect(nextMediaState("loading", "loadedmetadata", media())).toBe("paused");
    expect(nextMediaState("loading", "loadedmetadata", media({ paused: false, readyState: 2 }))).toBe("buffering");
    expect(nextMediaState("loading", "suspend", media({ readyState: 0 }))).toBe("paused");
    expect(nextMediaState("loading", "suspend", media({ paused: false, readyState: 0 }))).toBe("loading");
  });

  it("plays, buffers and pauses", () => {
    expect(nextMediaState("paused", "play", media({ readyState: 2 }))).toBe("buffering");
    expect(nextMediaState("buffering", "playing", media({ paused: false }))).toBe("playing");
    expect(nextMediaState("playing", "waiting", media({ paused: false, readyState: 2 }))).toBe("buffering");
    expect(nextMediaState("playing", "waiting", media({ paused: false }))).toBe("playing");
    expect(nextMediaState("playing", "pause", media())).toBe("paused");
  });

  it("keeps ended, stopped and error through the pause that follows them", () => {
    expect(nextMediaState("ended", "pause", media())).toBe("ended");
    expect(nextMediaState("stopped", "pause", media())).toBe("stopped");
    expect(nextMediaState("error", "pause", media())).toBe("error");
    expect(nextMediaState("playing", "stop", media())).toBe("stopped");
    expect(nextMediaState("playing", "error", media())).toBe("error");
    expect(nextMediaState("error", "stop", media())).toBe("error");
    expect(nextMediaState("stopped", "loadedmetadata", media())).toBe("stopped");
  });

  it("returns to paused when seeking away from the end", () => {
    expect(nextMediaState("ended", "seeked", media())).toBe("paused");
    expect(nextMediaState("buffering", "seeked", media({ paused: false }))).toBe("playing");
    expect(nextMediaState("buffering", "seeked", media({ paused: false, readyState: 2 }))).toBe("buffering");
  });

  it("hides the controls only during steady playback", () => {
    expect(keepsControlsVisible("playing")).toBe(false);
    expect(keepsControlsVisible("paused")).toBe(true);
    expect(keepsControlsVisible("buffering")).toBe(true);
  });

  it("lifts caption lines above the transport bar", () => {
    expect(liftedCueLine(48, 360)).toBe(-4);
    expect(liftedCueLine(0, 360)).toBe(-1);
  });
});
