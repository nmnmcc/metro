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
    await waitFor(() => expect(region).toHaveAttribute("data-state", "playing"));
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

/** Video captions are drawn by the browser (styled with ::cue) and lifted above the transport bar. */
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
  args: { muted: true, autoPlay: true, label: "Live camera" },
  render: (args) => <LiveVideo {...args} />,
  play: async ({ canvas, canvasElement }) => {
    const region = within(canvasElement).getByRole("region", { name: "Live camera" });
    await waitFor(() => expect(region).toHaveAttribute("data-state", "playing"), { timeout: 5000 });
    await expect(canvas.getByRole("slider", { name: "Seek" })).toBeDisabled();
    await expect(region).toHaveTextContent("Live");
    await userEvent.click(canvas.getByRole("button", { name: "Pause" }));
    await waitFor(() => expect(region).toHaveAttribute("data-state", "paused"));
  },
};

/** During playback the transport bar hides after 3 s without input and returns on pointer movement. */
export const AutoHide: Story = {
  args: { muted: true, autoPlay: true, label: "Live camera" },
  render: (args) => <LiveVideo {...args} />,
  play: async ({ canvasElement }) => {
    const region = within(canvasElement).getByRole("region", { name: "Live camera" });
    await waitFor(() => expect(region).toHaveAttribute("data-state", "playing"), { timeout: 5000 });
    await expect(region).toHaveAttribute("data-controls", "visible");
    await waitFor(() => expect(region).toHaveAttribute("data-controls", "hidden"), { timeout: 5000 });
    await userEvent.pointer({ target: region, coords: { clientX: 40, clientY: 40 } });
    await userEvent.pointer({ target: region, coords: { clientX: 60, clientY: 50 } });
    await expect(region).toHaveAttribute("data-controls", "visible");
    // Keyboard focus inside the bar keeps it on screen.
    within(region).getByRole("button", { name: "Pause" }).focus();
    await expect(region).toHaveAttribute("data-controls", "visible");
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

/** No source yet: the poster shows and playback commands are unavailable. */
export const Empty: Story = {
  args: { poster, label: "Nothing selected" },
  play: async ({ canvas, canvasElement }) => {
    const region = within(canvasElement).getByRole("region", { name: "Nothing selected" });
    await expect(region).toHaveAttribute("data-state", "empty");
    await expect(canvas.getByRole("button", { name: "Play" })).toBeDisabled();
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
    await opened(canvasElement);
    const seek = canvas.getByRole("slider", { name: "Seek" });
    await userEvent.click(canvas.getByRole("button", { name: "Skip forward 10 seconds" }));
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
