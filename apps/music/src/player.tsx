import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactElement, ReactNode } from "react";

import { albumOf, artistOf, requireAlbum, tracks } from "./catalog.js";
import type { Track } from "./catalog.js";
import { libraryNow, useLibrary } from "./library.js";
import type { SynthRequest, SynthResult } from "./synthesis-worker.js";
import { renderTrack } from "./synthesis.js";

export type Repeat = "off" | "all" | "one";

interface QueueState {
  readonly trackIds: readonly string[];
  /** Play order: indexes into `trackIds`. Shuffle reorders it and keeps the current song first. */
  readonly order: readonly number[];
  readonly position: number;
  readonly shuffle: boolean;
  readonly repeat: Repeat;
}

export interface Player {
  /** Songs in play order. */
  readonly queue: readonly Track[];
  readonly position: number;
  readonly current: Track | undefined;
  readonly playing: boolean;
  readonly pending: boolean;
  readonly loading: boolean;
  readonly seekable: boolean;
  readonly error: string;
  readonly shuffle: boolean;
  readonly repeat: Repeat;
  readonly volume: number;
  readonly muted: boolean;
  readonly play: (trackIds: readonly string[], start?: number, options?: { shuffle?: boolean }) => void;
  readonly enqueue: (trackIds: readonly string[]) => void;
  readonly playAt: (position: number) => void;
  readonly removeAt: (position: number) => void;
  readonly clear: () => void;
  readonly toggle: () => void;
  readonly next: () => void;
  readonly previous: () => void;
  readonly setShuffle: (shuffle: boolean) => void;
  readonly cycleRepeat: () => void;
  readonly setVolume: (percent: number) => void;
  readonly toggleMute: () => void;
  readonly seek: (seconds: number) => void;
  readonly observeTime: (update: (seconds: number) => void) => () => void;
  readonly announce: (text: string) => void;
}

const queueKey = "metro-music:queue:v1";
const cacheLimit = 5;
const cache = new Map<string, string>();
const pendingSources = new Map<string, Promise<string>>();
const waiting = new Map<string, { resolve: (url: string) => void; reject: (cause: unknown) => void }>();
let worker: Worker | null | undefined;

function synthWorker(): Worker | null {
  if (worker !== undefined) return worker;
  try {
    worker = new Worker(new URL("./synthesis-worker.ts", import.meta.url), { type: "module" });
    worker.addEventListener("message", (event: MessageEvent<SynthResult>) => {
      const request = waiting.get(event.data.id);
      waiting.delete(event.data.id);
      request?.resolve(URL.createObjectURL(event.data.audio));
    });
    worker.addEventListener("error", () => {
      worker?.terminate();
      for (const request of waiting.values()) request.reject(new Error("The generator stopped."));
      waiting.clear();
      worker = null;
    });
  } catch {
    worker = null;
  }
  return worker;
}

/** The generated audio of a song, rendered off the main thread and kept for the last few songs. */
async function audioSource(track: Track): Promise<string> {
  const cached = cache.get(track.id);
  if (cached) {
    cache.delete(track.id);
    cache.set(track.id, cached);
    return cached;
  }
  const pending = pendingSources.get(track.id);
  if (pending) return pending;

  const { seconds, tempo, root, pattern } = track;
  const synth = synthWorker();
  const promise = synth
    ? new Promise<string>((resolve, reject) => {
        waiting.set(track.id, { resolve, reject });
        const request: SynthRequest = { id: track.id, spec: { seconds, tempo, root, pattern } };
        // oxlint-disable-next-line unicorn/require-post-message-target-origin -- a worker has no target origin
        synth.postMessage(request);
      })
    : Promise.resolve().then(() => URL.createObjectURL(renderTrack({ seconds, tempo, root, pattern })));
  pendingSources.set(track.id, promise);
  try {
    const url = await promise;
    cache.set(track.id, url);
    if (cache.size > cacheLimit) {
      const oldest = cache.entries().next().value;
      if (oldest) {
        cache.delete(oldest[0]);
        setTimeout(() => URL.revokeObjectURL(oldest[1]), 60_000);
      }
    }
    return url;
  } finally {
    waiting.delete(track.id);
    pendingSources.delete(track.id);
  }
}

function ignore(): void {
  // Nothing to clean up before the audio element exists.
}

function playbackError(cause: unknown): string {
  return cause instanceof DOMException && cause.name === "NotAllowedError"
    ? "Select Play to start listening."
    : "This song couldn't play. Try another song.";
}

