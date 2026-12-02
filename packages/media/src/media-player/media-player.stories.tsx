import { Button } from "@nmnmcc/metro-controls";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useEffect, useState } from "react";
import { expect, fireEvent, fn, userEvent, waitFor, within } from "storybook/test";

import { canvasStream, posterDataUrl, sineWavUrl, vttUrl } from "../internal/story-media.js";
import type { MediaPlayerProps } from "./media-player.js";
import { MediaPlayer } from "./media-player.js";

// Generated media: a 30-second tone, captions and posters. Nothing is fetched from the network.
const tone = sineWavUrl(30);
const broken = URL.createObjectURL(new Blob([new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8])], { type: "video/mp4" }));
const englishCaptions = vttUrl([
  { start: 0, end: 15, text: "Wind over the harbor." },
  { start: 15, end: 30, text: "The ferry leaves at noon." },
]);
const spanishCaptions = vttUrl([
  { start: 0, end: 15, text: "Viento sobre el puerto." },
  { start: 15, end: 30, text: "El ferry sale a mediodía." },
]);
const poster = posterDataUrl("Harbor sounds");

/** Plays a live canvas stream (no network), stopping it on unmount. */
function LiveVideo(props: MediaPlayerProps) {
  const [stream] = useState(() => canvasStream("Live camera"));
  useEffect(
    () => () => {
      for (const track of stream.getTracks()) track.stop();
    },
    [stream],
  );
  return <MediaPlayer {...props} srcObject={stream} />;
}

