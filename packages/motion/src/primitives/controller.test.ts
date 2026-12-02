import { describe, expect, it, vi } from "vitest";

import { createMotionController } from "./controller.js";

describe("createMotionController", () => {
  it("delivers completion only for the latest request even when reusing a settled playback", async () => {
    const controller = createMotionController();
    const playback = { finished: Promise.resolve(true), cancel: vi.fn<() => void>() };
    const earlier = vi.fn<() => void>();
    const latest = vi.fn<() => void>();

    controller.replace(playback, earlier);
    controller.cancel();
    controller.replace(playback, latest);
    await playback.finished;

    expect(earlier).not.toHaveBeenCalled();
    expect(latest).toHaveBeenCalledOnce();
  });
});
