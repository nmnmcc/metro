import { Button, IconButton, Text } from "@nmnmcc/metro-controls";
import { Icon, classes, useControllableState, useEvent, useMetroPlatform } from "@nmnmcc/metro-core";
import { bindPopoverMotion, durations, startMotion, startPopoverMotion, useOpenMotion } from "@nmnmcc/metro-motion";
import { useCallback, useEffect, useId, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import type { ComponentPropsWithRef, KeyboardEvent, ReactElement, Ref, SyntheticEvent } from "react";

import {
  clamp,
  formatClock,
  formatPercent,
  formatRemaining,
  formatSpokenDuration,
  localeOf,
} from "../internal/format.js";
import { useDelayedFlag, useStableValue } from "../internal/hooks.js";
import { MediaProgress } from "../internal/media-progress.js";
import { MediaSlider } from "../internal/media-slider.js";
import { setPopover, useDismiss } from "../internal/use-dismiss.js";
import { useMediaSession } from "./media-session.js";
// oxlint-disable-next-line import/max-dependencies -- browser ownership is kept separate from the pure playback state machine
import { downloadProgress, keepsControlsVisible, liftedCueLine, nextMediaState } from "./state.js";
import type { MediaPlayerState, MediaSignal } from "./state.js";

/** A WebVTT caption or subtitle track. */
export interface MediaTrack {
  /** WebVTT file URL. */
  src: string;
  /** BCP 47 language of the text; names the track in `captions`. */
  srcLang: string;
  /** Name shown in the captions menu. */
  label: string;
  kind?: "captions" | "subtitles";
}

/** One `<source>` candidate. */
export interface MediaSource {
  src: string;
  type?: string;
}

/** What the system media controls show (Media Session API). Title defaults to the player label. */
export interface MediaPlayerMetadata {
  title?: string;
  artist?: string;
  album?: string;
  /** Artwork images; defaults to the poster. */
  artwork?: readonly MediaImage[];
}

/** Text used by the transport controls; pass translations through `labels`. */
export interface MediaPlayerLabels {
  player: string;
  play: string;
  pause: string;
  seek: string;
  volume: string;
  mute: string;
  fullScreen: string;
  exitFullScreen: string;
  pictureInPicture: string;
  captions: string;
  captionsOff: string;
  skipBack: string;
  skipForward: string;
  live: string;
  loading: string;
  buffering: string;
  errorTitle: string;
  retry: string;
  /** Spoken position on the seek bar, for example, "1 minute, 5 seconds of 3 minutes". */
  position: (elapsed: string, duration: string) => string;
  /** Messages for `MediaError` codes 1–4 and other failures. */
  errors: Readonly<Record<"aborted" | "network" | "decode" | "unsupported" | "unknown", string>>;
}

const defaultLabels: MediaPlayerLabels = {
  player: "Media player",
  play: "Play",
  pause: "Pause",
  seek: "Seek",
  volume: "Volume",
  mute: "Mute",
  fullScreen: "Full screen",
  exitFullScreen: "Exit full screen",
  pictureInPicture: "Picture in picture",
  captions: "Captions",
  captionsOff: "Off",
  skipBack: "Skip back 10 seconds",
  skipForward: "Skip forward 10 seconds",
  live: "Live",
  loading: "Opening media",
  buffering: "Buffering",
  errorTitle: "This media can't be played",
  retry: "Try again",
  position: (elapsed, duration) => `${elapsed} of ${duration}`,
  errors: {
    aborted: "Loading stopped before the media opened.",
    network: "A network problem stopped the download. Check your connection and try again.",
    decode: "The media is damaged or uses a format that can't be decoded.",
    unsupported: "The media format isn't supported, or the file can't be found.",
    unknown: "Something went wrong while playing the media.",
  },
};

/** Why playback failed. */
export interface MediaPlayerError {
  /** `MediaError.code` (1 aborted, 2 network, 3 decode, 4 source not supported), or 0 for other failures. */
  code: number;
  message: string;
}

/** Imperative playback methods. */
export interface MediaPlayerHandle {
  /** The underlying `<video>` or `<audio>` element. */
  readonly element: HTMLMediaElement | null;
  readonly state: MediaPlayerState;
  play(): Promise<void>;
  pause(): void;
  /** Pauses and returns to the start. */
  stop(): void;
  /** Moves the position, in seconds. */
  seek(seconds: number): void;
}

/** How video fills the element (CSS `object-fit`). */
export type MediaFit = "contain" | "cover" | "fill" | "none";

export interface MediaPlayerProps extends Omit<
  ComponentPropsWithRef<"section">,
  | "ref"
  | "children"
  | "onVolumeChange"
  | "onRateChange"
  | "onTimeUpdate"
  | "onPlay"
  | "onPause"
  | "onEnded"
  | "onError"
  | "onSeeked"
  | "onProgress"
  | "onLoadedMetadata"
> {
  /** Media URL. */
  src?: string;
  /** Several candidates; the browser plays the first it supports. */
  sources?: readonly MediaSource[];
  /** A live stream (camera, canvas, WebRTC). Live media has no duration and cannot seek. */
  srcObject?: MediaStream | null;
  /** `audio` renders an `<audio>` element and only the transport bar. The default is `video`. */
  mediaType?: "video" | "audio";
  /** Image shown before the media opens, when it fails, and for media without pictures. */
  poster?: string;
  autoPlay?: boolean;
  loop?: boolean;
  /** Play inline on phones instead of the system player. `true` by default. */
  playsInline?: boolean;
  muted?: boolean;
  defaultMuted?: boolean;
  onMutedChange?: (muted: boolean) => void;
  /** Linear volume 0–1. */
  volume?: number;
  defaultVolume?: number;
  onVolumeChange?: (volume: number) => void;
  playbackRate?: number;
  defaultPlaybackRate?: number;
  onPlaybackRateChange?: (rate: number) => void;
  /** Controlled position in seconds. The media seeks when it differs by more than 0.5 s. */
  currentTime?: number;
  onCurrentTimeChange?: (seconds: number) => void;
  /** How video fills the element. The default is `contain` (letterboxed). */
  fit?: MediaFit;
  /** Show the Metro transport controls. `true` by default. */
  controls?: boolean;
  /** Whether the player fills the screen (or the window, see `fullscreenMode`). */
  fullscreen?: boolean;
  defaultFullscreen?: boolean;
  onFullscreenChange?: (fullscreen: boolean) => void;
  /** `screen` uses the Fullscreen API and falls back to filling the window; `window` always fills the window. */
  fullscreenMode?: "screen" | "window";
  /** Offer Picture-in-Picture for video where the browser supports it. `true` by default. */
  pictureInPicture?: boolean;
  /** Caption and subtitle tracks. */
  tracks?: readonly MediaTrack[];
  /** `srcLang` of the showing track, or `null` when captions are off. */
  captions?: string | null;
  defaultCaptions?: string | null;
  onCaptionsChange?: (srcLang: string | null) => void;
  /** Information for the system media controls (Media Session API). */
  metadata?: MediaPlayerMetadata;
  crossOrigin?: "anonymous" | "use-credentials";
  preload?: "none" | "metadata" | "auto";
  /** Name that assistive technology reads for the player region. The default is `labels.player`. */
  label?: string;
  labels?: Partial<MediaPlayerLabels>;
  /** Imperative playback methods and the underlying media element. */
  ref?: Ref<MediaPlayerHandle>;
  /** The media opened and its duration is known. */
  onLoadedMetadata?: (info: { duration: number; videoWidth: number; videoHeight: number }) => void;
  /** Playback reached the end. Not called while looping. */
  onEnded?: () => void;
  /** The media could not be opened or decoded. */
  onError?: (error: MediaPlayerError) => void;
  /** The playback state changed. */
  onStateChange?: (state: MediaPlayerState) => void;
  /** A seek finished. */
  onSeeked?: () => void;
  /** Download progress 0–1. */
  onProgress?: (progress: number) => void;
}

/** While it plays the transport controls hide after this much time without input. */
const HIDE_DELAY = 3000;
/** Progress appears only when a wait lasts longer than about 500 ms. */
const PROGRESS_DELAY = 500;
const NO_TRACKS: readonly MediaTrack[] = [];
const SKIP = 10;
const KEY_SEEK = 5;
const VOLUME_STEP = 0.1;

function mediaFailure(error: MediaError | null, labels: MediaPlayerLabels): MediaPlayerError {
  const code = error?.code ?? 0;
  const key =
    code === 1 ? "aborted" : code === 2 ? "network" : code === 3 ? "decode" : code === 4 ? "unsupported" : "unknown";
  return { code, message: labels.errors[key] };
}

/** Text of the cues active at `time` (cue markup reduced to text). */
function cueText(cues: TextTrackCueList | null, time: number): string[] {
  if (!cues) return [];
  const lines: string[] = [];
  for (const cue of Array.from(cues)) {
    if (time < cue.startTime || time >= cue.endTime) continue;
    const text = cue instanceof VTTCue ? cue.getCueAsHTML().textContent : null;
    if (text) lines.push(...text.split("\n"));
  }
  return lines;
}

/** Remembers each cue's own line setting while captions are lifted above the controls. */
const authoredLines = new WeakMap<VTTCue, VTTCue["line"]>();

function liftCues(track: TextTrack, line: number | null): void {
  for (const cue of Array.from(track.cues ?? [])) {
    if (!(cue instanceof VTTCue)) continue;
    if (!authoredLines.has(cue)) authoredLines.set(cue, cue.line);
    const authored = authoredLines.get(cue) ?? "auto";
    cue.line = line !== null && authored === "auto" ? line : authored;
  }
}

/** Picture-in-Picture icon (a small window docked in a larger one), drawn like the Metro icon set. */
function PictureInPictureGlyph(): ReactElement {
  return (
    <svg className="metro-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">
      <path d="M21 3a1 1 0 0 1 1 1v7h-2V5H4v14h6v2H3a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h18Zm0 10a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-8a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1h8Zm-1 2h-6v4h6v-4Z" />
    </svg>
  );
}

/**
 * Plays audio and video with the Metro transport controls: play/pause, a seek bar with elapsed and remaining time,
 * volume and mute, captions, Picture-in-Picture and full screen. While it plays the controls hide after 3 s
 * without input when overlaid on video, and return on pointer movement, a tap or keyboard focus. Keyboard: Space/K
 * play or pause, ←/→ seek 5 s, ↑/↓ volume, Home/End, M mute, F full screen, C captions, Esc leaves full screen. On
 * `phone` the seek bar sits on top and skip back / forward buttons flank play. Integrates with the system media
 * controls through the Media Session API.
 */
export function MediaPlayer({
  src,
  sources,
  srcObject,
  mediaType = "video",
  poster,
  autoPlay = false,
  loop = false,
  playsInline = true,
  muted: mutedProp,
  defaultMuted = false,
  onMutedChange,
  volume: volumeProp,
  defaultVolume = 1,
  onVolumeChange,
  playbackRate: rateProp,
  defaultPlaybackRate = 1,
  onPlaybackRateChange,
  currentTime: currentTimeProp,
  onCurrentTimeChange,
  fit = "contain",
  controls = true,
  fullscreen: fullscreenProp,
  defaultFullscreen = false,
  onFullscreenChange,
  fullscreenMode = "screen",
  pictureInPicture = true,
  tracks = NO_TRACKS,
  captions: captionsProp,
  defaultCaptions = null,
  onCaptionsChange,
  metadata,
  crossOrigin,
  preload = "metadata",
  label,
  labels: labelOverrides,
  onLoadedMetadata,
  onEnded,
  onError,
  onStateChange,
  onSeeked,
  onProgress,
  className,
  onKeyDown,
  onPointerMove,
  onPointerDown,
  onFocus,
  onBlur,
  ref,
  ...props
}: MediaPlayerProps): ReactElement {
  const labels: MediaPlayerLabels = { ...defaultLabels, ...labelOverrides };
  const platform = useMetroPlatform();
  const rootRef = useRef<HTMLElement>(null);
  const mediaElementRef = useRef<HTMLVideoElement & HTMLAudioElement>(null);
  const controlsRef = useRef<HTMLDivElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const [locale, setLocale] = useState<string>();
  const [state, setState] = useState<MediaPlayerState>("empty");
  const stateRef = useRef<MediaPlayerState>("empty");
  const [duration, setDuration] = useState(Number.NaN);
  const [position, setPosition] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [hasVideo, setHasVideo] = useState(false);
  const [failure, setFailure] = useState<MediaPlayerError | null>(null);
  useOpenMotion(errorRef, state === "error" && failure !== null, (element, showing) =>
    showing ? startMotion(element, [{ opacity: 0 }, { opacity: 1 }], { duration: durations.standard }) : undefined,
  );
  const [scrubbing, setScrubbing] = useState(false);
  const [idle, setIdle] = useState(false);
  const [focusWithin, setFocusWithin] = useState(false);
  const [popup, setPopup] = useState<"volume" | "captions" | null>(null);
  const [waitEpisode, setWaitEpisode] = useState(0);
  const [audioCues, setAudioCues] = useState<string[]>([]);
  const [screenMode, setScreenMode] = useState<"screen" | "window">("window");
  const screenEntered = useRef(false);
  const screenAction = useRef<"enter" | "exit" | null>(null);
  const [inPictureInPicture, setInPictureInPicture] = useState(false);
  const [pictureInPictureSupported, setPictureInPictureSupported] = useState(false);
  const [overlaysControls, setOverlaysControls] = useState(false);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const volumeButton = useRef<HTMLButtonElement>(null);
  const volumePanel = useRef<HTMLFieldSetElement>(null);
  const captionsButton = useRef<HTMLButtonElement>(null);
  const captionsPanel = useRef<HTMLDivElement>(null);
  const captionsMenuId = useId();
  const volumePanelId = useId();
  const attachPopup = useCallback(
    (element: HTMLElement, name: "volume" | "captions"): (() => void) =>
      bindPopoverMotion(element, {
        play: (opening) => startPopoverMotion(element, opening, { from: "0 0.5rem", enterDuration: durations.quick }),
        onToggle(open) {
          if (!open) setPopup((current) => (current === name ? null : current));
        },
      }),
    [],
  );
  const attachVolume = useCallback(
    (node: HTMLFieldSetElement | null) => {
      volumePanel.current = node;
      if (!node) return;
      const cleanup = attachPopup(node, "volume");
      return () => {
        cleanup();
        volumePanel.current = null;
      };
    },
    [attachPopup],
  );
  const attachCaptions = useCallback(
    (node: HTMLDivElement | null) => {
      captionsPanel.current = node;
      if (!node) return;
      const cleanup = attachPopup(node, "captions");
      return () => {
        cleanup();
        captionsPanel.current = null;
      };
    },
    [attachPopup],
  );

  const [muted, setMuted] = useControllableState({
    value: mutedProp,
    defaultValue: defaultMuted,
    onChange: onMutedChange,
  });
  const [volume, setVolume] = useControllableState({
    value: volumeProp,
    defaultValue: defaultVolume,
    onChange: onVolumeChange,
  });
  const [rate, setRate] = useControllableState({
    value: rateProp,
    defaultValue: defaultPlaybackRate,
    onChange: onPlaybackRateChange,
  });
  const [fullscreen, setFullscreen] = useControllableState({
    value: fullscreenProp,
    defaultValue: defaultFullscreen,
    onChange: onFullscreenChange,
  });
  const [captions, setCaptions] = useControllableState<string | null>({
    value: captionsProp,
    defaultValue: defaultCaptions,
    onChange: onCaptionsChange,
  });

  const isAudio = mediaType === "audio";
  const fullscreenActive = fullscreen && !isAudio;
  const wantsScreen = fullscreenActive && fullscreenMode === "screen";
  const failed = state === "error";
  const hasSource = Boolean(src) || Boolean(srcObject) || Boolean(sources?.length);
  const live = Boolean(srcObject) || duration === Number.POSITIVE_INFINITY;
  const seekable = !failed && !live && Number.isFinite(duration) && duration > 0;

  useLayoutEffect(() => {
    setLocale(localeOf(rootRef.current, props.lang));
    setPictureInPictureSupported("pictureInPictureEnabled" in document && document.pictureInPictureEnabled);
  }, [props.lang]);

  const signal = useEvent((name: MediaSignal) => {
    const media = mediaElementRef.current;
    if (!media) return;
    const next = nextMediaState(stateRef.current, name, {
      paused: media.paused,
      readyState: media.readyState,
      hasSource,
    });
    if (next === stateRef.current) return;
    stateRef.current = next;
    setState(next);
    // Playback starts with the controls on screen; they hide after the usual wait.
    if (next === "playing") setIdle(false);
    if (next === "loading" || next === "buffering") setWaitEpisode((episode) => episode + 1);
    onStateChange?.(next);
  });

  // Imperative API
  const play = useCallback(async (): Promise<void> => {
    const media = mediaElementRef.current;
    if (!media) return;
    try {
      await media.play();
    } catch (error) {
      // Keep the media paused for NotAllowedError (autoplay blocked) or AbortError (a new load). Neither counts as a playback failure.
      if (!(error instanceof DOMException)) throw error;
    }
  }, []);
  const pause = useCallback((): void => mediaElementRef.current?.pause(), []);
  const seek = useCallback((seconds: number): void => {
    const media = mediaElementRef.current;
    if (!media || !Number.isFinite(seconds) || !Number.isFinite(media.duration)) return;
    const next = clamp(seconds, 0, media.duration);
    if (media.currentTime !== next) media.currentTime = next;
    setPosition(media.currentTime);
  }, []);
  const stop = useCallback((): void => {
    const media = mediaElementRef.current;
    if (!media) return;
    media.pause();
    if (Number.isFinite(media.duration)) media.currentTime = 0;
    setPosition(0);
    signal("stop");
  }, [signal]);
  const togglePlay = useEvent((): void => {
    const media = mediaElementRef.current;
    if (!media || !hasSource || stateRef.current === "error") return;
    if (media.paused || media.ended) void play();
    else pause();
  });

  useImperativeHandle(
    ref,
    () => ({
      get element() {
        return mediaElementRef.current;
      },
      get state() {
        return stateRef.current;
      },
      play,
      pause,
      stop,
      seek,
    }),
    [play, pause, stop, seek],
  );

  // Controlled media properties
  const attachMedia = useEvent((media: (HTMLVideoElement & HTMLAudioElement) | null): void => {
    mediaElementRef.current = media;
    if (media && srcObject) media.srcObject = srcObject;
  });
  useEffect(() => {
    const media = mediaElementRef.current;
    if (media) media.muted = muted;
  }, [muted]);
  useEffect(() => {
    const media = mediaElementRef.current;
    if (media) media.volume = clamp(volume, 0, 1);
  }, [volume]);
  useEffect(() => {
    const media = mediaElementRef.current;
    if (!media) return;
    media.defaultPlaybackRate = rate;
    media.playbackRate = rate;
  }, [rate]);
  useEffect(() => {
    const media = mediaElementRef.current;
    if (media && media.srcObject !== (srcObject ?? null)) media.srcObject = srcObject ?? null;
  }, [srcObject]);
  const sourcesKey = JSON.stringify(sources?.map((source) => [source.src, source.type]) ?? []);
  const previousSource = useRef({ src, sourcesKey });
  useEffect(() => {
    const previous = previousSource.current;
    previousSource.current = { src, sourcesKey };
    // Setting src or srcObject starts native selection. Removing src or changing only its child
    // candidates requires load() to release the previous media and select the new source.
    if (!src && !srcObject && (previous.src || previous.sourcesKey !== sourcesKey)) mediaElementRef.current?.load();
  }, [src, sourcesKey, srcObject]);
  useEffect(() => {
    const media = mediaElementRef.current;
    if (!media || currentTimeProp === undefined || !Number.isFinite(media.duration)) return;
    if (Math.abs(media.currentTime - currentTimeProp) > 0.5) {
      media.currentTime = clamp(currentTimeProp, 0, media.duration);
      setPosition(media.currentTime);
    }
  }, [currentTimeProp]);

  // Auto-hide
  useLayoutEffect(() => {
    const root = rootRef.current;
    const bar = controlsRef.current;
    if (!root || !bar) {
      setOverlaysControls(false);
      return;
    }
    const update = (): void => {
      const overlay = getComputedStyle(bar).position === "absolute";
      setOverlaysControls(overlay);
      if (!overlay) setIdle(false);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(root);
    return () => observer.disconnect();
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- these states can change the bar's CSS positioning without resizing the player
  }, [controls, failed, fullscreenActive, inPictureInPicture, isAudio, platform]);
  const autoHide = overlaysControls && state === "playing";
  const scheduleHide = useCallback((): void => {
    clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setIdle(true), HIDE_DELAY);
  }, []);
  // Input shows the controls again and restarts the wait before they hide.
  const poke = (): void => {
    setIdle(false);
    if (autoHide) scheduleHide();
    else clearTimeout(hideTimer.current);
  };
  useEffect(() => {
    if (!autoHide) return;
    scheduleHide();
    return () => clearTimeout(hideTimer.current);
  }, [autoHide, scheduleHide]);
  const controlsVisible =
    controls &&
    (!overlaysControls || !idle || keepsControlsVisible(state) || focusWithin || popup !== null || scrubbing);
  useOpenMotion(controlsRef, controlsVisible, (element, showing) =>
    startMotion(element, [{ opacity: showing ? 0 : 1 }, { opacity: showing ? 1 : 0 }], {
      duration: durations.standard,
    }),
  );

  // Captions: video shows the track natively (styled with::cue); audio prints the active cues.
  const stableTracks = useStableValue(tracks);
  useEffect(() => {
    const media = mediaElementRef.current;
    if (!media) return;
    const wanted = stableTracks.find((track) => track.srcLang === captions)?.srcLang ?? null;
    let selected: HTMLTrackElement | undefined;
    for (const element of Array.from(media.querySelectorAll("track"))) {
      const chosen = wanted !== null && element.srclang === wanted;
      element.track.mode = chosen ? (isAudio ? "hidden" : "showing") : "disabled";
      if (chosen) selected = element;
    }
    setAudioCues([]);
    if (!selected || !isAudio) return;
    const element = selected;
    const update = (): void => setAudioCues(cueText(element.track.cues, media.currentTime));
    update();
    element.addEventListener("load", update);
    element.track.addEventListener("cuechange", update);
    media.addEventListener("seeked", update);
    return () => {
      element.removeEventListener("load", update);
      element.track.removeEventListener("cuechange", update);
      media.removeEventListener("seeked", update);
    };
  }, [captions, stableTracks, isAudio]);

  // Lift video captions above the transport bar while it is on screen.
  useEffect(() => {
    const media = mediaElementRef.current;
    if (!media || isAudio || !stableTracks.some((track) => track.srcLang === captions)) return;
    const element = Array.from(media.querySelectorAll("track")).find((track) => track.srclang === captions);
    if (!element) return;
    const bar = controlsRef.current;
    const apply = (): void => {
      const height = controlsVisible && bar && getComputedStyle(bar).position === "absolute" ? bar.offsetHeight : 0;
      liftCues(element.track, height > 0 ? liftedCueLine(height, media.clientHeight) : null);
    };
    apply();
    element.addEventListener("load", apply);
    const observer = new ResizeObserver(apply);
    observer.observe(media);
    if (bar) observer.observe(bar);
    return () => {
      observer.disconnect();
      element.removeEventListener("load", apply);
    };
  }, [captions, controlsVisible, isAudio, stableTracks]);

  const toggleCaptions = useEvent((): void => {
    if (tracks.length === 0) return;
    setCaptions((current) => (current === null ? (tracks[0]?.srcLang ?? null) : null));
  });

  const wantsNativeFullscreen = useEvent((root: HTMLElement): boolean => rootRef.current === root && wantsScreen);
  const syncScreenMode = useEvent((root: HTMLElement): void => {
    const entered = root.ownerDocument.fullscreenElement === root;
    const leftScreen = screenEntered.current && !entered;
    screenEntered.current = entered;
    if (rootRef.current !== root) return;
    setScreenMode(entered ? "screen" : "window");
    if (leftScreen && wantsScreen && screenAction.current !== "exit") setFullscreen(false);
  });
  const applyFullscreen = useEvent(async function reconcileFullscreen(
    root: HTMLElement,
    desired: boolean,
  ): Promise<void> {
    if (screenAction.current !== null) return;
    const document = root.ownerDocument;
    if (desired === (document.fullscreenElement === root)) return;
    if (desired && (!document.fullscreenEnabled || typeof root.requestFullscreen !== "function")) return;
    screenAction.current = desired ? "enter" : "exit";
    try {
      if (desired) await root.requestFullscreen({ navigationUI: "hide" });
      else await document.exitFullscreen();
    } catch {
      // A denied request leaves the CSS window layout available.
      return;
    } finally {
      syncScreenMode(root);
      screenAction.current = null;
    }
    const next = wantsNativeFullscreen(root);
    if (next !== desired) await reconcileFullscreen(root, next);
  });
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const document = root.ownerDocument;
    const onChange = (): void => syncScreenMode(root);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, [syncScreenMode]);
  useEffect(() => {
    const root = rootRef.current;
    if (root) void applyFullscreen(root, wantsScreen);
  }, [wantsScreen, applyFullscreen]);
  const toggleFullscreen = useEvent((): void => setFullscreen((current) => !current));

  // Picture-in-Picture
  const togglePictureInPicture = useEvent(async (): Promise<void> => {
    const media = mediaElementRef.current;
    if (!media || isAudio) return;
    try {
      if (document.pictureInPictureElement === media) await document.exitPictureInPicture();
      else await media.requestPictureInPicture();
    } catch {
      // Refused (no video frames yet, or no user gesture): nothing changes.
    }
  });
  useEffect(() => {
    const video = mediaElementRef.current;
    if (isAudio || !video) {
      setInPictureInPicture(false);
      return;
    }
    const enter = (): void => setInPictureInPicture(true);
    const leave = (): void => setInPictureInPicture(false);
    video.addEventListener("enterpictureinpicture", enter);
    video.addEventListener("leavepictureinpicture", leave);
    return () => {
      video.removeEventListener("enterpictureinpicture", enter);
      video.removeEventListener("leavepictureinpicture", leave);
    };
  }, [isAudio]);

  // System media controls (Media Session API)
  const playing = state === "playing" || state === "buffering";
  const sessionInfo = useStableValue({
    title: metadata?.title ?? label ?? labels.player,
    artist: metadata?.artist ?? "",
    album: metadata?.album ?? "",
    artwork: [...(metadata?.artwork ?? (poster ? [{ src: poster }] : []))],
  });
  useMediaSession(
    playing || state === "paused",
    playing,
    sessionInfo,
    {
      play: () => void play(),
      pause,
      stop,
      seekbackward: (details) => seek((mediaElementRef.current?.currentTime ?? 0) - (details.seekOffset ?? SKIP)),
      seekforward: (details) => seek((mediaElementRef.current?.currentTime ?? 0) + (details.seekOffset ?? SKIP)),
      seekto: (details) => seek(details.seekTime ?? 0),
    },
    seekable ? { duration, position: clamp(position, 0, duration), playbackRate: rate } : undefined,
  );

  // Delayed wait indicator
  const waiting = state === "loading" || state === "buffering";
  const showProgress = useDelayedFlag(waiting, waitEpisode, PROGRESS_DELAY);

  // Media events
  const onSignal = (name: MediaSignal) => (): void => signal(name);
  const resetMedia = (event: "emptied" | "loadstart"): void => {
    setFailure(null);
    setHasVideo(false);
    setPosition(0);
    setBuffered(0);
    setDuration(Number.NaN);
    setAudioCues([]);
    signal(event);
  };
  const handleLoadedMetadata = (event: SyntheticEvent<HTMLMediaElement>): void => {
    const media = event.currentTarget;
    const videoWidth = media instanceof HTMLVideoElement ? media.videoWidth : 0;
    const videoHeight = media instanceof HTMLVideoElement ? media.videoHeight : 0;
    media.muted = muted;
    media.volume = clamp(volume, 0, 1);
    media.defaultPlaybackRate = rate;
    media.playbackRate = rate;
    if (currentTimeProp !== undefined && Number.isFinite(media.duration) && currentTimeProp > 0)
      media.currentTime = clamp(currentTimeProp, 0, media.duration);
    setDuration(media.duration);
    setHasVideo(!isAudio && videoWidth > 0);
    signal("loadedmetadata");
    onLoadedMetadata?.({
      duration: media.duration,
      videoWidth,
      videoHeight,
    });
  };
  const handleTimeUpdate = (event: SyntheticEvent<HTMLMediaElement>): void => {
    const media = event.currentTarget;
    if (!scrubbing) setPosition(media.currentTime);
    onCurrentTimeChange?.(media.currentTime);
    if (isAudio && captions !== null) {
      const element = Array.from(media.querySelectorAll("track")).find((track) => track.srclang === captions);
      if (element) setAudioCues(cueText(element.track.cues, media.currentTime));
    }
  };
  const handleProgress = (event: SyntheticEvent<HTMLMediaElement>): void => {
    const media = event.currentTarget;
    const next = downloadProgress(media.buffered, media.duration);
    setBuffered(next);
    onProgress?.(next);
  };
  const fail = (error: MediaPlayerError): void => {
    setFailure(error);
    signal("error");
    onError?.(error);
  };
  const handleError = (event: SyntheticEvent<HTMLMediaElement>): void => {
    if (event.currentTarget.error) fail(mediaFailure(event.currentTarget.error, labels));
  };
  const handleSourceError = (): void => {
    // A failing <source> does not raise `error` on the media; fail once no candidate is left.
    const media = mediaElementRef.current;
    if (media?.networkState === HTMLMediaElement.NETWORK_NO_SOURCE)
      fail({ code: 4, message: labels.errors.unsupported });
  };
  const handleVolumeEvent = (event: SyntheticEvent<HTMLMediaElement>): void => {
    setMuted(event.currentTarget.muted);
    setVolume(event.currentTarget.volume);
  };
  const handleRateEvent = (event: SyntheticEvent<HTMLMediaElement>): void => {
    if (event.currentTarget.playbackRate > 0) setRate(event.currentTarget.playbackRate);
  };
  const handleEnded = (): void => {
    signal("ended");
    onEnded?.();
  };
  const handleSeeked = (): void => {
    signal("seeked");
    onSeeked?.();
  };
  const retry = (): void => {
    const error = errorRef.current;
    if (error?.contains(error.ownerDocument.activeElement)) rootRef.current?.focus({ preventScroll: true });
    setFailure(null);
    mediaElementRef.current?.load();
  };

  // Volume
  const changeVolume = useEvent((next: number): void => {
    const value = clamp(Math.round(next * 100) / 100, 0, 1);
    setVolume(value);
    if (muted && value > 0) setMuted(false);
  });
  const toggleMute = useEvent((): void => setMuted((current) => !current));

  // Flyouts (Popover API, anchored to their buttons). A flyout closes when its panel is no longer rendered.
  const openPopup = !controls || (popup === "captions" && tracks.length < 2) ? null : popup;
  if (popup !== openPopup) setPopup(openPopup);
  useLayoutEffect(() => {
    setPopover(volumePanel.current, openPopup === "volume", volumeButton.current);
    setPopover(captionsPanel.current, openPopup === "captions", captionsButton.current);
    if (openPopup === "volume") volumePanel.current?.querySelector<HTMLElement>("input")?.focus();
    if (openPopup === "captions") {
      const panel = captionsPanel.current;
      (
        panel?.querySelector<HTMLElement>('[aria-checked="true"]') ??
        panel?.querySelector<HTMLElement>("[role=menuitemradio]")
      )?.focus();
    }
  }, [openPopup]);
  useDismiss(popup === "volume", volumePanel, volumeButton, () => setPopup(null));
  useDismiss(popup === "captions", captionsPanel, captionsButton, () => setPopup(null));
  const togglePopup = (name: "volume" | "captions"): void => setPopup((current) => (current === name ? null : name));

  const onCaptionsMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>("[role=menuitemradio]"));
    const index = items.findIndex((item) => item === document.activeElement);
    let next: HTMLElement | undefined;
    if (event.key === "ArrowDown") next = items[(index + 1) % items.length];
    else if (event.key === "ArrowUp") next = items[(index - 1 + items.length) % items.length];
    else if (event.key === "Home") next = items[0];
    else if (event.key === "End") next = items.at(-1);
    else if (event.key === "Tab") setPopup(null);
    if (next) {
      event.preventDefault();
      next.focus();
    }
  };
  const chooseCaptions = (lang: string | null): void => {
    setCaptions(lang);
    setPopup(null);
    captionsButton.current?.focus();
  };

  // Keyboard shortcuts on the whole player
  const handleKeyDown = (event: KeyboardEvent<HTMLElement>): void => {
    poke();
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
    const { target } = event;
    if (!(target instanceof Element) || target.closest(".metro-media-player-popup")) return;
    const onButton = target.closest("button") !== null;
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    let handled = true;
    if ((key === " " && !onButton) || key === "k") togglePlay();
    else if (seekable && (key === "ArrowRight" || key === "ArrowLeft")) {
      const forward = (key === "ArrowRight") !== rtl;
      seek(position + (forward ? KEY_SEEK : -KEY_SEEK));
    } else if (key === "ArrowUp") changeVolume(volume + VOLUME_STEP);
    else if (key === "ArrowDown") changeVolume(volume - VOLUME_STEP);
    else if (key === "Home" && seekable) seek(0);
    else if (key === "End" && seekable) seek(duration);
    else if (key === "m") toggleMute();
    else if (key === "f" && !isAudio) toggleFullscreen();
    else if (key === "c" && tracks.length > 0) toggleCaptions();
    else if (key === "Escape" && fullscreen) setFullscreen(false);
    else handled = false;
    if (handled) event.preventDefault();
  };

  // Render
  const elapsedText = formatClock(position, locale, duration);
  const remainingText = seekable ? formatRemaining(duration - position, locale, duration) : "";
  const spoken = seekable
    ? labels.position(formatSpokenDuration(position, locale), formatSpokenDuration(duration, locale))
    : formatSpokenDuration(position, locale);
  const showPoster =
    Boolean(poster) && (isAudio || !hasVideo || state === "empty" || state === "loading" || state === "error");
  const audible = !muted && volume > 0;
  const singleTrack = tracks.length === 1;
  const currentTrackLabel = tracks.find((track) => track.srcLang === captions)?.label;
  const showPictureInPicture = pictureInPicture && pictureInPictureSupported && !isAudio && hasVideo;

  const MediaTag = isAudio ? "audio" : "video";
  const media = (
    <MediaTag
      ref={attachMedia}
      className="metro-media-player-media"
      src={src === "" ? undefined : src}
      autoPlay={autoPlay}
      muted={muted}
      loop={loop}
      preload={preload}
      crossOrigin={crossOrigin}
      playsInline={playsInline}
      style={{ objectFit: fit }}
      onEmptied={() => resetMedia("emptied")}
      onLoadStart={() => resetMedia("loadstart")}
      onSuspend={preload === "none" && !autoPlay ? onSignal("suspend") : undefined}
      onLoadedMetadata={handleLoadedMetadata}
      onDurationChange={(event) => setDuration(event.currentTarget.duration)}
      onPlay={onSignal("play")}
      onPlaying={onSignal("playing")}
      onWaiting={onSignal("waiting")}
      onPause={onSignal("pause")}
      onEnded={handleEnded}
      onError={handleError}
      onSeeked={handleSeeked}
      onTimeUpdate={handleTimeUpdate}
      onProgress={handleProgress}
      onVolumeChange={handleVolumeEvent}
      onRateChange={handleRateEvent}
    >
      {sources?.map((source) => (
        <source
          key={`${source.src}|${source.type ?? ""}`}
          src={source.src}
          type={source.type}
          onError={handleSourceError}
        />
      ))}
      {tracks.map((track) => (
        <track
          key={`${track.srcLang}|${track.src}`}
          src={track.src}
          srcLang={track.srcLang}
          label={track.label}
          kind={track.kind ?? "captions"}
        />
      ))}
    </MediaTag>
  );

  return (
    <section
      {...props}
      ref={rootRef}
      tabIndex={props.tabIndex ?? (controls ? 0 : -1)}
      aria-label={label ?? labels.player}
      aria-busy={waiting || undefined}
      className={classes(
        "metro-media-player",
        `metro-media-player--${mediaType}`,
        `metro-media-player--${platform}`,
        fullscreenActive && "metro-media-player--fullscreen",
        className,
      )}
      data-state={state}
      data-fullscreen={fullscreenActive ? (wantsScreen ? screenMode : "window") : undefined}
      data-controls={controls ? (controlsVisible ? "visible" : "hidden") : undefined}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        if (controls) handleKeyDown(event);
      }}
      onPointerMove={(event) => {
        onPointerMove?.(event);
        if (event.pointerType === "mouse") poke();
      }}
      onPointerDown={(event) => {
        onPointerDown?.(event);
        const onSurface =
          event.target instanceof Element && event.target.closest(".metro-media-player-surface") !== null;
        if (event.pointerType !== "mouse" && onSurface && controlsVisible && overlaysControls && state === "playing") {
          // A tap on the picture hides the controls while it plays; the next tap brings them back.
          clearTimeout(hideTimer.current);
          setIdle(true);
        } else poke();
      }}
      onFocus={(event) => {
        onFocus?.(event);
        setFocusWithin(true);
        poke();
      }}
      onBlur={(event) => {
        onBlur?.(event);
        if (!event.currentTarget.contains(event.relatedTarget)) setFocusWithin(false);
      }}
    >
      <div className="metro-media-player-surface">
        {media}
        {showPoster && <img className="metro-media-player-poster" src={poster} alt="" style={{ objectFit: fit }} />}
        {inPictureInPicture && (
          <div className="metro-media-player-notice">
            <Text textStyle="caption">{labels.pictureInPicture}</Text>
          </div>
        )}
        {showProgress && <MediaProgress label={state === "loading" ? labels.loading : labels.buffering} />}
        {state === "error" && failure && (
          <div ref={errorRef} className="metro-media-player-error" role="alert">
            <Icon name="warning" />
            <Text as="p" textStyle="subtitle">
              {labels.errorTitle}
            </Text>
            <Text as="p" textStyle="caption">
              {failure.message}
            </Text>
            <Button onClick={retry}>{labels.retry}</Button>
          </div>
        )}
      </div>
      {isAudio && audioCues.length > 0 && (
        <div className="metro-media-player-captions" lang={captions ?? undefined}>
          <span className="metro-media-player-caption-line">{audioCues.join("\n")}</span>
        </div>
      )}

      {controls && (
        <div
          ref={controlsRef}
          className="metro-media-player-controls"
          inert={!controlsVisible}
          data-visible={controlsVisible ? "" : undefined}
        >
          <div className="metro-media-player-timeline">
            <span className="metro-media-player-time" aria-hidden="true">
              {live && !seekable ? labels.live : elapsedText}
            </span>
            <MediaSlider
              className="metro-media-player-seek"
              label={labels.seek}
              value={seekable ? position : 0}
              max={seekable ? duration : 0}
              step={KEY_SEEK}
              largeStep={Math.max(KEY_SEEK, (seekable ? duration : 0) / 10)}
              valueText={spoken}
              buffered={seekable ? buffered : undefined}
              disabled={!seekable}
              onScrubChange={setScrubbing}
              onValueChange={seek}
              onValueCommit={(value) => {
                seek(value);
                onCurrentTimeChange?.(value);
              }}
            />
            {seekable && (
              <span className="metro-media-player-time metro-media-player-time--remaining" aria-hidden="true">
                {remainingText}
              </span>
            )}
          </div>
          <div className="metro-media-player-buttons">
            <div className="metro-media-player-transport">
              {platform === "phone" && (
                <IconButton
                  icon="skip-back"
                  label={labels.skipBack}
                  disabled={!seekable}
                  onClick={() => seek(position - SKIP)}
                />
              )}
              <IconButton
                icon={playing ? "pause" : "play"}
                label={playing ? labels.pause : labels.play}
                disabled={!hasSource || state === "error"}
                onClick={togglePlay}
              />
              {platform === "phone" && (
                <IconButton
                  icon="skip-forward"
                  label={labels.skipForward}
                  disabled={!seekable}
                  onClick={() => seek(position + SKIP)}
                />
              )}
            </div>
            <div className="metro-media-player-options">
              {tracks.length > 0 &&
                (singleTrack ? (
                  <IconButton
                    ref={captionsButton}
                    icon="captions"
                    label={labels.captions}
                    aria-pressed={captions !== null}
                    onClick={toggleCaptions}
                  />
                ) : (
                  <div className="metro-media-player-anchor metro-media-player-anchor--captions">
                    <IconButton
                      ref={captionsButton}
                      icon="captions"
                      label={currentTrackLabel ? `${labels.captions}: ${currentTrackLabel}` : labels.captions}
                      aria-haspopup="menu"
                      aria-expanded={popup === "captions"}
                      aria-controls={captionsMenuId}
                      data-state={popup === "captions" ? "open" : undefined}
                      onClick={() => togglePopup("captions")}
                    />
                  </div>
                ))}
              <div className="metro-media-player-anchor metro-media-player-anchor--volume">
                <IconButton
                  ref={volumeButton}
                  icon={audible ? "volume" : "mute"}
                  label={labels.volume}
                  aria-expanded={popup === "volume"}
                  aria-controls={volumePanelId}
                  data-state={popup === "volume" ? "open" : undefined}
                  onClick={() => togglePopup("volume")}
                />
              </div>
              {showPictureInPicture && (
                <button
                  type="button"
                  className="metro-target metro-icon-button"
                  aria-label={labels.pictureInPicture}
                  aria-pressed={inPictureInPicture}
                  onClick={() => void togglePictureInPicture()}
                >
                  <span className="metro-icon-button-glyph">
                    <PictureInPictureGlyph />
                  </span>
                </button>
              )}
              {!isAudio && (
                <IconButton
                  icon={fullscreenActive ? "exit-full-screen" : "full-screen"}
                  label={fullscreenActive ? labels.exitFullScreen : labels.fullScreen}
                  aria-pressed={fullscreenActive}
                  onClick={toggleFullscreen}
                />
              )}
            </div>
          </div>

          {tracks.length > 1 && (
            <div
              ref={attachCaptions}
              id={captionsMenuId}
              popover="auto"
              role="menu"
              tabIndex={-1}
              aria-label={labels.captions}
              className="metro-media-player-popup metro-media-player-menu"
              onKeyDown={onCaptionsMenuKeyDown}
            >
              {[{ srcLang: null, label: labels.captionsOff }, ...tracks].map((track) => (
                <button
                  key={track.srcLang ?? ""}
                  type="button"
                  role="menuitemradio"
                  aria-checked={captions === track.srcLang}
                  tabIndex={-1}
                  className="metro-media-player-menu-item metro-target"
                  onClick={() => chooseCaptions(track.srcLang)}
                >
                  <span className="metro-media-player-menu-check" aria-hidden="true">
                    {captions === track.srcLang && <Icon name="check" />}
                  </span>
                  {track.label}
                </button>
              ))}
            </div>
          )}
          <fieldset
            ref={attachVolume}
            id={volumePanelId}
            popover="auto"
            aria-label={labels.volume}
            className="metro-media-player-popup metro-media-player-volume"
          >
            <IconButton
              icon={muted ? "mute" : "volume"}
              label={labels.mute}
              aria-pressed={muted}
              onClick={toggleMute}
            />
            <MediaSlider
              className="metro-media-player-volume-slider"
              label={labels.volume}
              value={muted ? 0 : volume * 100}
              max={100}
              step={VOLUME_STEP * 100}
              largeStep={25}
              valueText={formatPercent(muted ? 0 : volume, locale)}
              onValueChange={(value) => changeVolume(value / 100)}
            />
            <span className="metro-media-player-volume-value" aria-hidden="true">
              {formatPercent(muted ? 0 : volume, locale)}
            </span>
          </fieldset>
        </div>
      )}
    </section>
  );
}