const meta = {
  title: "Media/MediaPlayer",
  component: MediaPlayer,
  args: {
    autoPlay: false,
    onStateChange: fn(),
    onLoadedMetadata: fn(),
    onError: fn(),
    onEnded: fn(),
    onVolumeChange: fn(),
    onMutedChange: fn(),
    onFullscreenChange: fn(),
    onCaptionsChange: fn(),
  },
  parameters: { layout: "padded" },
  decorators: [
    (Story) => (
      <div style={{ maxInlineSize: "40rem" }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof MediaPlayer>;

export default meta;
type Story = StoryObj<typeof meta>;

const opened = async (canvasElement: HTMLElement): Promise<HTMLElement> => {
  const region = within(canvasElement).getByRole("region");
  await waitFor(() => expect(region).toHaveAttribute("data-state", "paused"), { timeout: 5000 });
  return region;
};

/** Audio with a poster: the transport bar shows elapsed and remaining time and a seek bar. */
export const Audio: Story = {
  args: { src: tone, mediaType: "audio", poster, label: "Harbor sounds" },
  play: async ({ args, canvas, canvasElement }) => {
    const region = await opened(canvasElement);
    await expect(args.onLoadedMetadata).toHaveBeenCalledWith(expect.objectContaining({ duration: 30 }));
    const seek = canvas.getByRole("slider", { name: "Seek" });
    await expect(seek).toHaveAttribute("max", "30");
    await expect(seek).toHaveAttribute("aria-valuetext", "0 seconds of 30 seconds");
    await expect(region).toHaveTextContent("0:00");
    await expect(region).toHaveTextContent("\u221200:30");
    await waitFor(() => expect(canvas.queryByRole("button", { name: "Full screen" })).not.toBeInTheDocument());
  },
};

export const LoadingProgress: Story = {
  args: { src: tone, mediaType: "audio", label: "Harbor sounds" },
  play: async ({ canvas, canvasElement }) => {
    const region = await opened(canvasElement);
    const media = region.querySelector("audio");
    const surface = region.querySelector<HTMLElement>(".metro-media-player-surface");
    if (!media || !surface) throw new Error("Expected the audio surface.");
    surface.style.inlineSize = "12rem";
    await fireEvent.loadStart(media);
    const progress = await canvas.findByRole("progressbar", { name: "Opening media" });
    const dot = progress.parentElement?.querySelector("span");
    if (!dot) throw new Error("Expected a running progress dot.");
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      await expect(dot.getAnimations()).toHaveLength(0);
      return;
    }
    const playback = dot.getAnimations().at(0);
    if (!playback) throw new Error("Expected progress playback.");
    playback.pause();
    playback.currentTime = 3499;
    const margin = Number(getComputedStyle(document.documentElement).fontSize.replace(/px$/u, ""));
    await expect(dot.getBoundingClientRect().left).toBeCloseTo(surface.getBoundingClientRect().right + margin, 0);
    region.dir = "rtl";
    await expect(dot.getBoundingClientRect().right).toBeCloseTo(surface.getBoundingClientRect().left - margin, 0);
  },
};

/** A player with preload disabled remains ready for input without showing a permanent wait. */
export const DeferredPreload: Story = {
  args: { src: tone, preload: "none", defaultMuted: true, label: "Harbor sounds" },
  play: async ({ canvas, canvasElement }) => {
    const region = await opened(canvasElement);
    await expect(canvas.queryByRole("progressbar")).not.toBeInTheDocument();
    await userEvent.click(canvas.getByRole("button", { name: "Play" }));
    await waitFor(() => expect(region).toHaveAttribute("data-state", "playing"), { timeout: 5000 });
  },
};

/**
 * Play and pause. The source is the same tone in a muted video element: browsers only let muted *video* start
 * without a trusted user gesture, which synthetic test events are not.
 */
export const PlayPause: Story = {
  args: { src: tone, poster, label: "Harbor sounds", defaultMuted: true },
  play: async ({ args, canvas, canvasElement }) => {
    const region = await opened(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Play" }));
    await waitFor(() => expect(region).toHaveAttribute("data-state", "playing"));
    await expect(args.onStateChange).toHaveBeenCalledWith("playing");
    await userEvent.click(canvas.getByRole("button", { name: "Pause" }));
    await waitFor(() => expect(region).toHaveAttribute("data-state", "paused"));
  },
};

/** A paused or removed player does not take transport away from the current playback. */
export const SystemMediaOwnership: Story = {
  args: { src: tone, defaultMuted: true },
  render: function SeveralPlayers(args) {
    const [second, setSecond] = useState(false);
    return (
      <div className="sb-metro-stack">
        <MediaPlayer {...args} label="First track" />
        {second && <MediaPlayer {...args} label="Second track" />}
        <Button onClick={() => setSecond((current) => !current)}>{second ? "Remove player" : "Add player"}</Button>
      </div>
    );
  },
  play: async ({ canvas }) => {
    if (!("mediaSession" in navigator) || typeof MediaMetadata !== "function") return;
    const session = navigator.mediaSession;
    const first = canvas.getByRole("region", { name: "First track" });
    await waitFor(() => expect(first).toHaveAttribute("data-state", "paused"), { timeout: 5000 });
    await userEvent.click(within(first).getByRole("button", { name: "Play" }));
    await waitFor(() => expect(first).toHaveAttribute("data-state", "playing"), { timeout: 5000 });
    await waitFor(() => expect(session.metadata?.title).toBe("First track"));

    await userEvent.click(canvas.getByRole("button", { name: "Add player" }));
    const second = canvas.getByRole("region", { name: "Second track" });
    await waitFor(() => expect(second).toHaveAttribute("data-state", "paused"), { timeout: 5000 });
    await expect(session.metadata?.title).toBe("First track");
    await userEvent.click(canvas.getByRole("button", { name: "Remove player" }));
    await expect(session.metadata?.title).toBe("First track");

    await userEvent.click(canvas.getByRole("button", { name: "Add player" }));
    const replacement = canvas.getByRole("region", { name: "Second track" });
    await waitFor(() => expect(replacement).toHaveAttribute("data-state", "paused"), { timeout: 5000 });
    await userEvent.click(within(replacement).getByRole("button", { name: "Play" }));
    await waitFor(() => expect(session.metadata?.title).toBe("Second track"));
    await userEvent.click(canvas.getByRole("button", { name: "Remove player" }));
    await waitFor(() => expect(session.metadata?.title).toBe("First track"));
  },
};

/** Keyboard: the seek bar steps 5 s, Home/End jump; player shortcuts Space, M and arrows. */
export const Keyboard: Story = {
  args: { src: tone, poster, label: "Harbor sounds", defaultMuted: true, defaultVolume: 0.5 },
  play: async ({ args, canvas, canvasElement }) => {
    const region = await opened(canvasElement);
    const seek = canvas.getByRole("slider", { name: "Seek" });
    seek.focus();
    await userEvent.keyboard("{ArrowRight}{ArrowRight}");
    await waitFor(() => expect(seek).toHaveValue("10"));
    await expect(seek).toHaveAttribute("aria-valuetext", "10 seconds of 30 seconds");
    await expect(region).toHaveTextContent("−00:20");
    await userEvent.keyboard("{End}");
    await waitFor(() => expect(seek).toHaveValue("30"));
    await userEvent.keyboard("{Home}");
    await waitFor(() => expect(seek).toHaveValue("0"));

    // Player shortcuts.
    await userEvent.keyboard(" ");
    await waitFor(() => expect(region).toHaveAttribute("data-state", "playing"), { timeout: 5000 });
    await userEvent.keyboard("k");
    await waitFor(() => expect(region).toHaveAttribute("data-state", "paused"));
    await userEvent.keyboard("m");
    await expect(args.onMutedChange).toHaveBeenLastCalledWith(false);
    await userEvent.keyboard("m");
    await expect(args.onMutedChange).toHaveBeenLastCalledWith(true);
    region.focus();
    await userEvent.keyboard("{ArrowDown}");
    await expect(args.onVolumeChange).toHaveBeenLastCalledWith(0.4);
  },
};

/** Volume flyout: slider and mute; Esc closes it and returns focus to the Volume button. */
export const Volume: Story = {
  args: { src: tone, mediaType: "audio", label: "Harbor sounds", defaultVolume: 0.5 },
  play: async ({ args, canvas, canvasElement }) => {
    await opened(canvasElement);
    const button = canvas.getByRole("button", { name: "Volume" });
    await userEvent.click(button);
    await expect(button).toHaveAttribute("aria-expanded", "true");
    const slider = canvas.getByRole("slider", { name: "Volume" });
    await expect(slider).toHaveFocus();
    await expect(slider).toHaveValue("50");
    await expect(slider).toHaveAttribute("aria-valuetext", "50%");
    await userEvent.keyboard("{ArrowUp}");
    await expect(slider).toHaveValue("60");
    await expect(args.onVolumeChange).toHaveBeenLastCalledWith(0.6);

    const mute = canvas.getByRole("button", { name: "Mute" });
    await userEvent.click(mute);
    await expect(mute).toHaveAttribute("aria-pressed", "true");
    await expect(slider).toHaveValue("0");
    await userEvent.click(mute);
    await expect(slider).toHaveValue("60");

    slider.focus();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(canvas.queryByRole("slider", { name: "Volume" })).not.toBeInTheDocument());
    await expect(button).toHaveFocus();

    await userEvent.click(button);
    button.focus();
    await expect(button).toHaveAttribute("aria-expanded", "true");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(canvas.queryByRole("slider", { name: "Volume" })).not.toBeInTheDocument());
    await expect(button).toHaveFocus();

    // A press outside closes it too.
    await userEvent.click(button);
    await userEvent.click(canvasElement.ownerDocument.body);
    await waitFor(() => expect(canvas.queryByRole("slider", { name: "Volume" })).not.toBeInTheDocument());
  },
};

/** One captions track: the Captions button toggles it; cues render in Metro type. */
export const Captions: Story = {
  args: {
    src: tone,
    mediaType: "audio",
    label: "Harbor sounds",
    tracks: [{ src: englishCaptions, srcLang: "en", label: "English" }],
  },
  play: async ({ args, canvas, canvasElement }) => {
    const region = await opened(canvasElement);
    const button = canvas.getByRole("button", { name: "Captions" });
    await expect(button).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(button);
    await expect(button).toHaveAttribute("aria-pressed", "true");
    await expect(args.onCaptionsChange).toHaveBeenLastCalledWith("en");
    await waitFor(() => expect(region).toHaveTextContent("Wind over the harbor."), { timeout: 5000 });
    await userEvent.keyboard("c");
    await expect(button).toHaveAttribute("aria-pressed", "false");
    await expect(region).not.toHaveTextContent("Wind over the harbor.");
  },
};

/** Video captions are drawn by the browser (styled with::cue) and lifted above the transport bar. */
export const VideoCaptions: Story = {
  args: {
    src: tone,
    poster,
    label: "Harbor sounds",
    defaultCaptions: "en",
    tracks: [{ src: englishCaptions, srcLang: "en", label: "English" }],
  },
  play: async ({ canvas, canvasElement }) => {
    await opened(canvasElement);
    const video = canvasElement.querySelector("video");
    await expect(video?.textTracks[0]?.mode).toBe("showing");
    await waitFor(() => expect(video?.textTracks[0]?.cues?.length).toBe(2), { timeout: 5000 });
    const cue = video?.textTracks[0]?.cues?.[0];
    await expect(cue).toBeInstanceOf(VTTCue);
    await waitFor(() => expect(cue instanceof VTTCue && typeof cue.line === "number" && cue.line < -1).toBe(true));
    await userEvent.click(canvas.getByRole("button", { name: "Captions" }));
    await expect(video?.textTracks[0]?.mode).toBe("disabled");
  },
};

/** Several tracks: a menu with Off and each language (menuitemradio, arrow keys, Esc). */
export const CaptionsMenu: Story = {
  args: {
    src: tone,
    mediaType: "audio",
    label: "Harbor sounds",
    tracks: [
      { src: englishCaptions, srcLang: "en", label: "English" },
      { src: spanishCaptions, srcLang: "es", label: "Español" },
    ],
  },
  play: async ({ args, canvas, canvasElement }) => {
    const region = await opened(canvasElement);
    const button = canvas.getByRole("button", { name: "Captions" });
    await userEvent.click(button);
    const menu = canvas.getByRole("menu", { name: "Captions" });
    await expect(within(menu).getByRole("menuitemradio", { name: "Off" })).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    await expect(within(menu).getByRole("menuitemradio", { name: "Español" })).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(args.onCaptionsChange).toHaveBeenLastCalledWith("es");
    await expect(canvas.getByRole("button", { name: "Captions: Español" })).toHaveFocus();
    await waitFor(() => expect(region).toHaveTextContent("Viento sobre el puerto."), { timeout: 5000 });

    await userEvent.click(canvas.getByRole("button", { name: "Captions: Español" }));
    await expect(canvas.getByRole("menuitemradio", { name: "Español" })).toHaveAttribute("aria-checked", "true");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(canvas.queryByRole("menu")).not.toBeInTheDocument());
    await expect(canvas.getByRole("button", { name: "Captions: Español" })).toHaveFocus();
  },
};

/** Live video (a canvas stream): no duration, so the seek bar is disabled and "Live" replaces the time. */
export const LiveStream: Story = {
  args: {
    muted: true,
    autoPlay: true,
    label: "Live camera",
    labels: { pictureInPicture: "Picture in picture · 影片仍在另一個視窗播放。關閉該視窗即可回到這裡繼續觀看。" },
  },
  render: (args) => <LiveVideo {...args} />,
  play: async ({ args, canvas, canvasElement }) => {
    const region = within(canvasElement).getByRole("region", { name: "Live camera" });
    await waitFor(() => expect(region).toHaveAttribute("data-state", "playing"), { timeout: 5000 });
    await expect(canvas.getByRole("slider", { name: "Seek" })).toBeDisabled();
    await expect(region).toHaveTextContent("Live");
    const video = canvasElement.querySelector("video");
    if (!video) throw new Error("Expected the native video element");
    region.style.inlineSize = "12rem";
    region.style.setProperty("--metro-caption-size", "1.575rem");
    region.style.setProperty("--metro-caption-leading", "2.25rem");
    await fireEvent(video, new Event("enterpictureinpicture"));
    const message = canvas.getByText(args.labels?.pictureInPicture ?? "Picture in picture", { exact: true });
    const messageBounds = message.getBoundingClientRect();
    const surfaceBounds = message.parentElement?.parentElement?.getBoundingClientRect();
    if (!surfaceBounds) throw new Error("Expected the picture-in-picture alert inside the player surface");
    await expect(messageBounds.top).toBeGreaterThanOrEqual(surfaceBounds.top);
    await expect(messageBounds.bottom).toBeLessThanOrEqual(surfaceBounds.bottom);
    await expect(canvas.getByRole("slider", { name: "Seek" }).getBoundingClientRect().top).toBeGreaterThanOrEqual(
      surfaceBounds.bottom,
    );
    await fireEvent(video, new Event("leavepictureinpicture"));
    await expect(message).not.toBeInTheDocument();
    region.style.removeProperty("inline-size");
    region.style.removeProperty("--metro-caption-size");
    region.style.removeProperty("--metro-caption-leading");
    await userEvent.click(canvas.getByRole("button", { name: "Pause" }));
    await waitFor(() => expect(region).toHaveAttribute("data-state", "paused"));
  },
};

/** While it plays the transport bar hides after 3 s without input and returns on pointer movement. */
export const AutoHide: Story = {
  args: { muted: true, autoPlay: true, label: "Live camera" },
  render: (args) => <LiveVideo {...args} />,
  play: async ({ canvasElement }) => {
    const region = within(canvasElement).getByRole("region", { name: "Live camera" });
    await waitFor(() => expect(region).toHaveAttribute("data-state", "playing"), { timeout: 5000 });
    await expect(region).toHaveAttribute("data-controls", "visible");
    await waitFor(() => expect(region).toHaveAttribute("data-controls", "hidden"), { timeout: 5000 });

    region.style.inlineSize = "12rem";
    await waitFor(() => expect(region).toHaveAttribute("data-controls", "visible"));
    const bounds = region.getBoundingClientRect();
    for (const button of within(region).getAllByRole("button")) {
      const target = button.getBoundingClientRect();
      expect(target.left).toBeGreaterThanOrEqual(bounds.left);
      expect(target.right).toBeLessThanOrEqual(bounds.right);
    }
    region.style.removeProperty("inline-size");

    await userEvent.pointer({ target: region, coords: { clientX: 40, clientY: 40 } });
    await userEvent.pointer({ target: region, coords: { clientX: 60, clientY: 50 } });
    await expect(region).toHaveAttribute("data-controls", "visible");
    // The keyboard entry point exposes the transport before Tab advances to its controls.
    region.focus();
    await expect(region).toHaveAttribute("data-controls", "visible");
    await userEvent.tab();
    await expect(within(region).getByRole("button", { name: "Pause" })).toHaveFocus();
  },
};

/** Full screen filling the window instead of the screen: the player covers the page; Esc leaves. */
export const Fullscreen: Story = {
  args: { muted: true, autoPlay: true, fullscreenMode: "window", label: "Live camera" },
  render: (args) => <LiveVideo {...args} />,
  play: async ({ args, canvas, canvasElement }) => {
    const region = within(canvasElement).getByRole("region", { name: "Live camera" });
    const button = canvas.getByRole("button", { name: "Full screen" });
    await userEvent.click(button);
    await expect(region).toHaveAttribute("data-fullscreen", "window");
    await expect(args.onFullscreenChange).toHaveBeenLastCalledWith(true);
    const exit = canvas.getByRole("button", { name: "Exit full screen" });
    await expect(exit).toHaveAttribute("aria-pressed", "true");
    await userEvent.keyboard("{Escape}");
    await expect(region).not.toHaveAttribute("data-fullscreen");
    await expect(args.onFullscreenChange).toHaveBeenLastCalledWith(false);
    await userEvent.keyboard("f");
    await expect(region).toHaveAttribute("data-fullscreen", "window");
    await userEvent.keyboard("f");
    await expect(region).not.toHaveAttribute("data-fullscreen");
  },
};

/** A late native fullscreen request must honor the user's newer exit. */
export const FullscreenRequestRace: Story = {
  args: { muted: true, label: "Harbor sounds", src: tone },
  play: async ({ canvas, canvasElement }) => {
    const region = await opened(canvasElement);
    const document = region.ownerDocument;
    let finishRequest: (() => void) | undefined;
    const pending = new Promise<void>((resolve) => {
      finishRequest = resolve;
    });
    let fullscreenElement: HTMLElement | null = null;
    const requestFullscreen = fn(async () => {
      await pending;
      fullscreenElement = region;
      document.dispatchEvent(new Event("fullscreenchange"));
    });
    const exitFullscreen = fn(() => {
      fullscreenElement = null;
      document.dispatchEvent(new Event("fullscreenchange"));
      return Promise.resolve();
    });
    Object.defineProperties(document, {
      fullscreenElement: { configurable: true, get: () => fullscreenElement },
      fullscreenEnabled: { configurable: true, value: true },
      exitFullscreen: { configurable: true, value: exitFullscreen },
    });
    Object.defineProperty(region, "requestFullscreen", { configurable: true, value: requestFullscreen });
    try {
      await userEvent.click(canvas.getByRole("button", { name: "Full screen" }));
      await waitFor(() => expect(requestFullscreen).toHaveBeenCalledTimes(1));
      await userEvent.click(canvas.getByRole("button", { name: "Exit full screen" }));
      await expect(region).not.toHaveAttribute("data-fullscreen");
      finishRequest?.();
      await waitFor(() => expect(exitFullscreen).toHaveBeenCalledTimes(1));
      await expect(region).not.toHaveAttribute("data-fullscreen");
    } finally {
      finishRequest?.();
      Reflect.deleteProperty(document, "fullscreenElement");
      Reflect.deleteProperty(document, "fullscreenEnabled");
      Reflect.deleteProperty(document, "exitFullscreen");
      Reflect.deleteProperty(region, "requestFullscreen");
    }
  },
};

/** A source that cannot be decoded: the failure surface says what happened and offers Try again. */
export const PlaybackError: Story = {
  args: { src: broken, poster, label: "Broken video" },
  play: async ({ args, canvas, canvasElement }) => {
    const region = within(canvasElement).getByRole("region", { name: "Broken video" });
    const alert = await canvas.findByRole("alert", {}, { timeout: 5000 });
    await expect(region).toHaveAttribute("data-state", "error");
    await expect(alert).toHaveTextContent("This media can't be played");
    await expect(args.onError).toHaveBeenCalled();
    await expect(canvas.getByRole("button", { name: "Play" })).toBeDisabled();
    await userEvent.click(within(alert).getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(region).toHaveAttribute("data-state", "error"), { timeout: 5000 });
  },
};

/** A retry and every transport command stay reachable with a phone-width video player. */
export const CompactVideo: Story = {
  args: {
    src: broken,
    poster,
    label: "Harbor sounds",
    tracks: [
      { src: englishCaptions, srcLang: "en", label: "English" },
      { src: spanishCaptions, srcLang: "es", label: "Español" },
    ],
  },
  parameters: { platform: "phone" },
  render: (args) => (
    <div dir="rtl" style={{ inlineSize: "min(100%, 18rem)" }}>
      <MediaPlayer {...args} />
    </div>
  ),
  play: async ({ args, canvas }) => {
    const region = canvas.getByRole("region");
    const alert = await canvas.findByRole("alert", {}, { timeout: 5000 });
    await waitFor(() => expect(getComputedStyle(alert).opacity).toBe("1"));
    const retry = within(alert).getByRole("button", { name: "Try again" });
    const bounds = region.getBoundingClientRect();
    for (const button of within(region).getAllByRole("button")) {
      const target = button.getBoundingClientRect();
      expect(target.width).toBeGreaterThanOrEqual(48);
      expect(target.height).toBeGreaterThanOrEqual(48);
      expect(target.left).toBeGreaterThanOrEqual(bounds.left);
      expect(target.right).toBeLessThanOrEqual(bounds.right);
      expect(
        button.contains(
          button.ownerDocument.elementFromPoint(target.x + target.width / 2, target.y + target.height / 2),
        ),
      ).toBe(true);
    }
    retry.focus();
    await userEvent.keyboard("{Enter}");
    await expect(region).toHaveFocus();
    await waitFor(() => expect(args.onError).toHaveBeenCalledTimes(2));
  },
};

/** No source yet: the poster shows and playback commands are unavailable. */
export const Empty: Story = {
  args: { poster, label: "Nothing selected" },
  play: async ({ canvas, canvasElement }) => {
    const region = within(canvasElement).getByRole("region", { name: "Nothing selected" });
    await expect(region).toHaveAttribute("data-state", "empty");
    await expect(canvas.getByRole("button", { name: "Play" })).toBeDisabled();
  },
};

/** The same player can release a source or load new candidates without carrying position into them. */
export const SourceChanges: Story = {
  args: { mediaType: "audio", label: "Harbor sounds" },
  render: function SourceSelection(args) {
    const [selection, setSelection] = useState<"direct" | "candidates" | "empty">("direct");
    return (
      <div className="sb-metro-stack">
        <MediaPlayer
          {...args}
          {...(selection === "direct"
            ? { src: tone }
            : selection === "candidates"
              ? { sources: [{ src: tone, type: "audio/wav" }] }
              : {})}
        />
        <div className="sb-metro-actions">
          <Button onClick={() => setSelection("empty")}>Clear source</Button>
          <Button onClick={() => setSelection("candidates")}>Load candidates</Button>
        </div>
      </div>
    );
  },
  play: async ({ canvas, canvasElement }) => {
    const region = await opened(canvasElement);
    const seek = canvas.getByRole("slider", { name: "Seek" });
    const clearSource = async (): Promise<void> => {
      seek.focus();
      await userEvent.keyboard("{ArrowRight}");
      await expect(seek).toHaveValue("5");
      await userEvent.click(canvas.getByRole("button", { name: "Clear source" }));
      await waitFor(() => expect(region).toHaveAttribute("data-state", "empty"));
      await expect(seek).toBeDisabled();
      await expect(seek).toHaveValue("0");
    };
    await clearSource();
    await userEvent.click(canvas.getByRole("button", { name: "Load candidates" }));
    await opened(canvasElement);
    await expect(seek).toBeEnabled();
    await expect(seek).toHaveValue("0");
    await clearSource();
  },
};

/** Controlled playback rate and position. */
export const ControlledPosition: Story = {
  args: { src: tone, mediaType: "audio", label: "Harbor sounds", currentTime: 12, playbackRate: 1.5 },
  play: async ({ canvas, canvasElement }) => {
    await opened(canvasElement);
    await waitFor(() => expect(canvas.getByRole("slider", { name: "Seek" })).toHaveValue("12"));
    const media = canvasElement.querySelector("audio");
    await expect(media?.playbackRate).toBe(1.5);
  },
};

/** Phone: the seek bar sits on top; skip back / forward flank the play button. */
export const Phone: Story = {
  args: { src: tone, mediaType: "audio", poster, label: "Harbor sounds" },
  parameters: { platform: "phone" },
  play: async ({ canvas, canvasElement }) => {
    const player = await opened(canvasElement);
    const seek = canvas.getByRole("slider", { name: "Seek" });
    const skipForward = canvas.getByRole("button", { name: "Skip forward 10 seconds" });
    const volume = canvas.getByRole("button", { name: "Volume" });
    const width = player.style.inlineSize;
    player.style.inlineSize = "min(100%, 18rem)";
    try {
      const seekTarget = seek.getBoundingClientRect();
      const skipTarget = skipForward.getBoundingClientRect();
      const volumeTarget = volume.getBoundingClientRect();
      expect(seekTarget.height).toBeGreaterThanOrEqual(48);
      expect(skipTarget.height).toBeGreaterThanOrEqual(48);
      expect(volumeTarget.height).toBeGreaterThanOrEqual(48);
      expect(skipTarget.top - seekTarget.bottom).toBeGreaterThanOrEqual(10);
      expect(volumeTarget.left - skipTarget.right).toBeGreaterThanOrEqual(10);
    } finally {
      player.style.inlineSize = width;
    }
    await userEvent.click(skipForward);
    await waitFor(() => expect(seek).toHaveValue("10"));
    await userEvent.click(canvas.getByRole("button", { name: "Skip back 10 seconds" }));
    await waitFor(() => expect(seek).toHaveValue("0"));
  },
};

/** Dragging the seek bar moves the position as the thumb moves. */
export const Scrub: Story = {
  args: { src: tone, mediaType: "audio", label: "Harbor sounds", onCurrentTimeChange: fn() },
  play: async ({ args, canvas, canvasElement }) => {
    await opened(canvasElement);
    const seek = canvas.getByRole<HTMLInputElement>("slider", { name: "Seek" });
    // A drag reports input events while the thumb moves and a change event when it is released.
    await fireEvent.input(seek, { target: { value: "15" } });
    await waitFor(() => expect(seek).toHaveValue("15"));
    await expect(seek).toHaveAttribute("aria-valuetext", "15 seconds of 30 seconds");
    await fireEvent.change(seek, { target: { value: "15" } });
    await expect(args.onCurrentTimeChange).toHaveBeenLastCalledWith(15);
    await waitFor(() => expect(canvasElement.querySelector("audio")?.currentTime).toBe(15));
  },
};

/** Releasing the native seek thumb still ends the gesture when no input or change event fired. */
export const UnchangedScrub: Story = {
  args: { src: tone, defaultMuted: true, label: "Harbor sounds", onSeeked: fn() },
  play: async ({ args, canvas, canvasElement }) => {
    const region = await opened(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Play" }));
    await waitFor(() => expect(region).toHaveAttribute("data-state", "playing"));
    const seek = canvas.getByRole("slider", { name: "Seek" });
    const active = canvasElement.ownerDocument.activeElement;
    if (active instanceof HTMLElement) active.blur();

    await fireEvent.pointerDown(seek, { pointerId: 1, pointerType: "mouse", button: 0 });
    await fireEvent.pointerUp(canvasElement.ownerDocument.body, { pointerId: 1, pointerType: "mouse" });
    await waitFor(() => expect(region).toHaveAttribute("data-controls", "hidden"), { timeout: 5000 });
    await expect(args.onSeeked).not.toHaveBeenCalled();

    await fireEvent.pointerMove(region, { pointerType: "mouse" });
    await expect(region).toHaveAttribute("data-controls", "visible");
    await fireEvent.pointerDown(seek, { pointerId: 2, pointerType: "touch", button: 0 });
    await fireEvent.pointerCancel(seek, { pointerId: 2, pointerType: "touch" });
    await waitFor(() => expect(region).toHaveAttribute("data-controls", "hidden"), { timeout: 5000 });
  },
};