function shuffled(count: number, first: number): number[] {
  const rest = Array.from({ length: count }, (_, index) => index).filter((index) => index !== first);
  for (let index = rest.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1));
    const value = rest[index] ?? 0;
    rest[index] = rest[swap] ?? 0;
    rest[swap] = value;
  }
  return count === 0 ? [] : [first, ...rest];
}

function identity(count: number): number[] {
  return Array.from({ length: count }, (_, index) => index);
}

function defaultQueue(): QueueState {
  const album = requireAlbum("distance-in-stereo");
  const trackIds = album.tracks.map((track) => track.id);
  return { trackIds, order: identity(trackIds.length), position: 0, shuffle: false, repeat: "off" };
}

function isQueue(value: unknown): value is QueueState {
  if (typeof value !== "object" || value === null || !("order" in value) || !Array.isArray(value.order)) return false;
  const { order } = value;
  return (
    "trackIds" in value &&
    Array.isArray(value.trackIds) &&
    order.length === value.trackIds.length &&
    new Set(order).size === order.length &&
    order.every((index) => Number.isInteger(index) && index >= 0 && index < order.length) &&
    "position" in value &&
    typeof value.position === "number" &&
    Number.isInteger(value.position) &&
    value.position >= 0 &&
    value.position < Math.max(order.length, 1) &&
    "shuffle" in value &&
    typeof value.shuffle === "boolean" &&
    "repeat" in value &&
    (value.repeat === "off" || value.repeat === "one" || value.repeat === "all")
  );
}

function restoreQueue(): QueueState {
  if (!libraryNow().preferences.rememberQueue) return defaultQueue();
  try {
    const stored = localStorage.getItem(queueKey);
    const parsed: unknown = stored ? JSON.parse(stored) : null;
    if (isQueue(parsed) && parsed.trackIds.every((id) => tracks.has(id))) return parsed;
  } catch {
    // Fall back to the default list.
  }
  return defaultQueue();
}

const playerContext = createContext<Player | null>(null);

export function usePlayer(): Player {
  const value = useContext(playerContext);
  if (!value) throw new Error("Music needs a PlayerProvider.");
  return value;
}

