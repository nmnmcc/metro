/**
 * Playback states of a MediaPlayer. `empty`: no source. `loading`: opening a source. `buffering`: waiting for data
 * while it plays. `stopped`: paused at the start by `stop()`. `ended`: reached the end. `error`: the source could
 * not be opened or decoded.
 */
export type MediaPlayerState = "empty" | "loading" | "buffering" | "playing" | "paused" | "stopped" | "ended" | "error";

/** HTMLMediaElement events that move the state, plus the MediaPlayer `stop()` method. */
export type MediaSignal =
  | "emptied"
  | "loadstart"
  | "suspend"
  | "loadedmetadata"
  | "play"
  | "playing"
  | "waiting"
  | "pause"
  | "ended"
  | "error"
  | "stop"
  | "seeked";

export interface MediaSnapshot {
  readonly paused: boolean;
  /** `HTMLMediaElement.readyState`. */
  readonly readyState: number;
  /** Whether a source (`src`, `<source>` or `srcObject`) is set. */
  readonly hasSource: boolean;
}

const HAVE_FUTURE_DATA = 3;

/** The state after a media signal (pure; drives `onStateChange`). */
export function nextMediaState(
  previous: MediaPlayerState,
  signal: MediaSignal,
  media: MediaSnapshot,
): MediaPlayerState {
  switch (signal) {
    case "emptied":
    case "loadstart":
      return media.hasSource ? "loading" : "empty";
    case "suspend":
      return previous === "loading" && media.paused ? "paused" : previous;
    case "loadedmetadata":
      if (previous === "error" || previous === "stopped") return previous;
      return media.paused ? "paused" : media.readyState >= HAVE_FUTURE_DATA ? "playing" : "buffering";
    case "play":
      return media.readyState >= HAVE_FUTURE_DATA ? "playing" : "buffering";
    case "playing":
      return "playing";
    case "waiting":
      return media.paused || media.readyState >= HAVE_FUTURE_DATA ? previous : "buffering";
    case "pause":
      // `pause` also follows `ended` and `stop()`, and can precede the first frame; those states stay.
      if (
        previous === "ended" ||
        previous === "stopped" ||
        previous === "error" ||
        previous === "empty" ||
        previous === "loading"
      )
        return previous;
      return "paused";
    case "ended":
      return "ended";
    case "error":
      return "error";
    case "stop":
      return previous === "error" ? previous : media.hasSource ? "stopped" : "empty";
    case "seeked":
      if (previous === "buffering") {
        if (media.paused) return "paused";
        return media.readyState >= HAVE_FUTURE_DATA ? "playing" : previous;
      }
      if (previous === "ended" && media.paused) return "paused";
      return previous;
  }
}

/** Whether the transport controls must stay on screen: only steady playback lets them hide. */
export function keepsControlsVisible(state: MediaPlayerState): boolean {
  return state !== "playing";
}

/** Fraction of the media that has downloaded, from the last buffered range. */
export function downloadProgress(buffered: TimeRanges, duration: number): number {
  if (!Number.isFinite(duration) || duration <= 0 || buffered.length === 0) return 0;
  return Math.min(1, buffered.end(buffered.length - 1) / duration);
}

/**
 * Line position (negative: counted up from the bottom) that lifts captions above `barHeight` of overlaid controls,
 * given the video's height. WebVTT lines are 5% of the video height.
 */
export function liftedCueLine(barHeight: number, videoHeight: number): number {
  if (videoHeight <= 0 || barHeight <= 0) return -1;
  return -1 - Math.ceil(barHeight / (videoHeight * 0.05));
}
