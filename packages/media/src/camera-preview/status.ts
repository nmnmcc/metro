/**
 * Camera preview states. `idle`: not started. `requesting`: waiting for the camera or the permission prompt.
 * `active`: showing frames. `denied`: the user or a policy blocked camera access. `unavailable`: no camera
 * matches. `busy`: the camera is held by another app or failed to start. `insecure`: the page is not a secure
 * context, so the browser offers no camera API. `error`: anything else.
 */
export type CameraPreviewStatus =
  | "idle"
  | "requesting"
  | "active"
  | "denied"
  | "unavailable"
  | "busy"
  | "insecure"
  | "error";

/** Maps a `getUserMedia` failure to the status the preview shows. */
export function statusForError(error: unknown): CameraPreviewStatus {
  const name = error instanceof Error || error instanceof DOMException ? error.name : "";
  switch (name) {
    case "NotAllowedError":
    case "SecurityError":
      return "denied";
    case "NotFoundError":
    case "OverconstrainedError":
      return "unavailable";
    case "NotReadableError":
    case "AbortError":
      return "busy";
    default:
      return "error";
  }
}

/** Whether a front-facing camera should be shown mirrored, like looking into a mirror. */
export function shouldMirror(
  mirrored: boolean | "auto",
  reported: string | undefined,
  requested: "user" | "environment",
): boolean {
  if (mirrored !== "auto") return mirrored;
  return reported ? reported === "user" : requested === "user";
}

/** The next camera in the list after `current`, wrapping around. */
export function nextDevice(devices: readonly { deviceId: string }[], current: string | undefined): string | undefined {
  if (devices.length === 0) return undefined;
  const index = devices.findIndex((device) => device.deviceId === current);
  return devices[(index + 1) % devices.length]?.deviceId;
}

/** `getUserMedia` video constraints for a device or facing mode plus extra constraints. */
export function videoConstraints(
  deviceId: string | undefined,
  facingMode: "user" | "environment",
  extra: MediaTrackConstraints | undefined,
): MediaTrackConstraints {
  return deviceId ? { ...extra, deviceId: { exact: deviceId } } : { ...extra, facingMode: { ideal: facingMode } };
}
