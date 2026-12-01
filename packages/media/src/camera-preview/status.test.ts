import { describe, expect, it } from "vitest";

import { nextDevice, shouldMirror, statusForError, videoConstraints } from "./status.js";

describe("camera preview status", () => {
  it("maps getUserMedia failures to what the user can do", () => {
    expect(statusForError(new DOMException("", "NotAllowedError"))).toBe("denied");
    expect(statusForError(new DOMException("", "SecurityError"))).toBe("denied");
    expect(statusForError(new DOMException("", "NotFoundError"))).toBe("unavailable");
    expect(statusForError(new DOMException("", "OverconstrainedError"))).toBe("unavailable");
    expect(statusForError(new DOMException("", "NotReadableError"))).toBe("busy");
    expect(statusForError(new TypeError("bad"))).toBe("error");
    expect(statusForError("nope")).toBe("error");
  });

  it("mirrors front cameras", () => {
    expect(shouldMirror("auto", "user", "environment")).toBe(true);
    expect(shouldMirror("auto", "environment", "user")).toBe(false);
    expect(shouldMirror("auto", undefined, "user")).toBe(true);
    expect(shouldMirror("auto", undefined, "environment")).toBe(false);
    expect(shouldMirror(false, "user", "user")).toBe(false);
    expect(shouldMirror(true, "environment", "environment")).toBe(true);
  });

  it("cycles through cameras", () => {
    const devices = [{ deviceId: "a" }, { deviceId: "b" }, { deviceId: "c" }];
    expect(nextDevice(devices, "a")).toBe("b");
    expect(nextDevice(devices, "c")).toBe("a");
    expect(nextDevice(devices, "missing")).toBe("a");
    expect(nextDevice([], "a")).toBeUndefined();
  });

  it("asks for an exact device or a preferred direction", () => {
    expect(videoConstraints("cam", "user", { width: 640 })).toEqual({ width: 640, deviceId: { exact: "cam" } });
    expect(videoConstraints("", "environment", {})).toEqual({ facingMode: { ideal: "environment" } });
  });
});