export function PlayerProvider({ children }: { children: ReactNode }): ReactElement {
  const audio = useRef<HTMLAudioElement>(null);
  const loadedId = useRef<string | null>(null);
  const requestToken = useRef(0);
  const [queueState, setQueueState] = useState(restoreQueue);
  const [request, setRequest] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [seekable, setSeekable] = useState(false);
  const [error, setError] = useState("");
  const [volume, setVolumeState] = useState(80);
  const [muted, setMuted] = useState(false);
  const [announcement, setAnnouncement] = useState({ text: "", count: 0 });
  const { preferences } = useLibrary();

  const queue = useMemo(
    () =>
      queueState.order.flatMap((index) => {
        const track = tracks.get(queueState.trackIds[index] ?? "");
        return track ? [track] : [];
      }),
    [queueState],
  );
  const current = queue[queueState.position];
  const currentId = current?.id;

  useEffect(() => {
    try {
      if (preferences.rememberQueue) localStorage.setItem(queueKey, JSON.stringify(queueState));
      else localStorage.removeItem(queueKey);
    } catch {
      // The list still plays without storage.
    }
  }, [queueState, preferences.rememberQueue]);

  useEffect(() => {
    const element = audio.current;
    if (!element) return;
    element.volume = volume / 100;
    element.muted = muted;
  }, [volume, muted]);

  useEffect(() => {
    const element = audio.current;
    if (!element || !currentId || request === null) return;
    const track = tracks.get(currentId);
    if (!track) return;
    let active = true;
    const currentRequest = (): boolean => active && requestToken.current === request;
    const slow = setTimeout(() => {
      if (currentRequest()) setLoading(true);
    }, 300);
    audioSource(track)
      .then((url) => {
        if (!currentRequest()) return;
        element.src = url;
        loadedId.current = currentId;
        return element.play();
      })
      .catch((cause: unknown) => {
        if (!currentRequest() || (cause instanceof DOMException && cause.name === "AbortError")) return;
        setPlaying(false);
        setError(playbackError(cause));
      })
      .finally(() => {
        clearTimeout(slow);
        if (currentRequest()) {
          setRequest(null);
          setLoading(false);
        }
      });
    return () => {
      active = false;
      clearTimeout(slow);
    };
  }, [currentId, request]);

  const reset = useCallback((): number => {
    const token = ++requestToken.current;
    const element = audio.current;
    loadedId.current = null;
    element?.pause();
    if (element?.getAttribute("src")) {
      element.removeAttribute("src");
      element.load();
    }
    setRequest(null);
    setPlaying(false);
    setLoading(false);
    setSeekable(false);
    setError("");
    return token;
  }, []);

  // Render the next song while this one plays so the change is quick.
  const upcoming = queue[queueState.position + 1];
  useEffect(() => {
    if (!playing || !upcoming) return;
    const timer = setTimeout(() => void audioSource(upcoming).catch(() => null), 1500);
    return () => clearTimeout(timer);
  }, [playing, upcoming]);

  const observeTime = useCallback((setTime: (seconds: number) => void) => {
    const element = audio.current;
    if (!element) return ignore;
    const update = (): void => setTime(element.getAttribute("src") ? element.currentTime : 0);
    const events = ["timeupdate", "emptied", "loadedmetadata", "seeked", "seeking"];
    for (const event of events) element.addEventListener(event, update);
    update();
    return () => {
      for (const event of events) element.removeEventListener(event, update);
    };
  }, []);

  const player = useMemo((): Player => {
    function announce(text: string): void {
      setAnnouncement(({ count }) => ({ text, count: count + 1 }));
    }

    function start(): void {
      setRequest(reset());
    }

    function play(trackIds: readonly string[], first?: number, options: { shuffle?: boolean } = {}): void {
      const ids = trackIds.filter((id) => tracks.has(id));
      if (ids.length === 0) return;
      const shuffle = options.shuffle ?? queueState.shuffle;
      const startAt = first ?? (shuffle ? Math.floor(Math.random() * ids.length) : 0);
      const index = Math.min(Math.max(startAt, 0), ids.length - 1);
      setQueueState((state) => ({
        ...state,
        trackIds: ids,
        order: shuffle ? shuffled(ids.length, index) : identity(ids.length),
        position: shuffle ? 0 : index,
        shuffle,
      }));
      start();
    }

    function enqueue(trackIds: readonly string[]): void {
      const ids = trackIds.filter((id) => tracks.has(id));
      if (ids.length === 0) return;
      setQueueState((state) => ({
        ...state,
        trackIds: [...state.trackIds, ...ids],
        order: [...state.order, ...ids.map((_, index) => state.trackIds.length + index)],
      }));
      announce(ids.length === 1 ? "Added 1 song to now playing." : `Added ${ids.length} songs to now playing.`);
    }

    function playAt(position: number): void {
      if (position < 0 || position >= queue.length) return;
      setQueueState((state) => ({ ...state, position }));
      start();
    }

    function removeAt(position: number): void {
      const track = queue[position];
      if (!track || queue.length <= 1) return;
      setQueueState((state) => {
        const removed = state.order[position] ?? -1;
        const order = state.order
          .filter((_, index) => index !== position)
          .map((index) => (index > removed ? index - 1 : index));
        const trackIds = state.trackIds.filter((_, index) => index !== removed);
        const shift = position < state.position ? 1 : 0;
        return { ...state, trackIds, order, position: Math.min(state.position - shift, order.length - 1) };
      });
      if (position === queueState.position) {
        if (playing || request !== null) start();
        else reset();
      }
      announce(`Removed ${track.title} from now playing.`);
    }

    function clear(): void {
      reset();
      setQueueState((state) => ({ ...state, trackIds: [], order: [], position: 0 }));
      announce("Now playing is empty.");
    }

    function toggle(): void {
      const element = audio.current;
      if (!element || !current) return;
      if (request !== null) {
        reset();
        return;
      }
      if (loadedId.current !== current.id) {
        start();
        return;
      }
      if (element.paused) {
        setError("");
        const token = requestToken.current;
        void element.play().catch((cause: unknown) => {
          if (requestToken.current !== token || (cause instanceof DOMException && cause.name === "AbortError")) return;
          setPlaying(false);
          setError(playbackError(cause));
        });
      } else element.pause();
    }

    function next(): void {
      if (queue.length === 0) return;
      const last = queueState.position >= queue.length - 1;
      if (last && queueState.repeat === "off") return;
      setQueueState((state) => ({ ...state, position: last ? 0 : state.position + 1 }));
      start();
    }

    function previous(): void {
      const element = audio.current;
      if (!element || !current) return;
      if (element.currentTime > 3 || queueState.position === 0) {
        if (queueState.position === 0 && queueState.repeat === "all" && element.currentTime <= 3) {
          setQueueState((state) => ({ ...state, position: queue.length - 1 }));
          start();
          return;
        }
        element.currentTime = 0;
        return;
      }
      setQueueState((state) => ({ ...state, position: state.position - 1 }));
      start();
    }

    function setShuffle(shuffle: boolean): void {
      setQueueState((state) => {
        const playingIndex = state.order[state.position] ?? 0;
        return shuffle
          ? { ...state, shuffle, order: shuffled(state.trackIds.length, playingIndex), position: 0 }
          : { ...state, shuffle, order: identity(state.trackIds.length), position: playingIndex };
      });
      announce(shuffle ? "Shuffle is on." : "Shuffle is off.");
    }

    function cycleRepeat(): void {
      const nextRepeat: Repeat = queueState.repeat === "off" ? "all" : queueState.repeat === "all" ? "one" : "off";
      setQueueState((state) => ({ ...state, repeat: nextRepeat }));
      announce(nextRepeat === "off" ? "Repeat is off." : nextRepeat === "all" ? "Repeat all." : "Repeat this song.");
    }

    function setVolume(percent: number): void {
      setVolumeState(Math.min(100, Math.max(0, percent)));
      if (percent > 0) setMuted(false);
    }

    function toggleMute(): void {
      if (volume === 0) {
        setVolume(60);
        return;
      }
      setMuted(!muted);
    }

    function seek(seconds: number): void {
      const element = audio.current;
      if (element && seekable && loadedId.current === current?.id) element.currentTime = seconds;
    }

    return {
      queue,
      position: queueState.position,
      current,
      playing,
      pending: request !== null,
      loading,
      seekable,
      error,
      shuffle: queueState.shuffle,
      repeat: queueState.repeat,
      volume,
      muted,
      play,
      enqueue,
      playAt,
      removeAt,
      clear,
      toggle,
      next,
      previous,
      setShuffle,
      cycleRepeat,
      setVolume,
      toggleMute,
      seek,
      observeTime,
      announce,
    };
  }, [queue, queueState, current, request, playing, loading, seekable, error, volume, muted, observeTime, reset]);

  const handlers = useRef(player);
  useEffect(() => {
    handlers.current = player;
  }, [player]);

  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    const session = navigator.mediaSession;
    session.metadata = current
      ? new MediaMetadata({ title: current.title, artist: artistOf(current).name, album: albumOf(current).title })
      : null;
  }, [current]);

  useEffect(() => {
    if ("mediaSession" in navigator) {
      navigator.mediaSession.playbackState = playing ? "playing" : seekable ? "paused" : "none";
    }
  }, [playing, seekable]);

  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    const session = navigator.mediaSession;
    const actions: [MediaSessionAction, () => void][] = [
      [
        "play",
        () => {
          if (!handlers.current.playing && !handlers.current.pending) handlers.current.toggle();
        },
      ],
      [
        "pause",
        () => {
          if (handlers.current.playing || handlers.current.pending) handlers.current.toggle();
        },
      ],
      ["nexttrack", () => handlers.current.next()],
      ["previoustrack", () => handlers.current.previous()],
    ];
    const registered: MediaSessionAction[] = [];
    for (const [action, handler] of actions) {
      try {
        session.setActionHandler(action, handler);
        registered.push(action);
      } catch {
        // Some browsers implement only a subset of the actions.
      }
    }
    return () => {
      for (const action of registered) session.setActionHandler(action, null);
      session.metadata = null;
      session.playbackState = "none";
    };
  }, []);

  return (
    <playerContext.Provider value={player}>
      {/* oxlint-disable-next-line jsx-a11y/media-has-caption -- The generated songs are instrumental. */}
      <audio
        ref={audio}
        preload="auto"
        aria-hidden="true"
        onPlay={(event) => {
          if (loadedId.current === currentId && !event.currentTarget.paused) setPlaying(true);
        }}
        onPause={(event) => {
          if (event.currentTarget.paused) setPlaying(false);
        }}
        onLoadedMetadata={(event) => {
          if (loadedId.current === currentId && Number.isFinite(event.currentTarget.duration)) setSeekable(true);
        }}
        onEnded={() => {
          const element = audio.current;
          if (!element?.ended || loadedId.current !== currentId) return;
          if (queueState.repeat === "one") {
            element.currentTime = 0;
            player.toggle();
            return;
          }
          const last = queueState.position >= queue.length - 1;
          if (last && queueState.repeat === "off") {
            reset();
            setQueueState((state) => ({ ...state, position: 0 }));
            return;
          }
          player.next();
        }}
        onError={() => {
          if (!audio.current?.error || loadedId.current !== currentId) return;
          loadedId.current = null;
          setPlaying(false);
          setSeekable(false);
          setError("This song couldn't play. Try another song.");
        }}
      />
      {children}
      <output className="metro-visually-hidden">
        <span key={announcement.count}>{announcement.text}</span>
      </output>
    </playerContext.Provider>
  );
}
